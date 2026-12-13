package services

import (
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func TestValidateSubstituteAmount(t *testing.T) {
	units := map[uint]entities.Unit{
		unitG:       {ID: unitG, Name: "g"},
		unitSzt:     {ID: unitSzt, Name: "sztuka"},
		unitDoSmaku: {ID: unitDoSmaku, Name: "do smaku", NoQty: true},
	}
	cases := []struct {
		name  string
		qty   *string
		unit  *uint
		field string // "" = valid
	}{
		{"no own amount", nil, nil, ""},
		{"blank quantity, no unit", sp("  "), nil, ""},
		{"own amount", sp("0,5"), up(unitSzt), ""},
		{"fraction", sp("1/4"), up(unitSzt), ""},
		{"range", sp("1–2"), up(unitSzt), ""},
		{"quantity without unit", sp("0,5"), nil, ".unitId"},
		{"unit without quantity", nil, up(unitSzt), ".quantity"},
		{"blank quantity with unit", sp(" "), up(unitSzt), ".quantity"},
		{"zero", sp("0"), up(unitG), ".quantity"},
		{"not a number", sp("pół"), up(unitG), ".quantity"},
		{"unknown unit", sp("2"), up(999), ".unitId"},
		{"unit without quantity (do smaku)", sp("1"), up(unitDoSmaku), ".unitId"},
	}
	for _, c := range cases {
		var got []string
		validateSubstituteAmount(dtos.UpsertSubstituteRequest{IngredientId: 3, Quantity: c.qty, UnitId: c.unit},
			units, "ingredients[0].substitutes[0]", func(f, _ string) { got = append(got, f) })
		switch {
		case c.field == "" && len(got) > 0:
			t.Errorf("%s: unexpected errors %v", c.name, got)
		case c.field != "" && (len(got) != 1 || got[0] != "ingredients[0].substitutes[0]"+c.field):
			t.Errorf("%s: errors %v, want one on %s", c.name, got, c.field)
		}
	}
}

func TestSubstituteAmountStored(t *testing.T) {
	q, u := substituteAmount(dtos.UpsertSubstituteRequest{Quantity: sp(" 0,5 "), UnitId: up(unitSzt)})
	if q == nil || *q != "0,5" || u == nil || *u != unitSzt {
		t.Errorf("own amount: %v %v", q, u)
	}
	if q, u := substituteAmount(dtos.UpsertSubstituteRequest{Quantity: sp(""), UnitId: nil}); q != nil || u != nil {
		t.Errorf("none: %v %v", q, u)
	}
}

// A substitute with its own amount counts in its own unit; mix = half the row + half the substitute's own amount.
func TestFillLineNutritionSubstituteOwnAmount(t *testing.T) {
	ix := testIndex()
	qty := "200"
	own := "2"
	szt := &entities.Unit{ID: unitSzt, Name: "sztuka"}
	recipe := entities.Recipe{Servings: 2, Ingredients: []entities.RecipeIngredient{{
		IngredientID: 2, Quantity: &qty, UnitID: up(unitG), Unit: &entities.Unit{ID: unitG, Name: "g"},
		Substitutes: []entities.RecipeIngredientSubstitute{
			{IngredientID: 4, Quantity: &own, UnitID: up(unitSzt), Unit: szt},             // 2 eggs instead
			{IngredientID: 4, Mix: true, Quantity: &own, UnitID: up(unitSzt), Unit: szt}, // half and half
			{IngredientID: 3}, // fusilli, like the row
		},
	}}}
	items := []dtos.RecipeIngredientDto{{
		IngredientID: 2,
		Substitutes: []dtos.RecipeSubstituteDto{
			{IngredientID: 4}, {IngredientID: 4, Mix: true}, {IngredientID: 3},
		},
	}}
	FillLineNutrition(items, recipe, ix)

	main := items[0].Nutrition.PerPortion["kcal"]
	eggs := items[0].Substitutes[0].Nutrition.PerPortion["kcal"]
	mix := items[0].Substitutes[1].Nutrition.PerPortion["kcal"]
	// 2 eggs × 50–65 g × 140 kcal/100 g / 2 servings
	if !near(eggs.Min, 2*50*140/100.0/2) || !near(eggs.Max, 2*65*140/100.0/2) {
		t.Errorf("eggs: %+v", eggs)
	}
	if !near(mix.Min, (main.Min+eggs.Min)/2) || !near(mix.Max, (main.Max+eggs.Max)/2) {
		t.Errorf("mix %+v ≠ half of %+v and %+v", mix, main, eggs)
	}
	if g := items[0].Substitutes[0].GramsPerUnit; g == nil || g.Min != 50 || g.Max != 65 {
		t.Errorf("gramsPerUnit in the substitute's own unit: %+v", g)
	}
	if g := items[0].Substitutes[2].GramsPerUnit; g == nil || g.Min != 1 {
		t.Errorf("gramsPerUnit like the row: %+v", g)
	}
}

func TestValidCapacity(t *testing.T) {
	for _, c := range []struct {
		v  *float64
		ok bool
	}{
		{nil, true}, {fp(4), true}, {fp(0.75), true}, {fp(9999.99), true},
		{fp(0), false}, {fp(-1), false}, {fp(0.001), false}, {fp(10000), false},
	} {
		if got := validCapacity(c.v); got != c.ok {
			t.Errorf("validCapacity(%v) = %v", c.v, got)
		}
	}
	if roundCapacity(1.25) != 1.25 || roundCapacity(4.004) != 4 {
		t.Errorf("roundCapacity: %v %v", roundCapacity(1.25), roundCapacity(4.004))
	}
}

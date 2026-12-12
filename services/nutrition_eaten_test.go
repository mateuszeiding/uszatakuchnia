package services

import (
	"reflect"
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func ip(v int) *int { return &v }

func eatenLine(id uint, qty string, unitID *uint, unit string, pct int) NutritionLine {
	l := line(id, qty, unitID, unit)
	l.EatenPct = ip(pct)
	return l
}

// Strained rows add nothing, go to Strained with their raw kcal and never to Missing; a part counts × its share.
func TestComputeEatenShare(t *testing.T) {
	ix := testIndex()
	n := ix.Compute([]NutritionLine{
		line(2, "200", up(unitG), "g"),              // spaghetti 700–720 kcal, all
		eatenLine(5, "100", up(unitG), "g", 15),     // oliwa 884 kcal / 100 g → 15% = 132.6
		eatenLine(4, "2", up(unitSzt), "sztuka", 0), // jajko strained: 140–182 kcal raw
		eatenLine(6, "1", up(unitG), "g", 0),        // oregano strained, no data: kcal 0, not "missing"
		eatenLine(7, "1", up(unitDoSmaku), "", 0),   // strained "to taste": still listed
	}, 2)
	if n == nil {
		t.Fatal("nil")
	}
	// (700 + 132.6) / 2 = 416.3; (720 + 132.6) / 2 = 426.3
	if got := n.PerPortion["kcal"]; !near(got.Min, 416.3) || !near(got.Max, 426.3) {
		t.Errorf("kcal = %+v, want 416.3–426.3", got)
	}
	if got := n.PerPortion["fat"]; !near(got.Min, 7.5) || !near(got.Max, 7.5) {
		t.Errorf("fat = %+v, want 7.5 (15 g of oil / 2)", got)
	}
	if _, ok := n.PerPortion["protein"]; ok {
		t.Errorf("protein from a strained egg: %+v", n.PerPortion["protein"])
	}
	if len(n.Missing) != 0 {
		t.Errorf("missing = %v, want none", n.Missing)
	}
	wantStrained := []entities.StrainedLine{{Name: "jajko", Kcal: 80.5}, {Name: "oregano"}, {Name: "mleko"}}
	if !reflect.DeepEqual(n.Strained, wantStrained) {
		t.Errorf("strained = %+v, want %+v", n.Strained, wantStrained)
	}
	if want := []entities.PartialLine{{Name: "oliwa", Pct: 15}}; !reflect.DeepEqual(n.Partial, want) {
		t.Errorf("partial = %+v, want %+v", n.Partial, want)
	}
	// raw: spaghetti 355 + oliwa 442 + jajko 80.5 (per serving, averages)
	if !near(n.KcalRaw, 877.5) || !near(n.KcalStrained, 80.5) || n.Unreliable {
		t.Errorf("raw %v strained %v unreliable %v, want 877.5 / 80.5 / false", n.KcalRaw, n.KcalStrained, n.Unreliable)
	}
}

// Above half of the raw kcal strained → unreliable; at exactly half not. A part doesn't count as strained.
func TestComputeUnreliable(t *testing.T) {
	ix := testIndex()
	// spaghetti 100 g = 355 kcal (avg) all, 100 g strained = 355 → exactly 50%
	half := ix.Compute([]NutritionLine{
		line(2, "100", up(unitG), "g"),
		eatenLine(2, "100", up(unitG), "g", 0),
	}, 1)
	if half.Unreliable {
		t.Error("50% strained: unreliable, want not")
	}
	more := ix.Compute([]NutritionLine{
		line(2, "100", up(unitG), "g"),
		eatenLine(2, "101", up(unitG), "g", 0),
	}, 1)
	if !more.Unreliable {
		t.Error("over 50% strained: not unreliable")
	}
	part := ix.Compute([]NutritionLine{
		line(2, "100", up(unitG), "g"),
		eatenLine(5, "1000", up(unitG), "g", 10),
	}, 1)
	if part.Unreliable || part.KcalStrained != 0 {
		t.Errorf("a part counted as strained: %+v", part)
	}
	// everything strained: no numbers, but the card must still explain why
	all := ix.Compute([]NutritionLine{eatenLine(2, "100", up(unitG), "g", 0)}, 1)
	if all == nil || !all.Unreliable || len(all.PerPortion) != 0 {
		t.Errorf("all strained = %+v, want unreliable without values", all)
	}
	if none := ix.Compute([]NutritionLine{eatenLine(6, "1", up(unitG), "g", 0)}, 1); none != nil {
		t.Errorf("only a strained row without data = %+v, want nil", none)
	}
}

// The line shares of a recipe with strained and partial rows still add up to Compute (variant macros on the page).
func TestLineNutritionEatenSumsToCompute(t *testing.T) {
	ix := testIndex()
	lines := []NutritionLine{
		line(2, "200", up(unitG), "g"),
		eatenLine(5, "100", up(unitG), "g", 20),
		eatenLine(4, "3", up(unitSzt), "sztuka", 0),
	}
	want := ix.Compute(lines, 3)
	var raw, strained float64
	sum := map[string]entities.SumRange{}
	names := []string{}
	for _, l := range lines {
		n := ix.LineNutrition([]NutritionLine{l}, 3)
		raw += n.KcalRaw
		strained += n.KcalStrained
		for _, s := range n.Strained {
			names = append(names, s.Name)
		}
		for k, v := range n.PerPortion {
			s := sum[k]
			s.Min += v.Min
			s.Max += v.Max
			sum[k] = s
		}
	}
	for k, w := range want.PerPortion {
		if !near(sum[k].Min, w.Min) || !near(sum[k].Max, w.Max) {
			t.Errorf("%s: shares %+v, Compute %+v", k, sum[k], w)
		}
	}
	if !near(raw, want.KcalRaw) || !near(strained, want.KcalStrained) {
		t.Errorf("kcal raw/strained: shares %v/%v, Compute %v/%v", raw, strained, want.KcalRaw, want.KcalStrained)
	}
	if !reflect.DeepEqual(names, []string{"jajko"}) {
		t.Errorf("strained names = %v", names)
	}
}

// A substitute inherits the row's eaten share (a substitute for bones is still bones).
func TestFillLineNutritionSubstituteInheritsEaten(t *testing.T) {
	ix := testIndex()
	qty := "200"
	zero := int16(0)
	recipe := entities.Recipe{Servings: 1, Ingredients: []entities.RecipeIngredient{{
		IngredientID: 2, Quantity: &qty, UnitID: up(unitG), Unit: &entities.Unit{ID: unitG, Name: "g"}, EatenPct: &zero,
	}}}
	items := []dtos.RecipeIngredientDto{{
		IngredientID: 2,
		Substitutes:  []dtos.RecipeSubstituteDto{{IngredientID: 3}, {IngredientID: 3, Mix: true}},
	}}
	FillLineNutrition(items, recipe, ix)
	if n := items[0].Nutrition; n == nil || len(n.PerPortion) != 0 || len(n.Strained) != 1 {
		t.Fatalf("main = %+v, want strained only", n)
	}
	for _, s := range items[0].Substitutes {
		if s.Nutrition == nil || len(s.Nutrition.PerPortion) != 0 || len(s.Nutrition.Strained) == 0 {
			t.Errorf("substitute (mix %v) = %+v, want strained", s.Mix, s.Nutrition)
		}
	}
	if got := items[0].Substitutes[0].Nutrition.Strained[0].Name; got != "fusilli" {
		t.Errorf("substitute strained name = %q, want fusilli", got)
	}
}

// The portion weight hint counts a part × its share and leaves strained rows out (not as "missing" either);
// it also reports the strained share of kcal for the form's notice.
func TestRawWeightEaten(t *testing.T) {
	ix := testIndex()
	got := ix.RawWeight([]dtos.RawWeightLine{
		{IngredientID: 2, Quantity: sp("400"), UnitID: up(unitG)},                    // 400 g, 1420 kcal avg
		{IngredientID: 5, Quantity: sp("200"), UnitID: up(unitG), EatenPct: ip(15)},  // 30 g
		{IngredientID: 4, Quantity: sp("20"), UnitID: up(unitSzt), EatenPct: ip(0)},  // strained: 1610 kcal avg
		{IngredientID: 6, Quantity: sp("1"), UnitID: up(unitLyzka), EatenPct: ip(0)}, // strained, no conversion: not listed
		{IngredientID: 2, Quantity: sp("100"), UnitID: up(unitG), EatenPct: ip(100)}, // 100 g
	})
	if got.Grams == nil || !near(got.Grams.Min, 530) || !near(got.Grams.Max, 530) {
		t.Errorf("grams = %+v, want 530", got.Grams)
	}
	if len(got.Missing) != 0 {
		t.Errorf("missing = %v, want none", got.Missing)
	}
	// raw = 1420 + 1768 + 1610 + 355 = 5153; strained 1610 → 31%
	if got.StrainedKcalPct != 31 || got.Unreliable {
		t.Errorf("strained %d%% unreliable %v, want 31%% / false", got.StrainedKcalPct, got.Unreliable)
	}
	bad := ix.RawWeight([]dtos.RawWeightLine{
		{IngredientID: 2, Quantity: sp("100"), UnitID: up(unitG)},
		{IngredientID: 4, Quantity: sp("10"), UnitID: up(unitSzt), EatenPct: ip(0)},
	})
	if !bad.Unreliable || bad.StrainedKcalPct != 69 {
		t.Errorf("bad = %+v, want unreliable at 69%%", bad)
	}
	// 8050 strained of 8053.55 rounds to 100%, but something still counts.
	almost := ix.RawWeight([]dtos.RawWeightLine{
		{IngredientID: 2, Quantity: sp("1"), UnitID: up(unitG)},
		{IngredientID: 4, Quantity: sp("100"), UnitID: up(unitSzt), EatenPct: ip(0)},
	})
	if almost.StrainedKcalPct != 99 {
		t.Errorf("almost all strained = %d%%, want 99%%", almost.StrainedKcalPct)
	}
}

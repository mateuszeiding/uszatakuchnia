package services

import (
	"reflect"
	"testing"

	"uszatakuchnia/dtos"
)

func TestRawWeight(t *testing.T) {
	ix := testIndex()
	got := ix.RawWeight([]dtos.RawWeightLine{
		{IngredientID: 2, Quantity: sp("400"), UnitID: up(unitG)},                 // 400 g
		{IngredientID: 4, Quantity: sp("2"), UnitID: up(unitSzt)},                 // 100–130 g
		{IngredientID: 5, Quantity: sp("2"), UnitID: up(unitLyzka)},               // 20 g
		{IngredientID: 7, Quantity: sp("1"), UnitID: up(unitDoSmaku)},             // to taste: listed
		{IngredientID: 6, Quantity: sp("1"), UnitID: up(unitLyzka)},               // no conversion: listed
		{IngredientID: 3, Quantity: nil, UnitID: up(unitG)},                       // no quantity: listed
		{IngredientID: 2, Quantity: sp("100"), UnitID: up(unitG), Optional: true}, // optional: left out
		{IngredientID: 99, Quantity: sp("5"), UnitID: up(unitG)},                  // unknown ingredient: skipped
	})
	if got.Grams == nil || !near(got.Grams.Min, 520) || !near(got.Grams.Max, 550) {
		t.Errorf("grams = %+v, want 520–550", got.Grams)
	}
	if want := []string{"mleko", "oregano", "fusilli"}; !reflect.DeepEqual(got.Missing, want) {
		t.Errorf("missing = %v, want %v", got.Missing, want)
	}

	if none := ix.RawWeight([]dtos.RawWeightLine{{IngredientID: 6, Quantity: sp("1"), UnitID: up(unitLyzka)}}); none.Grams != nil {
		t.Errorf("nothing converts: grams = %+v, want nil", none.Grams)
	}
}

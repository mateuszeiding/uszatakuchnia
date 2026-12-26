package traits

import (
	"encoding/json"
	"reflect"
	"testing"

	"uszatakuchnia/db/entities"
)

func num(v float64) *float64 { return &v }

func TestResolveStats(t *testing.T) {
	got := ResolveStats(
		OwnStats{"salt": num(4.8), "smoke": nil},
		OwnStats{"salt": num(2), "smoke": num(3), "heat": num(0)},
		OwnStats{"acid": num(1), "heat": num(9)},
	)
	// key by key: nearest wins, an own "unknown" hides the parent's value, zero is a value
	if want := (Stats{"salt": 4.8, "heat": 0, "acid": 1}); !reflect.DeepEqual(got, want) {
		t.Errorf("got %v, want %v", got, want)
	}
	if got := ResolveStats(); got == nil || len(got) != 0 {
		t.Errorf("nothing known: %v", got)
	}
}

func TestIndexStats(t *testing.T) {
	root, loop := uint(1), uint(3)
	ix := NewIndex([]entities.Ingredient{
		{ID: 1, Name: "Ser", Stats: []entities.IngredientStat{{IngredientID: 1, Code: "salt"}, {IngredientID: 1, Code: "heat", Value: num(0)}}},
		{ID: 2, Name: "Pecorino", ParentID: &root, Stats: []entities.IngredientStat{{IngredientID: 2, Code: "salt", Value: num(4.8)}}},
		{ID: 3, Name: "Pętla", ParentID: &loop},
	})
	if got, want := ix.Stats(1), (Stats{"heat": 0}); !reflect.DeepEqual(got, want) {
		t.Errorf("parent: %v, want %v", got, want)
	}
	if got, want := ix.Stats(2), (Stats{"heat": 0, "salt": 4.8}); !reflect.DeepEqual(got, want) {
		t.Errorf("variety: %v, want %v", got, want)
	}
	if got := ix.Stats(3); len(got) != 0 {
		t.Errorf("loop: %v", got)
	}
}

func TestOwnStatsValidate(t *testing.T) {
	var o OwnStats
	if err := json.Unmarshal([]byte(`{"heat": 0, "salt": null, "acid": -1, "sweet": 100001, "bitter": 1, "fat": 100}`), &o); err != nil {
		t.Fatal(err)
	}
	errs := o.Validate()
	for _, code := range []string{"acid", "sweet", "bitter"} {
		if errs[code] == "" {
			t.Errorf("%s should be wrong", code)
		}
	}
	if len(errs) != 3 {
		t.Errorf("errors: %v", errs)
	}
	if len(OwnStats(nil).Validate()) != 0 {
		t.Error("a missing object is fine")
	}
}

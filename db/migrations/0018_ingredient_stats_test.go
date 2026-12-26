package migrations

import (
	"os"
	"reflect"
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/traits"
)

func TestStatsFileIsTheContentFile(t *testing.T) {
	b, err := os.ReadFile("../../content/ingredients/2026-12-26-statystyki.json")
	if err != nil {
		t.Fatal(err)
	}
	content, err := readStatItems(b)
	if err != nil {
		t.Fatal(err)
	}
	items, err := readStatItems(statsFile)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(content, items) {
		t.Error("the embedded copy differs from content/")
	}
	byName := map[string]statItem{}
	for _, it := range items {
		if _, twice := byName[it.Name]; twice {
			t.Errorf("%s is there twice", it.Name)
		}
		byName[it.Name] = it
	}
	for _, it := range items {
		if errs := traits.OwnStats(it.Stats).Validate(); len(errs) > 0 {
			t.Errorf("%s: %v", it.Name, errs)
		}
		if it.Parent != nil {
			if _, ok := byName[*it.Parent]; !ok {
				t.Errorf("%s: no parent %s", it.Name, *it.Parent)
			}
			continue
		}
		// a root says everything, also what isn't known; only fat comes from the macros
		for _, s := range entities.Stats {
			if _, ok := it.Stats[s.Code]; !ok && s.Code != entities.StatFat {
				t.Errorf("%s: no %s", it.Name, s.Code)
			}
		}
	}
}

func TestMatchStats(t *testing.T) {
	heat := 1.0
	cheese := "Ser"
	items := []statItem{
		{Name: "Ser", Stats: map[string]*float64{"heat": nil}},
		{Name: "Gouda", Parent: &cheese, Stats: map[string]*float64{"heat": &heat}},
	}
	one, two := uint(1), uint(3)
	found, missing := matchStats([]traitIngredient{
		{ID: 1, Name: "ser"}, {ID: 2, Name: "Gouda", ParentID: &one},
		{ID: 3, Name: "Chleb"}, {ID: 4, Name: "Gouda", ParentID: &two}, {ID: 5, Name: "Gouda"},
	}, items)
	if len(found) != 2 || found[1].Name != "Ser" || found[2].Name != "Gouda" {
		t.Errorf("found %v", found)
	}
	if want := []string{"Chleb", "Gouda", "Gouda"}; !reflect.DeepEqual(missing, want) {
		t.Errorf("missing %v, want %v", missing, want)
	}
	if found, missing := matchStats(nil, items); len(found)+len(missing) != 0 {
		t.Error("an empty database has nothing to fill")
	}
}

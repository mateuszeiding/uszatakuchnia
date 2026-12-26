package migrations

import (
	"encoding/json"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"

	"uszatakuchnia/db/entities"
)

func readTraitItems(t *testing.T, b []byte) []traitItem {
	t.Helper()
	var file struct {
		Items []traitItem `json:"items"`
	}
	if err := json.Unmarshal(b, &file); err != nil {
		t.Fatal(err)
	}
	return file.Items
}

// dbFromFile: a database with the file's ingredients and, as before the migration, every allergen on every ingredient
// (varieties had copies of the parent's).
func dbFromFile(items []traitItem) (ings []traitIngredient, today map[uint][]string, ids map[string]uint) {
	ids, today = map[string]uint{}, map[uint][]string{}
	for i, it := range items {
		ids[it.Name] = uint(i + 1)
	}
	byName := map[string]traitItem{}
	for _, it := range items {
		byName[it.Name] = it
		ing := traitIngredient{ID: ids[it.Name], Name: it.Name}
		if it.Parent != nil {
			p := ids[*it.Parent]
			ing.ParentID = &p
		}
		ings = append(ings, ing)
	}
	for _, it := range items {
		full := map[string]string{}
		for cur := &it; cur != nil; {
			for k, v := range cur.own() {
				if _, set := full[k]; !set {
					full[k] = v
				}
			}
			if cur.Parent == nil {
				break
			}
			p := byName[*cur.Parent]
			cur = &p
		}
		for _, a := range entities.Allergens {
			if full[a.Code] == "contains" {
				today[ids[it.Name]] = append(today[ids[it.Name]], a.Code)
			}
		}
	}
	return ings, today, ids
}

func resolveOwn(own map[uint]traitSet, ings []traitIngredient, id uint) traitSet {
	out := traitSet{}
	for _, ing := range ings {
		if ing.ID == id {
			if ing.ParentID != nil {
				out = resolveOwn(own, ings, *ing.ParentID)
			}
			for k, v := range own[id] {
				out[k] = v
			}
		}
	}
	return out
}

func TestTraitsFileIsTheContentFile(t *testing.T) {
	b, err := os.ReadFile("../../content/ingredients/2026-12-26-cechy.json")
	if err != nil {
		t.Fatal(err)
	}
	items := readTraitItems(t, traitsFile)
	if !reflect.DeepEqual(readTraitItems(t, b), items) {
		t.Error("the embedded copy differs from content/")
	}
	names := map[string]bool{}
	for _, it := range items {
		names[it.Name] = true
	}
	origins := []string{"plant", "dairy", "eggs", "meat", "fish", "honey"}
	for _, it := range items {
		if it.Parent != nil && !names[*it.Parent] {
			t.Errorf("%s: no parent %s", it.Name, *it.Parent)
		}
		for k, v := range it.own() {
			switch k {
			case "origin":
				for _, o := range strings.Split(v, ",") {
					if !slices.Contains(append(origins, "none", "unknown"), o) {
						t.Errorf("%s: origin %s", it.Name, o)
					}
				}
			case "rennet", "lactose":
				if !slices.Contains([]string{"yes", "no", "traces", "unknown"}, v) {
					t.Errorf("%s: %s %s", it.Name, k, v)
				}
			default:
				if !entities.IsAllergenCode(k) {
					t.Errorf("%s: allergen %s", it.Name, k)
				}
			}
		}
	}
}

func TestPlanTraitsTakesTheFile(t *testing.T) {
	items := readTraitItems(t, traitsFile)
	ings, today, ids := dbFromFile(items)
	own, notes := planTraits(ings, today, items)
	if len(notes) != 0 {
		t.Errorf("notes: %v", notes)
	}
	for _, ing := range ings {
		res := resolveOwn(own, ings, ing.ID)
		for _, c := range today[ing.ID] {
			if res[c] != "contains" {
				t.Errorf("%s lost %s", ing.Name, c)
			}
		}
	}
	// copies became inherited
	for name, want := range map[string]traitSet{
		"Pecorino Romano":     {"rennet": "yes"},
		"Grana Padano":        {"rennet": "yes", "eggs": "contains"},
		"Parmigiano Reggiano": {"rennet": "yes", "eggs": "no"},
		"Szalotka":            {},
		"Kabanosy":            {"peanuts": "may", "sesame": "may"},
	} {
		if got := own[ids[name]]; !reflect.DeepEqual(got, want) {
			t.Errorf("%s: own %v, want %v", name, got, want)
		}
	}
	if got := own[ids["Sól"]]["origin"]; got != "none" {
		t.Errorf("salt: %s", got)
	}
	// unknown at the root needs no value: it's what a missing one means
	if got, ok := own[ids["Czerwone wino wytrawne"]]["origin"]; ok {
		t.Errorf("wine: %s", got)
	}
}

func TestPlanTraitsKeepsWhatDiffers(t *testing.T) {
	items := readTraitItems(t, traitsFile)
	ings, today, ids := dbFromFile(items)
	butter, parmesan, hard := ids["Masło"], ids["Parmigiano Reggiano"], ids["Ser twardy"]
	today[butter] = []string{"milk", "nuts"}   // somebody added one
	today[parmesan] = []string{"milk", "fish"} // the same under a parent
	today[ids["Seler naciowy"]] = nil          // somebody took one away
	ings = append(ings, traitIngredient{ID: 900, Name: "Ser koryciński", ParentID: &hard}, traitIngredient{ID: 901, Name: "Halwa"})
	today[900], today[901] = []string{"milk"}, []string{"sesame"}

	own, notes := planTraits(ings, today, items)
	if len(notes) != 5 {
		t.Errorf("want 5 notes, got %v", notes)
	}
	if want := (traitSet{"milk": "contains", "nuts": "contains"}); !reflect.DeepEqual(own[butter], want) {
		t.Errorf("butter: %v", own[butter])
	}
	res := resolveOwn(own, ings, parmesan)
	if res["milk"] != "contains" || res["fish"] != "contains" || res["eggs"] != "may" || res["gluten"] != "unknown" {
		t.Errorf("parmesan: %v", res)
	}
	if _, ok := own[parmesan]["milk"]; ok {
		t.Error("milk copied from the parent should be inherited")
	}
	res = resolveOwn(own, ings, 900)
	if res["milk"] != "contains" || res["gluten"] != "unknown" || res["origin"] != "unknown" {
		t.Errorf("not in the file, under a parent: %v", res)
	}
	if want := (traitSet{"sesame": "contains"}); !reflect.DeepEqual(own[901], want) {
		t.Errorf("not in the file: %v", own[901])
	}
	if len(own[ids["Seler naciowy"]]) != 0 {
		t.Errorf("celery: %v", own[ids["Seler naciowy"]])
	}
	if own, notes := planTraits(nil, nil, items); len(own)+len(notes) != 0 {
		t.Error("an empty database has nothing to plan")
	}
}

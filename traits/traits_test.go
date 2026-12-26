package traits

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"

	"uszatakuchnia/db/entities"
)

// testdata/resolve.json is shared with web/src/shared/traits/__tests__/inherit.test.ts: the panel resolves the tree
// while it's being edited and must get what the API does.
func TestResolveSharedCases(t *testing.T) {
	b, err := os.ReadFile("testdata/resolve.json")
	if err != nil {
		t.Fatal(err)
	}
	var data struct {
		Tree []struct {
			ID        uint   `json:"id"`
			ParentID  *uint  `json:"parentId"`
			Name      string `json:"name"`
			OwnTraits Own    `json:"ownTraits"`
		} `json:"tree"`
		Resolved map[uint]Resolved `json:"resolved"`
	}
	if err := json.Unmarshal(b, &data); err != nil {
		t.Fatal(err)
	}
	ings := []entities.Ingredient{}
	for _, n := range data.Tree {
		// through the columns, as the database keeps them
		e := entities.Ingredient{ID: n.ID, ParentID: n.ParentID, Name: n.Name}
		e.Origin, e.AnimalRennet, e.Lactose = n.OwnTraits.Columns()
		for code, state := range n.OwnTraits.Allergens {
			e.Allergens = append(e.Allergens, entities.IngredientAllergen{Code: code, State: state})
		}
		ings = append(ings, e)
	}
	ix := NewIndex(ings)
	for id, want := range data.Resolved {
		if got := ix.Resolve(id); !reflect.DeepEqual(got, want) {
			g, _ := json.Marshal(got)
			w, _ := json.Marshal(want)
			t.Errorf("%s:\n got %s\nwant %s", ix.Names[id], g, w)
		}
	}
}

func TestOwnJSONKeepsUnknownApartFromInherited(t *testing.T) {
	for in, want := range map[string]*Origin{
		`{"allergens":{}}`:                           nil,
		`{"allergens":{},"origin":null}`:             {},
		`{"allergens":{},"origin":[]}`:               {Known: true, Codes: []string{}},
		`{"allergens":{},"origin":["dairy","eggs"]}`: {Known: true, Codes: []string{"dairy", "eggs"}},
	} {
		var o Own
		if err := json.Unmarshal([]byte(in), &o); err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(o.Origin, want) {
			t.Errorf("%s: got %+v", in, o.Origin)
		}
		if b, _ := json.Marshal(o); string(b) != in {
			t.Errorf("round trip: %s → %s", in, b)
		}
	}
}

func TestValidate(t *testing.T) {
	bad := Own{
		Allergens: map[string]string{"milk": "yes", "MILK": "contains", "eggs": "may"},
		Origin:    &Origin{Known: true, Codes: []string{"mięso"}}, AnimalRennet: "traces", Lactose: "maybe",
	}
	errs := bad.Validate()
	for _, k := range []string{"allergens.milk", "allergens.MILK", "origin", "animalRennet", "lactose"} {
		if errs[k] == "" {
			t.Errorf("no error for %s", k)
		}
	}
	if len(errs) != 5 {
		t.Errorf("got %v", errs)
	}
	if errs := (Own{}).Validate(); len(errs) != 0 {
		t.Errorf("empty: %v", errs)
	}
}

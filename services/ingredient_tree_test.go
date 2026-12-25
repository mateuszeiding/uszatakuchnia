package services

import (
	"encoding/json"
	"strings"
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

// potatoes(1) → type C(2) → Bryza(3); potatoes → type A(4); onion(5) → red(6); shallot(7) on its own.
func treeIngredients() []entities.Ingredient {
	return []entities.Ingredient{
		{ID: 1, Name: "ziemniaki"},
		{ID: 2, Name: "ziemniaki mączyste (typ C)", ParentID: up(1), Summary: sp("własny opis C")},
		{ID: 3, Name: "ziemniaki Bryza", ParentID: up(2)},
		{ID: 4, Name: "ziemniaki sałatkowe (typ A)", ParentID: up(1), Summary: sp("własny opis A")},
		{ID: 5, Name: "cebula"},
		{ID: 6, Name: "cebula czerwona", ParentID: up(5)},
		{ID: 7, Name: "szalotka"},
	}
}

func treeCards() []entities.KnowledgeCard {
	return []entities.KnowledgeCard{
		{ID: 11, Slug: "ziemniaki", Name: "Ziemniaki", Summary: "karta ogólna", Status: entities.KnowledgePublished, IngredientID: up(1)},
		{
			ID: 12, Slug: "typ-c", Name: "Typ C", Summary: "karta C", Status: entities.KnowledgePublished, IngredientID: up(2),
			Facts: []entities.KnowledgeCardFact{{Name: "do czego", Value: "purée"}},
		},
		{ID: 14, Slug: "typ-a", Name: "Typ A", Summary: "szkic A", Status: entities.KnowledgeDraft, IngredientID: up(4)},
		{ID: 15, Slug: "cebula", Name: "Cebula", Summary: "szkic cebuli", Status: entities.KnowledgeDraft, IngredientID: up(5)},
	}
}

func testTree() *ingredientTree { return newIngredientTree(treeIngredients(), treeCards()) }

func TestParentErrorDepth(t *testing.T) {
	ix := testTree().NutritionIndex
	cases := []struct {
		name         string
		self, parent uint
		want         string // "" = allowed, else a part of the message
	}{
		{"new under a general one", 0, 1, ""},
		{"new under a kind", 0, 2, ""},
		{"new under a variety", 0, 3, "„ziemniaki mączyste (typ C)” albo „ziemniaki”"},
		{"loose under a kind", 7, 2, ""},
		{"loose at the third level", 7, 6, ""},
		{"loose at the fourth level", 7, 3, "„ziemniaki mączyste (typ C)”"},
		{"a branch of two under a general one", 5, 1, ""},
		{"a branch of two under a kind", 5, 2, "Wybierz „ziemniaki”."},
		{"a branch of three anywhere", 1, 5, "ma już pod sobą"},
		{"itself", 1, 1, "własnym podskładnikiem"},
		{"its own variety", 1, 3, "własnym podskładnikiem"},
		{"unknown", 7, 99, "Nieznany"},
	}
	for _, tc := range cases {
		got := ix.parentError(tc.self, tc.parent)
		if (tc.want == "") != (got == "") || !strings.Contains(got, tc.want) {
			t.Errorf("%s: %q, want %q", tc.name, got, tc.want)
		}
	}
}

// Data from before the limit must stay editable as long as the parent doesn't change.
func TestParentErrorKeepsExistingDepth(t *testing.T) {
	ings := append(treeIngredients(), entities.Ingredient{ID: 8, Name: "Bryza wczesna", ParentID: up(3)})
	ix := newIngredientTree(ings, nil).NutritionIndex
	if got := ix.parentError(8, 3); got != "" {
		t.Errorf("unchanged parent: %q", got)
	}
	if got := ix.parentError(8, 2); got != "" {
		t.Errorf("moving up: %q", got)
	}
}

func TestIngredientSummaryRequest(t *testing.T) {
	cases := map[string]struct {
		set  bool
		want string
	}{
		`{}`:                      {false, ""},
		`{"summary":null}`:        {true, ""},
		`{"summary":"  "}`:        {true, ""},
		`{"summary":" a \n  b "}`: {true, "a b"},
	}
	for body, want := range cases {
		var req dtos.IngredientRequest
		if err := json.Unmarshal([]byte(body), &req); err != nil {
			t.Fatal(err)
		}
		got := cleanSummary(req.Summary.Value)
		if req.Summary.Set != want.set || (got == nil) != (want.want == "") || (got != nil && *got != want.want) {
			t.Errorf("%s: set %v, %v", body, req.Summary.Set, got)
		}
	}
	req := validReq()
	req.Summary = dtos.Optional[string]{Set: true, Value: sp(strings.Repeat("ą", 160))}
	if errs := ValidateIngredientRequest(req, testIndex(), 3); len(errs) != 0 {
		t.Errorf("160 characters: %v", errs)
	}
	req.Summary.Value = sp(strings.Repeat("ą", 161))
	if m := fieldMsgs(ValidateIngredientRequest(req, testIndex(), 3)); m["summary"] == "" {
		t.Error("161 characters: no error")
	}
}

func TestValidateVarieties(t *testing.T) {
	ix := testTree().NutritionIndex
	errs := fieldMsgs(validateVarieties(ix, 5, dtos.AddVarietiesRequest{
		Items: []dtos.VarietyRequest{
			{Name: "cebula biała"}, {Name: "Cebula  BIAŁA"}, {Name: " "}, {Name: "Ziemniaki bryza"},
			{Name: "cebula perłowa", Summary: sp(strings.Repeat("a", 161))},
		},
		Move: []dtos.MoveRequest{{ID: 7}, {ID: 7}, {ID: 6}, {ID: 99}, {ID: 5}, {ID: 1}},
	}))
	for _, f := range []string{"items[1].name", "items[2].name", "items[3].name", "items[4].summary", "move[1].id", "move[2].id", "move[3].id", "move[4].id", "move[5].id"} {
		if errs[f] == "" {
			t.Errorf("%s: no error", f)
		}
		delete(errs, f)
	}
	if len(errs) != 0 {
		t.Errorf("unexpected: %v", errs)
	}
	if errs := fieldMsgs(validateVarieties(ix, 3, dtos.AddVarietiesRequest{Items: []dtos.VarietyRequest{{Name: "x"}}})); errs["parentId"] == "" {
		t.Error("a fourth level: no error")
	}
	if errs := validateVarieties(ix, 5, dtos.AddVarietiesRequest{}); len(errs) != 1 {
		t.Errorf("nothing to add: %v", errs)
	}
}

func TestTreeDtoHidesDrafts(t *testing.T) {
	tree := testTree()
	d := tree.dto(1)
	if d.Up != nil || d.Root != "ziemniaki" || len(d.Children) != 2 {
		t.Fatalf("tree: %+v", d)
	}
	c, a := d.Children[0], d.Children[1]
	if c.Slug == nil || *c.About != "karta C" || len(c.Facts) != 1 || len(c.Children) != 1 || c.Children[0].About != nil {
		t.Errorf("a kind with a card: %+v", c)
	}
	if a.Slug != nil || *a.About != "własny opis A" || len(a.Facts) != 0 {
		t.Errorf("a draft card leaked: %+v", a)
	}
	if v := tree.dto(3); v.Up == nil || v.Up.Slug != "typ-c" || v.Root != "ziemniaki" {
		t.Errorf("a variety: %+v", v)
	}
	if v := tree.dto(6); v.Up != nil {
		t.Errorf("a draft above leaked: %+v", v.Up)
	}
}

func TestVarieties(t *testing.T) {
	got := map[uint]dtos.KnowledgeVarietyDto{}
	for _, v := range testTree().varieties() {
		got[v.ID] = v
	}
	if len(got) != 2 { // under a draft card (red onion) = not listed
		t.Fatalf("varieties: %+v", got)
	}
	if b := got[3]; b.Card.Slug != "typ-c" || b.Parent != "ziemniaki mączyste (typ C)" || b.Root != "ziemniaki" || *b.About != "karta C" || b.Kind {
		t.Errorf("Bryza: %+v", b)
	}
	if a := got[4]; a.Card.Slug != "ziemniaki" || *a.About != "własny opis A" {
		t.Errorf("type A: %+v", a)
	}
}

func TestSetKnowledgeCards(t *testing.T) {
	ix := testTree().NutritionIndex
	refs := map[uint]*dtos.KnowledgeCardRefDto{
		1: {Slug: "ziemniaki", Name: "Ziemniaki", Summary: "karta ogólna"},
		2: {Slug: "typ-c", Name: "Typ C", Summary: "karta C"},
	}
	rows := []dtos.RecipeIngredientDto{
		{IngredientID: 2, About: sp("własny opis C"), Substitutes: []dtos.RecipeSubstituteDto{{IngredientID: 4, About: sp("własny opis A")}, {IngredientID: 1}}},
		{IngredientID: 7},
	}
	setKnowledgeCards(rows, refs, ix)
	if r := rows[0]; r.Card == nil || r.Card.Slug != "typ-c" || r.Card.Overview == nil || r.Card.Overview.Slug != "ziemniaki" || *r.About != "karta C" {
		t.Errorf("a kind: %+v", r.Card)
	}
	if s := rows[0].Substitutes; s[0].Card != nil || *s[0].About != "własny opis A" || s[1].Card == nil || s[1].Card.Overview != nil {
		t.Errorf("substitutes: %+v", s)
	}
	if rows[1].Card != nil || rows[1].About != nil {
		t.Errorf("no card: %+v", rows[1])
	}
}

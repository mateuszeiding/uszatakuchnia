package services

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func TestSlugify(t *testing.T) {
	for in, want := range map[string]string{
		"Tagliatelle":            "tagliatelle",
		"Mąka pszenna typ 00":    "maka-pszenna-typ-00",
		"  Płaty do lasagne!  ":  "platy-do-lasagne",
		"ŁÓDŹ ćma":               "lodz-cma",
		"Penne (rigate) / pióra": "penne-rigate-piora",
		"Crème brûlée":           "creme-brulee",
		"???":                    "",
	} {
		if got := Slugify(in); got != want {
			t.Errorf("Slugify(%q) = %q, want %q", in, got, want)
		}
	}
}

func cardRequest(t *testing.T, body string) dtos.UpsertKnowledgeCardRequest {
	t.Helper()
	var req dtos.UpsertKnowledgeCardRequest
	if err := json.Unmarshal([]byte(body), &req); err != nil {
		t.Fatal(err)
	}
	return req
}

func errFields(errs []dtos.FieldError) []string {
	out := []string{}
	for _, e := range errs {
		out = append(out, e.Field)
	}
	return out
}

func TestApplyKnowledgeRequestCreate(t *testing.T) {
	var c entities.KnowledgeCard
	applyKnowledgeRequest(&c, cardRequest(t, `{
		"name": "  Tagliatelle  ", "summary": "Płaskie\nwstążki.",
		"aliases": ["wstążki", " ", "WSTĄŻKI", "taśmy"],
		"body": "Pierwszy.  \r\n\r\n\r\n\r\nDrugi.\n",
		"facts": [{"name": "szerokość", "value": "ok. 5–7 mm", "note": " "}, {"name": "", "value": ""}],
		"image": {"url": "/api/photos/7", "alt": " Dwie  wstążki "}
	}`))
	if c.Name != "Tagliatelle" || c.Slug != "tagliatelle" || c.Summary != "Płaskie wstążki." {
		t.Errorf("name/slug/summary: %q %q %q", c.Name, c.Slug, c.Summary)
	}
	if c.Status != entities.KnowledgeDraft {
		t.Errorf("status %q, a new card must be a draft unless told otherwise", c.Status)
	}
	if len(c.Aliases) != 2 || c.Aliases[1].Alias != "taśmy" {
		t.Errorf("aliases %+v", c.Aliases)
	}
	if c.Body == nil || *c.Body != "Pierwszy.\n\nDrugi." {
		t.Errorf("body %v", c.Body)
	}
	if len(c.Facts) != 1 || c.Facts[0].Note != nil {
		t.Errorf("facts %+v", c.Facts)
	}
	if *c.ImageAlt != "Dwie wstążki" {
		t.Errorf("alt %q", *c.ImageAlt)
	}
	if errs := validateKnowledgeFields(c); len(errs) != 0 {
		t.Errorf("unexpected errors %v", errs)
	}
}

// PUT: a missing field = unchanged, null = cleared, [] = emptied.
func TestApplyKnowledgeRequestKeepsMissingFields(t *testing.T) {
	body, url, alt := "Opis.", "/api/photos/7", "Wstążki"
	full := func() entities.KnowledgeCard {
		return entities.KnowledgeCard{
			ID: 3, Name: "Tagliatelle", Slug: "moje-tagliatelle", Summary: "S.", Body: &body, ImageURL: &url, ImageAlt: &alt,
			Status:  entities.KnowledgePublished,
			Aliases: []entities.KnowledgeCardAlias{{Alias: "wstążki"}},
			Facts:   []entities.KnowledgeCardFact{{Name: "ciasto", Value: "jajeczne"}},
		}
	}
	c := full()
	applyKnowledgeRequest(&c, cardRequest(t, `{}`))
	if !reflect.DeepEqual(c, full()) {
		t.Errorf("empty PUT changed the card: %+v", c)
	}
	applyKnowledgeRequest(&c, cardRequest(t, `{"name": "Inna"}`))
	if c.Slug != "moje-tagliatelle" {
		t.Errorf("renaming must not move the address, got %q", c.Slug)
	}
	applyKnowledgeRequest(&c, cardRequest(t, `{"body": null, "image": null, "aliases": [], "facts": [], "slug": "", "status": "draft"}`))
	if c.Body != nil || c.ImageURL != nil || c.ImageAlt != nil || len(c.Aliases) != 0 || len(c.Facts) != 0 {
		t.Errorf("null / [] must clear: %+v", c)
	}
	if c.Slug != "inna" || c.Status != entities.KnowledgeDraft {
		t.Errorf("slug %q status %q", c.Slug, c.Status)
	}
}

func TestValidateKnowledgeFields(t *testing.T) {
	long := func(n int) string { return strings.Repeat("ż", n) }
	cases := []struct {
		name, body string
		want       []string
	}{
		{"empty", `{}`, []string{"name", "summary"}},
		{"limits fit", `{"name":"` + long(120) + `","slug":"a","summary":"` + long(160) + `"}`, []string{}},
		{"too long", `{"name":"` + long(121) + `","slug":"a","summary":"` + long(161) + `","aliases":["` + long(81) + `"]}`,
			[]string{"name", "summary", "aliases[0]"}},
		{"bad slug", `{"name":"A","slug":"Ąę b","summary":"s"}`, []string{"slug"}},
		{"nothing to make a slug from", `{"name":"???","summary":"s"}`, []string{"slug"}},
		{"reserved slug", `{"name":"Topics","summary":"s"}`, []string{"slug"}},
		{"image without alt", `{"name":"A","summary":"s","image":{"url":"/api/photos/1","alt":" "}}`, []string{"image.alt"}},
		{"foreign image", `{"name":"A","summary":"s","image":{"url":"https://x.test/a.svg","alt":"a"}}`, []string{"image.url"}},
		{"half a fact", `{"name":"A","summary":"s","facts":[{"name":"ciasto","value":""},{"name":"","value":"x"}]}`,
			[]string{"facts[0].value", "facts[1].name"}},
		{"bad status", `{"name":"A","summary":"s","status":"public"}`, []string{"status"}},
	}
	for _, tc := range cases {
		var c entities.KnowledgeCard
		applyKnowledgeRequest(&c, cardRequest(t, tc.body))
		if got := errFields(validateKnowledgeFields(c)); !reflect.DeepEqual(got, tc.want) {
			t.Errorf("%s: %v, want %v", tc.name, got, tc.want)
		}
	}
}

func TestKnowledgeCardRefHidesDrafts(t *testing.T) {
	c := entities.KnowledgeCard{Slug: "a", Name: "A", Summary: "s", Status: entities.KnowledgeDraft}
	if KnowledgeCardRef(nil) != nil || KnowledgeCardRef(&c) != nil {
		t.Error("no card and a draft must both give nil")
	}
	c.Status = entities.KnowledgePublished
	if r := KnowledgeCardRef(&c); r == nil || r.Slug != "a" {
		t.Errorf("published card: %+v", r)
	}
}

func TestSetKnowledgeCards(t *testing.T) {
	one, two, three := uint(1), uint(2), uint(3)
	rows := []dtos.RecipeIngredientDto{
		{IngredientID: 1, Substitutes: []dtos.RecipeSubstituteDto{{IngredientID: 2}, {IngredientID: 3}}},
		{IngredientID: 4},
	}
	setKnowledgeCards(rows, []entities.KnowledgeCard{
		{Slug: "a", Status: entities.KnowledgePublished, IngredientID: &one},
		{Slug: "b", Status: entities.KnowledgePublished, IngredientID: &two},
		{Slug: "c", Status: entities.KnowledgeDraft, IngredientID: &three},
	})
	if rows[0].Card == nil || rows[0].Card.Slug != "a" || rows[1].Card != nil {
		t.Errorf("rows: %+v %+v", rows[0].Card, rows[1].Card)
	}
	if s := rows[0].Substitutes; s[0].Card == nil || s[0].Card.Slug != "b" || s[1].Card != nil {
		t.Errorf("substitutes: %+v", s)
	}
}

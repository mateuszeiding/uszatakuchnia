package services

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
	"time"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func patch(t *testing.T, body string) dtos.PatchIdeaRequest {
	t.Helper()
	var req dtos.PatchIdeaRequest
	if err := json.Unmarshal([]byte(body), &req); err != nil {
		t.Fatal(err)
	}
	return req
}

func TestIdeaTitle(t *testing.T) {
	if got, fe := IdeaTitle("  Ramen \n shoyu  "); fe != nil || got != "Ramen shoyu" {
		t.Errorf("got %q %v", got, fe)
	}
	if _, fe := IdeaTitle("   "); fe == nil || fe.Field != "title" {
		t.Errorf("empty title passed: %v", fe)
	}
	if _, fe := IdeaTitle(strings.Repeat("ż", 120)); fe != nil {
		t.Errorf("120 runes rejected: %v", fe)
	}
	if _, fe := IdeaTitle(strings.Repeat("ż", 121)); fe == nil {
		t.Error("121 runes passed")
	}
}

func TestApplyIdeaPatch(t *testing.T) {
	now := time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)
	rid := uint(5)
	base := func() entities.Idea {
		return entities.Idea{Title: "Pizza", Notes: "a", Status: entities.IdeaTodo, RecipeID: &rid}
	}

	i := base()
	if errs := ApplyIdeaPatch(&i, patch(t, `{"notes":"linia 1\n\nlinia 2\n  "}`), now); len(errs) > 0 {
		t.Fatal(errs)
	}
	if i.Notes != "linia 1\n\nlinia 2" || i.Title != "Pizza" || i.RecipeID == nil {
		t.Errorf("notes-only patch changed more: %+v", i)
	}

	i = base()
	ApplyIdeaPatch(&i, patch(t, `{"status":"done"}`), now)
	if i.Status != entities.IdeaDone || i.DoneAt == nil || !i.DoneAt.Equal(now) {
		t.Errorf("done: %+v", i)
	}
	ApplyIdeaPatch(&i, patch(t, `{"status":"done"}`), now.Add(time.Hour))
	if !i.DoneAt.Equal(now) {
		t.Errorf("done again moved done_at: %v", i.DoneAt)
	}
	ApplyIdeaPatch(&i, patch(t, `{"status":"todo"}`), now)
	if i.Status != entities.IdeaTodo || i.DoneAt != nil {
		t.Errorf("todo: %+v", i)
	}

	i = base()
	ApplyIdeaPatch(&i, patch(t, `{"recipeId":null}`), now)
	if i.RecipeID != nil {
		t.Errorf("null did not unlink: %v", *i.RecipeID)
	}
	i = base()
	ApplyIdeaPatch(&i, patch(t, `{"recipeId":9}`), now)
	if i.RecipeID == nil || *i.RecipeID != 9 {
		t.Errorf("recipeId 9: %v", i.RecipeID)
	}

	i = base()
	errs := ApplyIdeaPatch(&i, patch(t, `{"title":" ","status":"maybe"}`), now)
	if len(errs) != 2 {
		t.Errorf("want title + status errors, got %v", errs)
	}
}

func TestPatchColumnsOnlyWhatTheRequestSets(t *testing.T) {
	cases := map[string][]string{
		`{"notes":""}`:               {"notes", "updated_at"},
		`{"status":"done"}`:          {"status", "done_at", "updated_at"},
		`{"recipeId":null}`:          {"recipe_id", "updated_at"},
		`{"title":"x","recipeId":3}`: {"title", "recipe_id", "updated_at"},
		`{}`:                         {"updated_at"},
	}
	for body, want := range cases {
		if got := PatchColumns(patch(t, body)); !reflect.DeepEqual(got, want) {
			t.Errorf("%s: %v, want %v", body, got, want)
		}
	}
}

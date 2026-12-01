package dtos

import (
	"bytes"
	"encoding/json"
	"time"
)

type IdeaRecipeDto struct {
	ID     uint   `json:"id"`
	Name   string `json:"name"`
	Status string `json:"status"`
}

type IdeaDto struct {
	ID        uint           `json:"id"`
	Title     string         `json:"title"`
	Notes     string         `json:"notes"`
	Status    string         `json:"status"`
	DoneAt    *time.Time     `json:"doneAt"`
	Recipe    *IdeaRecipeDto `json:"recipe"`
	CreatedAt time.Time      `json:"createdAt"`
	UpdatedAt time.Time      `json:"updatedAt"`
}

type CreateIdeaRequest struct {
	Title string `json:"title"`
}

// PatchIdeaRequest changes only the fields present in the body (the notes autosave sends just "notes").
// "recipeId": null unlinks the recipe, so a missing key has to differ from null.
type PatchIdeaRequest struct {
	Title    *string      `json:"title"`
	Notes    *string      `json:"notes"`
	Status   *string      `json:"status"`
	RecipeID OptionalUint `json:"recipeId"`
}

// OptionalUint tells a missing key (Set false) from null (Set true, Value nil).
type OptionalUint struct {
	Set   bool
	Value *uint
}

func (o *OptionalUint) UnmarshalJSON(b []byte) error {
	o.Set = true
	if bytes.Equal(bytes.TrimSpace(b), []byte("null")) {
		o.Value = nil
		return nil
	}
	var v uint
	if err := json.Unmarshal(b, &v); err != nil {
		return err
	}
	o.Value = &v
	return nil
}

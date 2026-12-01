package dtos

import "time"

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
	Title    *string        `json:"title"`
	Notes    *string        `json:"notes"`
	Status   *string        `json:"status"`
	RecipeID Optional[uint] `json:"recipeId"`
}

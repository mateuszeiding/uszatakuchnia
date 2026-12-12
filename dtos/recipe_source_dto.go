package dtos

type RecipeSourceDto struct {
	Name string  `json:"name"`
	URL  *string `json:"url"`
	Note *string `json:"note"`
}

type UpsertSourceRequest struct {
	Name string  `json:"name"`
	URL  *string `json:"url"`
	Note *string `json:"note"`
}

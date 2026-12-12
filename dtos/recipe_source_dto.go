package dtos

type RecipeSourceDto struct {
	Name     string  `json:"name"`
	URL      *string `json:"url"`
	Note     *string `json:"note"`
	Relation string  `json:"relation"` // "based_on" | "inspiration"
}

type UpsertSourceRequest struct {
	Name     string  `json:"name"`
	URL      *string `json:"url"`
	Note     *string `json:"note"`
	Relation string  `json:"relation"` // "based_on" | "inspiration"; missing or empty = "based_on"
}

package mappers

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

// MapRecipeSourcesToDto expects Sources preloaded in sort_order.
func MapRecipeSourcesToDto(a []entities.RecipeSource) []dtos.RecipeSourceDto {
	out := make([]dtos.RecipeSourceDto, 0, len(a))
	for _, s := range a {
		out = append(out, dtos.RecipeSourceDto{Name: s.Name, URL: s.URL, Note: s.Note, Relation: s.RelationOrDefault()})
	}
	return out
}

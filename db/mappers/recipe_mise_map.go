package mappers

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

// MapRecipeMiseToDto expects Mise preloaded in sort_order.
func MapRecipeMiseToDto(a []entities.RecipeMiseItem) []dtos.RecipeMiseDto {
	out := make([]dtos.RecipeMiseDto, 0, len(a))
	for _, m := range a {
		out = append(out, dtos.RecipeMiseDto{
			Key: m.Key, Text: m.Text, How: m.How, BeforeStep: m.BeforeStep, When: m.When,
		})
	}
	return out
}

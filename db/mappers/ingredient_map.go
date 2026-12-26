package mappers

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

// Traits and allergens are filled in by services.FillIngredientTraits.
func MapIngredientToDto(e entities.Ingredient) dtos.IngredientDto {
	ingredientType := dtos.TypeDto{
		Name: e.Type.Name,
		Code: e.Type.Code,
	}

	return dtos.IngredientDto{
		ID:       e.ID,
		Name:     e.Name,
		ParentID: e.ParentID,
		Summary:  e.Summary,
		Type:     ingredientType,
		Image:    MapImageToDto(&e.Image),

		SkipShopping: e.SkipShopping,
	}
}

func MapIngredientArrayToDto(a []entities.Ingredient) []dtos.IngredientDto {
	out := make([]dtos.IngredientDto, 0, len(a))
	for _, i := range a {
		out = append(out, MapIngredientToDto(i))
	}
	return out
}

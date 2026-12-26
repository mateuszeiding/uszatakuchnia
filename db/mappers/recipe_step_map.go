package mappers

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func MapRecipeStepToDto(e entities.RecipeStep) dtos.RecipeStepDto {
	return dtos.RecipeStepDto{
		StepNo:   e.StepNo,
		Section:  e.Section,
		Text:     e.Text,
		Prep:     e.Prep,
		PrepLead: e.PrepLead,
		Optional: e.Optional,
		TimeMin:  e.TimeMin,
		TimeMax:  e.TimeMax,
		Hints:    append([]string{}, e.Hints...),
	}
}

func MapRecipeStepArrayToDto(a []entities.RecipeStep) []dtos.RecipeStepDto {
	out := make([]dtos.RecipeStepDto, 0, len(a))
	for _, i := range a {
		out = append(out, MapRecipeStepToDto(i))
	}
	return out
}

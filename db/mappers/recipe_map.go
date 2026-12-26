package mappers

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func recipeNeedsPrep(steps []entities.RecipeStep) bool {
	for _, s := range steps {
		if s.Prep && !s.Optional {
			return true
		}
	}
	return false
}

// MapRecipeToDto needs these preloads: Photo, PieceUnit, PieceSizes, Steps, Ingredients.Ingredient.Type, Ingredients.Unit, Taxonomy.Value.Axis.
// Allergens and traits are filled in by services.FillRecipeTraits, ingredient gramsPerUnit by services.FillGramsPerUnit.
func MapRecipeToDto(e entities.Recipe) dtos.RecipeDto {
	return dtos.RecipeDto{
		ID:             e.ID,
		Name:           e.Name,
		Servings:       e.Servings,
		Portion:        MapRecipePortion(e),
		PortionWeightG: e.PortionWeightG,
		Description:    e.Description,
		Tagline:        e.Tagline,
		Tip:            e.Tip,
		Cautions:       append([]string{}, e.Cautions...),
		TimeMin:        e.TimeMin,
		TimeMax:        e.TimeMax,
		Difficulty:     e.Difficulty,
		Status:         e.Status,
		NeedsPrep:      recipeNeedsPrep(e.Steps),
		Taxonomy:       MapRecipeTaxonomyToDto(e.Taxonomy),
		Nutrition:      e.Nutrition,
		Photo:          MapRecipePhotoToDto(e.Photo),
		Steps:          MapRecipeStepArrayToDto(e.Steps),
		Ingredients:    MapRecipeIngredientArrayToDto(e.Ingredients),
		Equipment:      MapRecipeEquipmentToDto(e.Equipment),
		Sources:        MapRecipeSourcesToDto(e.Sources),
		Mise:           MapRecipeMiseToDto(e.Mise),
	}
}

func MapRecipeBaseToDto(e entities.RecipeBase) dtos.RecipeBaseDto {
	return dtos.RecipeBaseDto{
		ID:         e.ID,
		Name:       e.Name,
		Tagline:    e.Tagline,
		TimeMin:    e.TimeMin,
		TimeMax:    e.TimeMax,
		Difficulty: e.Difficulty,
		Status:     e.Status,
		NeedsPrep:  e.NeedsPrep,
		Taxonomy:   MapRecipeTaxonomyToDto(e.Taxonomy),
		Photo:      MapRecipePhotoToDto(e.Photo),
		Servings:   e.Servings,
		Portion:    mapRecipeBasePortion(e),
		Kcal:       recipeKcal(e.Nutrition),
	}
}

// recipeKcal is nil for an unreliable recipe too: the list card then shows no "~kcal".
func recipeKcal(n *entities.RecipeNutrition) *entities.SumRange {
	if n == nil || n.Unreliable {
		return nil
	}
	if k, ok := n.PerPortion["kcal"]; ok {
		return &k
	}
	return nil
}

func MapRecipeArrayToDto(a []entities.Recipe) []dtos.RecipeDto {
	out := make([]dtos.RecipeDto, 0, len(a))
	for _, i := range a {
		out = append(out, MapRecipeToDto(i))
	}
	return out
}

func MapRecipeBaseArrayToDto(a []entities.RecipeBase) []dtos.RecipeBaseDto {
	out := make([]dtos.RecipeBaseDto, 0, len(a))
	for _, i := range a {
		out = append(out, MapRecipeBaseToDto(i))
	}
	return out
}

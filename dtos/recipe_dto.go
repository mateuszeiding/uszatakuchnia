package dtos

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/traits"
)

type RecipeTaxonomyDto map[string][]TaxonomyValueDto

type RecipeDto struct {
	ID       uint       `json:"id"`
	Name     string     `json:"name"`
	Servings int        `json:"servings"`
	Portion  PortionDto `json:"portion"`
	// Cooked weight per portion unit (see entities.Recipe.PortionWeightG); null = not given.
	PortionWeightG *int              `json:"portionWeightG"`
	Description    *string           `json:"description,omitempty"`
	Tagline        *string           `json:"tagline,omitempty"`
	Tip            *string           `json:"tip,omitempty"`
	Cautions       []string          `json:"cautions"`
	TimeMin        int               `json:"timeMin"`
	TimeMax        *int              `json:"timeMax,omitempty"`
	Difficulty     *int              `json:"difficulty,omitempty"`
	Status         string            `json:"status"`
	NeedsPrep      bool              `json:"needsPrep"`
	Taxonomy       RecipeTaxonomyDto `json:"taxonomy"`
	Allergens      []string          `json:"allergens"`
	// Per-serving macros computed from the ingredients; null = no data.
	Nutrition   *entities.RecipeNutrition `json:"nutrition"`
	Photo       *RecipePhotoDto           `json:"photo,omitempty"`
	Steps       []RecipeStepDto           `json:"steps"`
	Ingredients []RecipeIngredientDto     `json:"ingredients"`
	Equipment   []RecipeEquipmentDto      `json:"equipment"`
	// Sources ("Na podstawie" / "Inspiracja") in the author's order; [] = none.
	Sources []RecipeSourceDto `json:"sources"`
	// "Mise en place" preparations in the author's order; [] = none.
	Mise []RecipeMiseDto `json:"mise"`
	// Glossary terms marked in the steps and hints (missing ones skipped: the page shows the bare word).
	Terms []GlossaryTermDto `json:"terms"`
	// Ingredient rows of other recipes that link to this one (content of the delete modal).
	LinkedFrom []RecipeLinkSourceDto `json:"linkedFrom"`
}

type RecipeLinkSourceDto struct {
	RecipeID       uint   `json:"recipeId"`
	RecipeName     string `json:"recipeName"`
	IngredientName string `json:"ingredientName"`
}

type RecipeBaseDto struct {
	ID         uint              `json:"id"`
	Name       string            `json:"name"`
	Tagline    *string           `json:"tagline,omitempty"`
	TimeMin    int               `json:"timeMin"`
	TimeMax    *int              `json:"timeMax,omitempty"`
	Difficulty *int              `json:"difficulty,omitempty"`
	Status     string            `json:"status"`
	NeedsPrep  bool              `json:"needsPrep"`
	Taxonomy   RecipeTaxonomyDto `json:"taxonomy"`
	Photo      *RecipePhotoDto   `json:"photo,omitempty"`
	Servings   int               `json:"servings"`
	Portion    PortionDto        `json:"portion"`
	// Kcal per serving / piece of the base size / piece of the form (whole form without pieces); null = no data.
	Kcal *entities.SumRange `json:"kcal"`
	// Ingredient names: the list search matches them too.
	IngredientNames []string `json:"ingredientNames"`
	// Substitute names (deduplicated): the list search matches them too ("pancetta" → Ragù).
	SubstituteNames []string `json:"substituteNames"`
	// Main ingredients with traits: the list works the diets out with the same rules as the recipe page.
	Items []RecipeItemDto `json:"items"`
}

// RecipeItemDto is one ingredient row as the diet rules see it.
type RecipeItemDto struct {
	IngredientID uint            `json:"ingredientId"`
	Name         string          `json:"name"`
	Optional     bool            `json:"optional"`
	Traits       traits.Resolved `json:"traits"`
}

type UpsertRecipeRequest struct {
	Name        string  `json:"name"`
	Servings    int     `json:"servings"`
	Description *string `json:"description"`
	Tagline     *string `json:"tagline"`
	Tip         *string `json:"tip"`
	TimeMin     int     `json:"timeMin"` // minutes; 0 = not given (drafts only)
	TimeMax     *int    `json:"timeMax"`
	Difficulty  *int    `json:"difficulty"`
	PhotoUrl    *string `json:"photoUrl"`
	Status      string  `json:"status"`
	// Notes; nil = unchanged (older client), on create nil = [].
	Cautions *[]string `json:"cautions"`
	// nil = unchanged (older client, content/ scripts); on create nil = "servings".
	Portion *UpsertPortionRequest `json:"portion"`
	// Missing = unchanged (content/ scripts, older clients); null = no weight.
	PortionWeightG Optional[int] `json:"portionWeightG"`

	TaxonomyValueIDs []uint `json:"taxonomyValueIds"`

	Steps       []UpsertStepRequest       `json:"steps"`
	Ingredients []UpsertIngredientRequest `json:"ingredients"`
	// nil = unchanged (older client); [] = recipe without equipment.
	Equipment *[]UpsertEquipmentRequest `json:"equipment"`
	// nil = unchanged (content/ scripts, older clients); [] = no sources. Blank rows are skipped.
	Sources *[]UpsertSourceRequest `json:"sources"`
	// nil = unchanged (content/ scripts, older clients); [] = no preparations.
	Mise *[]UpsertMiseRequest `json:"mise"`
}

type UpsertStepRequest struct {
	StepNo   int      `json:"stepNo"`
	Section  *string  `json:"section"`
	Text     string   `json:"text"`
	Prep     bool     `json:"prep"`
	PrepLead *string  `json:"prepLead"`
	Optional bool     `json:"optional"`
	// Minutes: null = not given, 0 = a moment, a number or a range (TimeMax >= TimeMin). Both missing = the time the
	// step already has (services.keepStepTimes), so a client that doesn't know the fields can't wipe it; none on create.
	TimeMin Optional[int] `json:"timeMin"`
	TimeMax Optional[int] `json:"timeMax"`
	Hints   []string      `json:"hints"`
}

type UpsertIngredientRequest struct {
	SortOrder int `json:"sortOrder"`
	// Stable row key ([a-z0-9-], up to 32); empty = the server picks one. Keep it on a round trip, or the
	// step refs {{ing:<key>}} to this row break.
	Key          string  `json:"key"`
	Section      *string `json:"section"`
	IngredientId uint    `json:"ingredientId"`
	Quantity     *string `json:"quantity"`
	UnitId       *uint   `json:"unitId"`
	Note         *string `json:"note"`
	Optional     bool    `json:"optional"`
	// How much of the row we eat, in % (0–100); nil = 100. Macros and the portion weight hint only.
	EatenPct *int `json:"eatenPct"`
	// Link to the recipe for this ingredient; nil = none.
	LinkedRecipeId *uint `json:"linkedRecipeId"`
	// Substitutes in order; nil / [] = none.
	Substitutes []UpsertSubstituteRequest `json:"substitutes"`
}

type UpsertSubstituteRequest struct {
	IngredientId uint `json:"ingredientId"`
	Mix          bool `json:"mix"`
	// Own amount for the whole recipe (full, also with mix); both nil / missing = like the main row.
	// Always both: one without the other, an unparsable or non-positive quantity or an unknown unit = 422.
	Quantity *string `json:"quantity"`
	UnitId   *uint   `json:"unitId"`
	// "good" | "medium" | "fallback" | null (not rated); anything else = 422. Missing = the rating this swap (row,
	// ingredient, mix) already has, so a client that doesn't know the field can't wipe ratings; none on create.
	Rating Optional[string] `json:"rating"`
}

// FieldError is a validation error attached to a form field (e.g. "ingredients[2].quantity").
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

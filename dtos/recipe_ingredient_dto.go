package dtos

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/traits"
)

type RecipeIngredientDto struct {
	SortOrder int `json:"sortOrder"`
	// Stable row key; steps refer to the row with {{ing:<key>}}.
	Key     string  `json:"key"`
	Section *string `json:"section,omitempty"`

	IngredientID   uint   `json:"ingredientId"`
	IngredientName string `json:"ingredientName"`

	Quantity *string `json:"quantity,omitempty"`
	UnitID   *uint   `json:"unitId,omitempty"`
	Unit     *string `json:"unit,omitempty"` // unit name (dictionary form); the frontend inflects it
	Note     *string `json:"note,omitempty"`
	Optional bool    `json:"optional"`
	// How much of the row we eat, in % (100 all, 0 strained, 1–99 a part); substitutes inherit it.
	EatenPct int `json:"eatenPct"`

	// The ingredient sits under another one in the tree.
	HasParent bool `json:"hasParent"`
	// What it is and what it's for: the published card's summary, else the ingredient's own; nil = none.
	About *string `json:"about"`

	Allergens []string `json:"allergens"`
	// Everything the rules need (web/src/shared/traits/rules.ts); allergens above are only the certain ones.
	Traits traits.Resolved `json:"traits"`
	// Strengths per 100 g for the dish stats (web/src/shared/stats/engine.ts); a missing code is unknown.
	Stats traits.Stats `json:"stats"`

	// Store aisle (shopping list).
	IngredientType IngredientTypeRefDto `json:"ingredientType"`
	// Skipped on the shopping list (e.g. water).
	SkipShopping bool `json:"skipShopping"`
	// Grams per 1 unit of this row; nil = can't convert (the shopping list adds up mixed units via grams).
	GramsPerUnit *GramsRangeDto `json:"gramsPerUnit"`
	// Weight of one "sztuka" with named sizes, for approximate pieces next to grams; nil = no such conversion.
	Piece *PieceDto `json:"piece"`

	// The ingredient's published knowledge card; nil = none. The name in the row opens it.
	Card *KnowledgeCardRefDto `json:"card"`

	// Drafts are returned too (with their status): the public page hides them, the form shows them.
	LinkedRecipe *LinkedRecipeDto `json:"linkedRecipe"`

	// This row's share of the per-serving macros (shares add up to RecipeDto.nutrition); nil = the row doesn't count
	// (optional, to taste, no quantity). The frontend computes the chosen variant's macros from these shares.
	Nutrition *entities.RecipeNutrition `json:"nutrition"`
	// Substitutes in order; [] = none.
	Substitutes []RecipeSubstituteDto `json:"substitutes"`
}

// RecipeSubstituteDto is a row's substitute with data for allergens, the shopping list and macros (no extra request).
type RecipeSubstituteDto struct {
	IngredientID uint   `json:"ingredientId"`
	Name         string `json:"name"`
	Mix          bool   `json:"mix"` // "half and half" with the main ingredient
	// "good" | "medium" | "fallback"; nil = not rated.
	Rating *string `json:"rating"`
	// As in the row, for the substitute.
	HasParent bool    `json:"hasParent"`
	About     *string `json:"about"`
	// Own amount for the whole recipe (full, also with mix), as in the row: quantity text, unit id and name.
	// All nil = the row's quantity and unit.
	Quantity       *string              `json:"quantity"`
	UnitID         *uint                `json:"unitId"`
	Unit           *string              `json:"unit"`
	Allergens      []string             `json:"allergens"`
	Traits         traits.Resolved      `json:"traits"`
	Stats          traits.Stats         `json:"stats"`
	IngredientType IngredientTypeRefDto `json:"ingredientType"`
	SkipShopping   bool                 `json:"skipShopping"`
	// Grams per 1 unit for the substitute, in its own unit when it has one (else the row's); nil = can't convert.
	GramsPerUnit *GramsRangeDto `json:"gramsPerUnit"`
	// As in the row, for the substitute.
	Piece *PieceDto            `json:"piece"`
	Card  *KnowledgeCardRefDto `json:"card"`
	// The ingredient has any macro data (otherwise "no nutrition data").
	HasNutrition bool `json:"hasNutrition"`
	// The variant's share of the per-serving macros (mix = half main + half substitute); nil = the row doesn't count.
	Nutrition *entities.RecipeNutrition `json:"nutrition"`
}

type LinkedRecipeDto struct {
	ID     uint    `json:"id"`
	Title  string  `json:"title"`
	Status string  `json:"status"`
	Image  *string `json:"image"`
}

type IngredientTypeRefDto struct {
	Code  string `json:"code"`
	Label string `json:"label"`
}

type GramsRangeDto struct {
	Min float64 `json:"min"`
	Max float64 `json:"max"`
}

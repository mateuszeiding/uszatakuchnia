package dtos

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/traits"
)

type IngredientDto struct {
	ID       uint   `json:"id"`
	Name     string `json:"name"`
	ParentID *uint  `json:"parentId"`
	// Own short description ("what sets it apart and what it's for"); nil = none. Where a card is published,
	// readers see the card's summary instead.
	Summary   *string              `json:"summary"`
	Card      *KnowledgeCardRefDto `json:"card"`      // the published card; nil = none
	Allergens []string             `json:"allergens"` // codes that are certainly in (own or inherited)
	// Own traits (a missing one is inherited) and resolved ones (an allergen that isn't there is unknown).
	OwnTraits traits.Own      `json:"ownTraits"`
	Traits    traits.Resolved `json:"traits"`
	// Own stats (missing = inherited, null = own "unknown") and resolved ones (missing = unknown; fat from the macros).
	OwnStats traits.OwnStats `json:"ownStats"`
	Stats    traits.Stats    `json:"stats"`
	UsedIn   int             `json:"usedIn"` // list only
	Type     TypeDto         `json:"type"`
	Image    *ImageDto       `json:"image"`
	// Never added to the shopping list (e.g. water).
	SkipShopping bool `json:"skipShopping"`

	// Macros per 100 g: own and resolved (own or inherited from sub-ingredients), keyed by entities.NutrientKeys.
	Nutrition         map[string]entities.MacroRange `json:"nutrition"`
	ResolvedNutrition map[string]entities.MacroRange `json:"resolvedNutrition"`
	// Unit conversions: own + inherited from ancestors (inherited) for units without an own one.
	Conversions []ConversionDto `json:"conversions"`
	// Own named sizes of one piece, in order; [] = none.
	PieceSizes []IngredientPieceSizeDto `json:"pieceSizes"`
	// The resolved "sztuka" weight with sizes, as in a recipe row (own or inherited); nil = no such conversion.
	Piece *PieceDto `json:"piece"`
}

type ConversionDto struct {
	UnitID    uint     `json:"unitId"`
	UnitName  string   `json:"unitName"`
	GramsMin  float64  `json:"gramsMin"`
	GramsMax  *float64 `json:"gramsMax"`
	Inherited bool     `json:"inherited"`
}

// A missing key in Nutrition = no own data.
type IngredientRequest struct {
	Name     string `json:"name"`
	TypeCode string `json:"typeCode"`
	// Codes the ingredient contains; it only adds them. Traits say more and win when both are given.
	Allergens []string `json:"allergens"`
	// Own traits, replaced as a whole: what isn't there is inherited. Missing (or null) = unchanged.
	Traits *traits.Own `json:"traits"`
	// Own stats, replaced as a whole like traits. Missing (or null) = unchanged.
	Stats    traits.OwnStats `json:"stats"`
	ParentID *uint           `json:"parentId"`
	// Up to 160 characters. Missing = unchanged, null or blank = none.
	Summary      Optional[string]               `json:"summary"`
	SkipShopping bool                           `json:"skipShopping"`
	Nutrition    map[string]entities.MacroRange `json:"nutrition"`
	Conversions  []ConversionRequest            `json:"conversions"`
	// Named sizes of one piece in order. Missing (or null) = leave them as they are, [] = remove them all.
	PieceSizes *[]IngredientPieceSizeRequest `json:"pieceSizes"`
}

// AddVarietiesRequest adds many sub-ingredients under one parent, all or nothing.
type AddVarietiesRequest struct {
	Items []VarietyRequest `json:"items"` // new ingredients
	Move  []MoveRequest    `json:"move"`  // existing ones without a parent, moved under this one
}

type VarietyRequest struct {
	Name    string  `json:"name"`
	Summary *string `json:"summary"`
}

// MoveRequest: the summary is saved only when the ingredient has none.
type MoveRequest struct {
	ID      uint    `json:"id"`
	Summary *string `json:"summary"`
}

type ConversionRequest struct {
	UnitID   uint     `json:"unitId"`
	GramsMin float64  `json:"gramsMin"`
	GramsMax *float64 `json:"gramsMax"`
}

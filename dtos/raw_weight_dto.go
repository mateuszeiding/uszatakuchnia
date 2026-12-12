package dtos

// RawWeightRequest: the form's ingredient rows (main variant) for the "Z surowych składników" hint.
type RawWeightRequest struct {
	Ingredients []RawWeightLine `json:"ingredients"`
}

type RawWeightLine struct {
	IngredientID uint    `json:"ingredientId"`
	Quantity     *string `json:"quantity"`
	UnitID       *uint   `json:"unitId"`
	Optional     bool    `json:"optional"`
	// How much of the row we eat, in %; nil = 100. The hint counts the row × this share.
	EatenPct *int `json:"eatenPct"`
}

// RawWeightDto: grams of the whole recipe (null = nothing converts) and rows left out of the sum, by name.
type RawWeightDto struct {
	Grams   *GramsRangeDto `json:"grams"`
	Missing []string       `json:"missing"`
	// Strained rows' share of the raw kcal, in % (rounded); the recipe page shows "niemiarodajne" when Unreliable.
	StrainedKcalPct int  `json:"strainedKcalPct"`
	Unreliable      bool `json:"unreliable"`
}

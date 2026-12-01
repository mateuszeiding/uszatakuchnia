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
}

// RawWeightDto: grams of the whole recipe (null = nothing converts) and rows left out of the sum, by name.
type RawWeightDto struct {
	Grams   *GramsRangeDto `json:"grams"`
	Missing []string       `json:"missing"`
}

package dtos

import "strings"

// PieceDto: how much one "sztuka" of the ingredient weighs, for the approximate pieces next to grams.
// Resolved through the ingredient tree; sizes come from the same ingredient as the conversion.
type PieceDto struct {
	GramsMin float64                  `json:"gramsMin"`
	GramsMax float64                  `json:"gramsMax"`
	Sizes    []IngredientPieceSizeDto `json:"sizes"` // [] = no named sizes
}

type IngredientPieceSizeDto struct {
	Forms     []string `json:"forms"` // [1, 2–4, 5+]
	GramsMin  float64  `json:"gramsMin"`
	GramsMax  float64  `json:"gramsMax"`
	IsDefault bool     `json:"isDefault"`
}

type IngredientPieceSizeRequest = IngredientPieceSizeDto

// Form is the k-th form of the name, trimmed; "" when missing.
func (s IngredientPieceSizeDto) Form(k int) string {
	if k >= len(s.Forms) {
		return ""
	}
	return strings.TrimSpace(s.Forms[k])
}

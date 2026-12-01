package services

import (
	"uszatakuchnia/dtos"
)

// MaxPortionWeightG caps recipes.portion_weight_g (a whole baking tray stays well under it).
const MaxPortionWeightG = 20000

// RawWeight sums the raw ingredients in grams through the same conversions as the macros (main variant, optional
// rows left out). Rows that can't be converted — no quantity, "do smaku", no conversion — are listed by name instead.
// Nil grams = nothing could be converted.
func (ix *NutritionIndex) RawWeight(lines []dtos.RawWeightLine) dtos.RawWeightDto {
	unitName := make(map[uint]string, len(ix.UnitIDByName))
	for name, id := range ix.UnitIDByName {
		unitName[id] = name
	}
	out := dtos.RawWeightDto{Missing: []string{}}
	seen := map[string]bool{}
	miss := func(id uint) {
		name := ix.Names[id]
		if name != "" && !seen[name] {
			seen[name] = true
			out.Missing = append(out.Missing, name)
		}
	}
	var sum dtos.GramsRangeDto
	counted := false
	for _, l := range lines {
		if l.Optional || l.IngredientID == 0 {
			continue
		}
		if _, known := ix.Names[l.IngredientID]; !known {
			continue
		}
		raw := ""
		if l.Quantity != nil {
			raw = *l.Quantity
		}
		qty, ok := ParseQuantity(raw)
		if !ok || qty.Empty || (l.UnitID != nil && ix.NoQtyUnits[*l.UnitID]) {
			miss(l.IngredientID)
			continue
		}
		name := ""
		if l.UnitID != nil {
			name = unitName[*l.UnitID]
		}
		g, ok := ix.GramsPerUnit(l.IngredientID, l.UnitID, name)
		if !ok {
			miss(l.IngredientID)
			continue
		}
		counted = true
		sum.Min += qty.Min * g.Min
		sum.Max += qty.Max * g.Upper()
	}
	if counted {
		out.Grams = &sum
	}
	return out
}

package services

import (
	"math"

	"uszatakuchnia/dtos"
)

// MaxPortionWeightG caps recipes.portion_weight_g (a whole baking tray stays well under it).
const MaxPortionWeightG = 20000

// RawWeight sums the raw ingredients in grams through the same conversions as the macros (main variant, optional
// rows left out, each row × its eaten share, strained rows not at all). Rows that can't be converted — no quantity,
// "do smaku", no conversion — are listed by name instead. Nil grams = nothing could be converted. It also says
// whether the recipe crosses the "niemiarodajne" threshold, for the notice under the form's ingredients.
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
	nl := make([]NutritionLine, 0, len(lines))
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
		if !ok {
			qty = Quantity{Empty: true}
		}
		name := ""
		if l.UnitID != nil {
			name = unitName[*l.UnitID]
		}
		noQty := l.UnitID != nil && ix.NoQtyUnits[*l.UnitID]
		line := NutritionLine{IngredientID: l.IngredientID, Qty: qty, UnitID: l.UnitID, UnitName: name, NoQty: noQty, EatenPct: l.EatenPct}
		nl = append(nl, line)
		eaten := line.Eaten()
		if eaten <= 0 {
			continue // strained: not in the weight, and not "missing" either
		}
		if qty.Empty || noQty {
			miss(l.IngredientID)
			continue
		}
		g, ok := ix.GramsPerUnit(l.IngredientID, l.UnitID, name)
		if !ok {
			miss(l.IngredientID)
			continue
		}
		counted = true
		share := float64(min(eaten, 100)) / 100
		sum.Min += qty.Min * g.Min * share
		sum.Max += qty.Max * g.Upper() * share
	}
	if counted {
		out.Grams = &sum
	}
	n, _, _ := ix.accumulate(nl, 1)
	if n.KcalRaw > 0 {
		out.StrainedKcalPct = int(math.Round(n.KcalStrained / n.KcalRaw * 100))
		// Never say "100%" while some counted ingredient still adds calories.
		if out.StrainedKcalPct == 100 && n.KcalStrained < n.KcalRaw {
			out.StrainedKcalPct = 99
		}
	}
	out.Unreliable = IsUnreliable(n.KcalRaw, n.KcalStrained)
	return out
}

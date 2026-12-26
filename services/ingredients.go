package services

import (
	"fmt"
	"slices"
	"strings"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
)

const msgMaxBelowMin = "Max nie może być mniejsze niż min"

// MaxIngredientSummaryLen matches the column (characters), like the card summary.
const MaxIngredientSummaryLen = 160

// ValidateIngredientRequest validates macros, conversions and the parent of ingredient selfID (0 = new).
// "Max without min" can't occur in the JSON (min is required in a pair); the form enforces it.
func ValidateIngredientRequest(req dtos.IngredientRequest, ix *NutritionIndex, selfID uint) []dtos.FieldError {
	errs := []dtos.FieldError{}
	add := func(field, msg string) { errs = append(errs, dtos.FieldError{Field: field, Message: msg}) }

	for k, r := range req.Nutrition {
		f := "nutrition." + k
		if !slices.Contains(entities.NutrientKeys, k) {
			add(f, "Nieznana wartość odżywcza")
			continue
		}
		validateRange(r.Min, r.Max, f+".min", f+".max", add)
	}

	units := map[uint]string{}
	for name, id := range ix.UnitIDByName {
		units[id] = name
	}
	seen := map[uint]bool{}
	for i, c := range req.Conversions {
		f := fmt.Sprintf("conversions[%d]", i)
		name, known := units[c.UnitID]
		switch {
		case !known:
			add(f+".unitId", "Nieznana jednostka")
		case fixedGrams[name] != 0 || ix.NoQtyUnits[c.UnitID]:
			add(f+".unitId", fmt.Sprintf("Jednostka „%s” nie potrzebuje przelicznika", name))
		case seen[c.UnitID]:
			add(f+".unitId", "Ta jednostka ma już przelicznik")
		}
		seen[c.UnitID] = true
		validateRange(c.GramsMin, c.GramsMax, f+".gramsMin", f+".gramsMax", add)
	}

	if req.PieceSizes != nil {
		validatePieceSizes(*req.PieceSizes, seen[ix.UnitIDByName[entities.PieceUnitName]], add)
	}

	if req.Summary.Value != nil {
		validateSummary(*req.Summary.Value, "summary", add)
	}
	if req.Traits != nil {
		for field, msg := range req.Traits.Validate() {
			add("traits."+field, msg)
		}
	}
	for code, msg := range req.Stats.Validate() {
		add("stats."+code, msg)
	}
	if req.ParentID != nil {
		if msg := ix.parentError(selfID, *req.ParentID); msg != "" {
			add("parentId", msg)
		}
	}
	return errs
}

func validateRange(min float64, max *float64, fMin, fMax string, add func(string, string)) {
	if min < 0 {
		add(fMin, "Wartość nie może być ujemna")
	}
	if max != nil && *max < 0 {
		add(fMax, "Wartość nie może być ujemna")
	} else if max != nil && *max < min {
		add(fMax, msgMaxBelowMin)
	}
}

// isSelfOrDescendant reports whether id is root or lies in its subtree (walking up from id).
func (ix *NutritionIndex) isSelfOrDescendant(id, root uint) bool {
	seen := map[uint]bool{}
	for cur := &id; cur != nil && !seen[*cur]; cur = ix.Parent[*cur] {
		if *cur == root {
			return true
		}
		seen[*cur] = true
	}
	return false
}

// SaveIngredient saves the ingredient from the request (fields, parent, macros, traits, stats, conversions, piece sizes) and
// recomputes macros of all recipes. Call inside a transaction, after validation.
func SaveIngredient(tx *gorm.DB, ing *entities.Ingredient, req dtos.IngredientRequest, typeID uint) error {
	ing.Name = strings.TrimSpace(req.Name)
	ing.TypeID = typeID
	ing.ParentID = req.ParentID
	ing.SkipShopping = req.SkipShopping
	if req.Summary.Set {
		ing.Summary = cleanSummary(req.Summary.Value)
	}
	for _, k := range entities.NutrientKeys {
		if r, ok := req.Nutrition[k]; ok {
			ing.SetMacro(k, &r)
		} else {
			ing.SetMacro(k, nil)
		}
	}
	if err := tx.Omit("Type", "Parent", "Image", "Allergens", "Stats", "Conversions", "PieceSizes").Save(ing).Error; err != nil {
		return err
	}

	if req.Traits != nil {
		if err := saveTraits(tx, ing.ID, *req.Traits); err != nil {
			return err
		}
	} else if err := addContained(tx, ing.ID, req.Allergens); err != nil {
		return err
	}
	if req.Stats != nil {
		if err := saveStats(tx, ing.ID, req.Stats); err != nil {
			return err
		}
	}

	if err := tx.Where("ingredient_id = ?", ing.ID).Delete(&entities.IngredientUnitConversion{}).Error; err != nil {
		return err
	}
	for _, c := range req.Conversions {
		row := entities.IngredientUnitConversion{IngredientID: ing.ID, UnitID: c.UnitID, GramsMin: c.GramsMin, GramsMax: c.GramsMax}
		if err := tx.Create(&row).Error; err != nil {
			return err
		}
	}
	if req.PieceSizes != nil {
		if err := savePieceSizes(tx, ing.ID, *req.PieceSizes); err != nil {
			return err
		}
	}
	return RecomputeRecipes(tx)
}

func FillIngredientNutrition(d *dtos.IngredientDto, ix *NutritionIndex) {
	d.Nutrition = map[string]entities.MacroRange(ix.Own[d.ID])
	if d.Nutrition == nil {
		d.Nutrition = map[string]entities.MacroRange{}
	}
	d.ResolvedNutrition = ix.ResolveMacros(d.ID)
	d.PieceSizes = mapPieceSizes(ix.PieceSizes[d.ID])
	d.Piece = ix.ResolvePiece(d.ID)

	unitNames := map[uint]string{}
	for name, id := range ix.UnitIDByName {
		unitNames[id] = name
	}
	d.Conversions = []dtos.ConversionDto{}
	taken := map[uint]bool{}
	seen := map[uint]bool{}
	id := d.ID
	for cur := &id; cur != nil && !seen[*cur]; cur = ix.Parent[*cur] {
		seen[*cur] = true
		unitIDs := make([]uint, 0, len(ix.Conversions[*cur]))
		for u := range ix.Conversions[*cur] {
			unitIDs = append(unitIDs, u)
		}
		slices.Sort(unitIDs)
		for _, u := range unitIDs {
			if taken[u] {
				continue
			}
			taken[u] = true
			r := ix.Conversions[*cur][u]
			d.Conversions = append(d.Conversions, dtos.ConversionDto{
				UnitID: u, UnitName: unitNames[u], GramsMin: r.Min, GramsMax: r.Max, Inherited: *cur != d.ID,
			})
		}
	}
}

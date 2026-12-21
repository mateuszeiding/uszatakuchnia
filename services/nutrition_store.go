package services

import (
	"uszatakuchnia/db/entities"

	"gorm.io/gorm"
)

// LoadNutritionIndex loads all ingredients, conversions, piece sizes and units (the tables are small).
func LoadNutritionIndex(tx *gorm.DB) (*NutritionIndex, error) {
	var ings []entities.Ingredient
	if err := tx.Omit("Type", "Parent", "Image").Find(&ings).Error; err != nil {
		return nil, err
	}
	var convs []entities.IngredientUnitConversion
	if err := tx.Find(&convs).Error; err != nil {
		return nil, err
	}
	var sizes []entities.IngredientPieceSize
	if err := tx.Order("sort, id").Find(&sizes).Error; err != nil {
		return nil, err
	}
	var units []entities.Unit
	if err := tx.Find(&units).Error; err != nil {
		return nil, err
	}

	ix := &NutritionIndex{
		Own:          map[uint]Macros{},
		Children:     map[uint][]uint{},
		Parent:       map[uint]*uint{},
		Conversions:  map[uint]map[uint]entities.MacroRange{},
		PieceSizes:   map[uint][]entities.IngredientPieceSize{},
		Names:        map[uint]string{},
		NoQtyUnits:   map[uint]bool{},
		UnitIDByName: map[string]uint{},
	}
	for _, ing := range ings {
		ix.Names[ing.ID] = ing.Name
		ix.Parent[ing.ID] = ing.ParentID
		if ing.ParentID != nil {
			ix.Children[*ing.ParentID] = append(ix.Children[*ing.ParentID], ing.ID)
		}
		own := Macros{}
		for _, k := range entities.NutrientKeys {
			if r := ing.MacroOf(k); r != nil {
				own[k] = *r
			}
		}
		if len(own) > 0 {
			ix.Own[ing.ID] = own
		}
	}
	for _, c := range convs {
		if ix.Conversions[c.IngredientID] == nil {
			ix.Conversions[c.IngredientID] = map[uint]entities.MacroRange{}
		}
		ix.Conversions[c.IngredientID][c.UnitID] = entities.MacroRange{Min: c.GramsMin, Max: c.GramsMax}
	}
	for _, s := range sizes {
		ix.PieceSizes[s.IngredientID] = append(ix.PieceSizes[s.IngredientID], s)
	}
	for _, u := range units {
		ix.UnitIDByName[u.Name] = u.ID
		if u.NoQty {
			ix.NoQtyUnits[u.ID] = true
		}
	}
	return ix, nil
}

// RecomputeRecipes computes and saves recipes.nutrition. Without arguments, all recipes
// (an ingredient change affects ancestors and descendants in the tree, and there are few recipes).
func RecomputeRecipes(tx *gorm.DB, recipeIDs ...uint) error {
	ix, err := LoadNutritionIndex(tx)
	if err != nil {
		return err
	}

	q := tx.Model(&entities.Recipe{}).Select("id", "servings", "portion_mode", "form_shape", "form_d_cm", "form_a_cm", "form_b_cm", "form_pieces").
		Preload("Ingredients", func(db *gorm.DB) *gorm.DB { return db.Order("sort_order") }).
		Preload("Ingredients.Unit")
	if len(recipeIDs) > 0 {
		q = q.Where("id IN ?", recipeIDs)
	}
	var recipes []entities.Recipe
	if err := q.Find(&recipes).Error; err != nil {
		return err
	}

	for _, r := range recipes {
		lines := make([]NutritionLine, 0, len(r.Ingredients))
		for _, it := range r.Ingredients {
			lines = append(lines, nutritionLineOf(it))
		}
		n := ix.Compute(lines, r.NutritionDivisor())
		if err := tx.Model(&entities.Recipe{}).Where("id = ?", r.ID).Update("nutrition", n).Error; err != nil {
			return err
		}
	}
	return nil
}

package services

import (
	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
	"uszatakuchnia/traits"

	"gorm.io/gorm"
)

// LoadTraits loads own traits and stats of the whole ingredient tree (the tables are small).
func LoadTraits(tx *gorm.DB) (*traits.Index, error) {
	var ings []entities.Ingredient
	if err := tx.Select("id", "parent_id", "name", "origin", "animal_rennet", "lactose").
		Preload("Allergens").Preload("Stats").Order("name").Find(&ings).Error; err != nil {
		return nil, err
	}
	return traits.NewIndex(ings), nil
}

// saveTraits replaces all own traits of the ingredient.
func saveTraits(tx *gorm.DB, id uint, own traits.Own) error {
	origin, rennet, lactose := own.Columns()
	if err := tx.Model(&entities.Ingredient{}).Where("id = ?", id).
		Updates(map[string]any{"origin": origin, "animal_rennet": rennet, "lactose": lactose}).Error; err != nil {
		return err
	}
	if err := tx.Where("ingredient_id = ?", id).Delete(&entities.IngredientAllergen{}).Error; err != nil {
		return err
	}
	for _, a := range entities.Allergens {
		state, ok := own.Allergens[a.Code]
		if !ok {
			continue
		}
		if err := tx.Create(&entities.IngredientAllergen{IngredientID: id, Code: a.Code, State: state}).Error; err != nil {
			return err
		}
	}
	return nil
}

// saveStats replaces all own stats of the ingredient.
func saveStats(tx *gorm.DB, id uint, own traits.OwnStats) error {
	if err := tx.Where("ingredient_id = ?", id).Delete(&entities.IngredientStat{}).Error; err != nil {
		return err
	}
	for code, v := range own {
		if err := tx.Create(&entities.IngredientStat{IngredientID: id, Code: code, Value: v}).Error; err != nil {
			return err
		}
	}
	return nil
}

// resolveStats: inherited strengths, with fat from the macros when there are any (own or from sub-ingredients).
func resolveStats(id uint, ix *traits.Index, nix *NutritionIndex) traits.Stats {
	s := ix.Stats(id)
	if fat, ok := nix.ResolveMacros(id)["fat"]; ok {
		s[entities.StatFat] = (fat.Min + fat.Upper()) / 2
	}
	return s
}

// addContained handles the plain "allergens" list: each code becomes "contains" unless the ingredient already
// inherits or has that. It only ever adds, so a client that doesn't know the states can't wipe an allergen.
func addContained(tx *gorm.DB, id uint, codes []string) error {
	if len(codes) == 0 {
		return nil
	}
	ix, err := LoadTraits(tx)
	if err != nil {
		return err
	}
	own, now := ix.Own[id], ix.Resolve(id)
	changed := false
	for _, c := range codes {
		if now.Allergens[c] != entities.AllergenContains {
			own.Allergens[c] = entities.AllergenContains
			changed = true
		}
	}
	if !changed {
		return nil
	}
	return saveTraits(tx, id, own)
}

// KeepInheritedTraits writes what the direct children inherit from id into their own traits. Call it before deleting
// id: otherwise "contains milk" would silently turn into "unknown" below it.
func KeepInheritedTraits(tx *gorm.DB, id uint) error {
	ix, err := LoadTraits(tx)
	if err != nil {
		return err
	}
	for _, child := range ix.Children[id] {
		own, all := ix.Own[child], ix.Resolve(child)
		for code, state := range all.Allergens {
			own.Allergens[code] = state
		}
		if all.Origin.Known {
			own.Origin = &all.Origin
		}
		if all.AnimalRennet != traits.Unknown {
			own.AnimalRennet = all.AnimalRennet
		}
		if all.Lactose != traits.Unknown {
			own.Lactose = all.Lactose
		}
		if err := saveTraits(tx, child, own); err != nil {
			return err
		}
		stats := ix.OwnStats[child]
		for code, v := range ix.Stats(child) {
			stats[code] = &v
		}
		if err := saveStats(tx, child, stats); err != nil {
			return err
		}
	}
	return nil
}

// FillIngredientTraits sets own and resolved traits and stats, and the plain list of contained allergens.
func FillIngredientTraits(d *dtos.IngredientDto, ix *traits.Index, nix *NutritionIndex) {
	d.OwnTraits = ix.Own[d.ID]
	d.Traits = ix.Resolve(d.ID)
	d.Allergens = d.Traits.Contains()
	d.OwnStats = ix.OwnStats[d.ID]
	d.Stats = resolveStats(d.ID, ix, nix)
}

// FillRecipeTraits sets traits and stats on the rows and substitutes and the allergens that follow from them.
func FillRecipeTraits(d *dtos.RecipeDto, ix *traits.Index, nix *NutritionIndex) {
	present := map[string]bool{}
	for i := range d.Ingredients {
		row := &d.Ingredients[i]
		row.Traits = ix.Resolve(row.IngredientID)
		row.Allergens = row.Traits.Contains()
		row.Stats = resolveStats(row.IngredientID, ix, nix)
		for _, c := range row.Allergens {
			present[c] = true
		}
		for j := range row.Substitutes {
			s := &row.Substitutes[j]
			s.Traits = ix.Resolve(s.IngredientID)
			s.Allergens = s.Traits.Contains()
			s.Stats = resolveStats(s.IngredientID, ix, nix)
		}
	}
	d.Allergens = []string{}
	for _, a := range entities.Allergens {
		if present[a.Code] {
			d.Allergens = append(d.Allergens, a.Code)
		}
	}
}

// RecipeItems: main ingredients of every recipe with their traits, for diets on the list and in the filters.
func RecipeItems(tx *gorm.DB) (map[uint][]dtos.RecipeItemDto, error) {
	ix, err := LoadTraits(tx)
	if err != nil {
		return nil, err
	}
	var rows []struct {
		RecipeID     uint
		IngredientID uint
		Optional     bool
	}
	if err := tx.Model(&entities.RecipeIngredient{}).Select("recipe_id", "ingredient_id", "optional").
		Order("recipe_id, sort_order").Scan(&rows).Error; err != nil {
		return nil, err
	}
	resolved := map[uint]traits.Resolved{}
	out := map[uint][]dtos.RecipeItemDto{}
	for _, r := range rows {
		if _, ok := resolved[r.IngredientID]; !ok {
			resolved[r.IngredientID] = ix.Resolve(r.IngredientID)
		}
		out[r.RecipeID] = append(out[r.RecipeID], dtos.RecipeItemDto{
			IngredientID: r.IngredientID, Name: ix.Names[r.IngredientID], Optional: r.Optional,
			Traits: resolved[r.IngredientID],
		})
	}
	return out, nil
}

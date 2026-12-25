package services

import (
	"fmt"
	"strings"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
)

// validateSubstitutes: the substitute exists, differs from the main ingredient, no duplicates in the row;
// an own amount has both a positive quantity and a known unit that takes a quantity.
func validateSubstitutes(tx *gorm.DB, req dtos.UpsertRecipeRequest, units map[uint]entities.Unit, add func(field, msg string)) error {
	ids := []uint{}
	for _, it := range req.Ingredients {
		for _, s := range it.Substitutes {
			ids = append(ids, s.IngredientId)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	known := map[uint]bool{}
	var found []uint
	if err := tx.Model(&entities.Ingredient{}).Where("id IN ?", uniqueUints(ids)).Pluck("id", &found).Error; err != nil {
		return err
	}
	for _, id := range found {
		known[id] = true
	}
	type option struct {
		id  uint
		mix bool
	}
	for i, it := range req.Ingredients {
		seen := map[option]bool{}
		for j, s := range it.Substitutes {
			f := fmt.Sprintf("ingredients[%d].substitutes[%d]", i, j)
			o := option{s.IngredientId, s.Mix}
			switch {
			case !known[s.IngredientId]:
				add(f, "Nie ma takiego składnika")
			case s.IngredientId == it.IngredientId:
				add(f, "Zamiennik musi być innym składnikiem niż główny")
			case seen[o]:
				add(f, "Ten zamiennik już jest przy składniku")
			}
			seen[o] = true
			validateSubstituteAmount(s, units, f, add)
			if r := s.Rating.Value; r != nil && !validRating(*r) {
				add(f+".rating", "Ocena: good, medium, fallback albo null")
			}
		}
	}
	return nil
}

// validateSubstituteAmount: an own amount needs both fields, a positive parsable quantity and a known unit with a quantity.
func validateSubstituteAmount(s dtos.UpsertSubstituteRequest, units map[uint]entities.Unit, f string, add func(field, msg string)) {
	qty := ""
	if s.Quantity != nil {
		qty = strings.TrimSpace(*s.Quantity)
	}
	switch {
	case qty == "" && s.UnitId == nil:
		return
	case qty == "":
		add(f+".quantity", "Podaj ilość zamiennika razem z jednostką albo usuń obie")
		return
	case s.UnitId == nil:
		add(f+".unitId", "Podaj jednostkę zamiennika razem z ilością albo usuń obie")
		return
	}
	if q, ok := ParseQuantity(qty); !ok || q.Empty || q.Min <= 0 {
		add(f+".quantity", "Niepoprawna ilość zamiennika (np. 2, 1,5, 1/4, 2–3)")
	}
	u, found := units[*s.UnitId]
	switch {
	case !found:
		add(f+".unitId", "Nieznana jednostka")
	case u.NoQty:
		add(f+".unitId", fmt.Sprintf("Jednostka „%s” nie przyjmuje ilości", u.Name))
	}
}

// substituteAmount: the request's own amount as stored (both nil when there's none; validated before).
func substituteAmount(s dtos.UpsertSubstituteRequest) (*string, *uint) {
	if s.Quantity == nil || s.UnitId == nil || strings.TrimSpace(*s.Quantity) == "" {
		return nil, nil
	}
	q := strings.TrimSpace(*s.Quantity)
	return &q, s.UnitId
}

func validRating(r string) bool {
	return r == entities.SubstituteGood || r == entities.SubstituteMedium || r == entities.SubstituteFallback
}

// swap identifies one substitution within a recipe; the rating belongs to it, not to the substitute alone.
type swap struct {
	rowKey       string
	main, option uint
	mix          bool
}

// keepRatings fills in the ratings a request leaves out with the ones the recipe already has. Call before the old
// rows are deleted. A row without a key, or with a new one, matches by its ingredient, unless rows with it are rated differently.
func keepRatings(tx *gorm.DB, recipeID uint, items []dtos.UpsertIngredientRequest) error {
	missing := false
	for _, it := range items {
		for _, s := range it.Substitutes {
			missing = missing || !s.Rating.Set
		}
	}
	if !missing {
		return nil
	}
	var rows []struct {
		RowKey string
		Main   uint
		Option uint
		Mix    bool
		Rating *string
	}
	if err := tx.Table("recipe_ingredient_substitutes s").
		Select("ri.key AS row_key, ri.ingredient_id AS main, s.ingredient_id AS option, s.mix, s.rating").
		Joins("JOIN recipe_ingredients ri ON ri.recipe_id = s.recipe_id AND ri.sort_order = s.sort_order").
		Where("s.recipe_id = ?", recipeID).Scan(&rows).Error; err != nil {
		return err
	}
	saved := map[swap]*string{}
	for _, r := range rows {
		saved[swap{r.RowKey, r.Main, r.Option, r.Mix}] = r.Rating
		anyRow := swap{"", r.Main, r.Option, r.Mix}
		if prev, seen := saved[anyRow]; seen && (prev == nil || r.Rating == nil || *prev != *r.Rating) {
			saved[anyRow] = nil
		} else {
			saved[anyRow] = r.Rating
		}
	}
	for i := range items {
		it := &items[i]
		for j := range it.Substitutes {
			if s := &it.Substitutes[j]; !s.Rating.Set {
				rating, known := saved[swap{strings.TrimSpace(it.Key), it.IngredientId, s.IngredientId, s.Mix}]
				if !known {
					rating = saved[swap{"", it.IngredientId, s.IngredientId, s.Mix}]
				}
				s.Rating = dtos.Optional[string]{Set: true, Value: rating}
			}
		}
	}
	return nil
}

// createSubstitutes saves a row's substitutes (the row exists already; the old ones went with the cascade when rows were replaced).
func createSubstitutes(tx *gorm.DB, recipeID uint, sortOrder int, subs []dtos.UpsertSubstituteRequest) error {
	for k, s := range subs {
		qty, unitID := substituteAmount(s)
		row := entities.RecipeIngredientSubstitute{
			RecipeID: recipeID, SortOrder: sortOrder, Position: k + 1, IngredientID: s.IngredientId, Mix: s.Mix,
			Quantity: qty, UnitID: unitID, Rating: s.Rating.Value,
		}
		if err := tx.Omit("Ingredient", "Unit").Create(&row).Error; err != nil {
			return err
		}
	}
	return nil
}

// nutritionLineOf turns a recipe row into a macro calculation line (needs Unit preloaded).
func nutritionLineOf(it entities.RecipeIngredient) NutritionLine {
	raw := ""
	if it.Quantity != nil {
		raw = *it.Quantity
	}
	qty, ok := ParseQuantity(raw)
	if !ok {
		qty = Quantity{Empty: true}
	}
	l := NutritionLine{IngredientID: it.IngredientID, Qty: qty, UnitID: it.UnitID, Optional: it.Optional, EatenPct: eatenOf(it)}
	if it.Unit != nil {
		l.UnitName = it.Unit.Name
		l.NoQty = it.Unit.NoQty
	}
	return l
}

// substituteLineOf: the substitute's macro line — the row's line (eaten share, optional) with the substitute's own
// quantity and unit when it has them (needs Substitutes.Unit preloaded). The ingredient id is set by the caller.
func substituteLineOf(main NutritionLine, s entities.RecipeIngredientSubstitute) NutritionLine {
	alt := main
	if !s.OwnAmount() {
		return alt
	}
	qty, ok := ParseQuantity(*s.Quantity)
	if !ok {
		qty = Quantity{Empty: true}
	}
	alt.Qty, alt.UnitID, alt.UnitName, alt.NoQty = qty, s.UnitID, "", false
	if s.Unit != nil {
		alt.UnitName = s.Unit.Name
		alt.NoQty = s.Unit.NoQty
	}
	return alt
}

// FillLineNutrition sets the macro share of every row and every substitute (mix = half main + half
// substitute), plus grams per unit and "has macro data" for substitutes. items and e.Ingredients in the same order.
func FillLineNutrition(items []dtos.RecipeIngredientDto, e entities.Recipe, ix *NutritionIndex) {
	for i := range items {
		if i >= len(e.Ingredients) {
			return
		}
		row := e.Ingredients[i]
		main := nutritionLineOf(row)
		items[i].Nutrition = ix.LineNutrition([]NutritionLine{main}, e.NutritionDivisor())
		for k := range items[i].Substitutes {
			sub := &items[i].Substitutes[k]
			alt := main
			if k < len(row.Substitutes) {
				alt = substituteLineOf(main, row.Substitutes[k])
			}
			alt.IngredientID = sub.IngredientID
			lines := []NutritionLine{alt}
			if sub.Mix {
				lines = []NutritionLine{main.Half(), alt.Half()}
			}
			sub.Nutrition = ix.LineNutrition(lines, e.NutritionDivisor())
			sub.HasNutrition = len(ix.ResolveMacros(sub.IngredientID)) > 0
			sub.GramsPerUnit = nil
			if alt.NoQty {
				continue
			}
			if g, ok := ix.GramsPerUnit(sub.IngredientID, alt.UnitID, alt.UnitName); ok {
				sub.GramsPerUnit = &dtos.GramsRangeDto{Min: g.Min, Max: g.Upper()}
			}
		}
	}
}

// IngredientUsage: number of recipes using each ingredient (as an ingredient or a substitute).
func IngredientUsage(tx *gorm.DB) (map[uint]int, error) {
	var rows []struct {
		IngredientID uint
		N            int
	}
	if err := tx.Raw(`SELECT ingredient_id, COUNT(DISTINCT recipe_id) AS n FROM (
			SELECT ingredient_id, recipe_id FROM recipe_ingredients
			UNION ALL
			SELECT ingredient_id, recipe_id FROM recipe_ingredient_substitutes
		) u GROUP BY ingredient_id`).Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := map[uint]int{}
	for _, r := range rows {
		out[r.IngredientID] = r.N
	}
	return out, nil
}

// eatenOf: the row's eaten share for NutritionLine (nil for a row not saved yet = 100).
func eatenOf(it entities.RecipeIngredient) *int {
	e := it.Eaten()
	return &e
}

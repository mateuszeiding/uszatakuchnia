package migrations

import (
	_ "embed"
	"encoding/json"
	"log"
	"strings"

	"uszatakuchnia/db/entities"

	"gorm.io/gorm"
)

// Copy of content/ingredients/2026-12-26-statystyki.json, frozen with the migration.
//
//go:embed 0018_ingredient_stats.json
var statsFile []byte

// 0018: strengths for the dish stats (table from AutoMigrate), by ingredient name and parent name. Only fills gaps:
// a stat the ingredient already has stays. Ingredients that aren't in the file stay unknown; their names go to the log.
// Salt also gets grams per spoon and pinch, if it has none: without them its amount can't be weighed.
// Works on an empty database too (nothing to fill).
var ingredientStats = Migration{
	ID: "0018_ingredient_stats",
	Up: func(tx *gorm.DB) error {
		items, err := readStatItems(statsFile)
		if err != nil {
			return err
		}
		var ings []traitIngredient
		if err := tx.Table("ingredients").Select("id, parent_id, name").Order("id").Scan(&ings).Error; err != nil {
			return err
		}
		found, missing := matchStats(ings, items)
		if len(missing) > 0 {
			log.Printf("0018_ingredient_stats: no stats for: %s", strings.Join(missing, ", "))
		}
		for id, it := range found {
			for _, s := range entities.Stats {
				if v, ok := it.Stats[s.Code]; ok {
					if err := tx.Exec(`INSERT INTO ingredient_stats (ingredient_id, code, value) VALUES (?, ?, ?)
						ON CONFLICT DO NOTHING`, id, s.Code, v).Error; err != nil {
						return err
					}
				}
			}
		}
		for _, c := range saltGrams {
			if err := tx.Exec(`INSERT INTO ingredient_unit_conversions (ingredient_id, unit_id, grams_min, grams_max)
				SELECT i.id, u.id, ?, ? FROM ingredients i, units u
				WHERE i.name = 'Sól' AND i.parent_id IS NULL AND u.name = ?
				ON CONFLICT DO NOTHING`, c.min, c.max, c.unit).Error; err != nil {
				return err
			}
		}
		return nil
	},
}

// Fine salt, level measure.
var saltGrams = []struct {
	unit     string
	min, max float64
}{{"łyżeczka", 5, 6}, {"łyżka", 15, 18}, {"szczypta", 0.3, 0.5}}

type statItem struct {
	Name   string              `json:"name"`
	Parent *string             `json:"parent"`
	Stats  map[string]*float64 `json:"stats"` // null = known to be unknown
}

func readStatItems(b []byte) ([]statItem, error) {
	var file struct {
		Items []statItem `json:"items"`
	}
	err := json.Unmarshal(b, &file)
	return file.Items, err
}

// matchStats: ingredient id → its entry in the file, and names of the ingredients without one.
func matchStats(ings []traitIngredient, items []statItem) (map[uint]statItem, []string) {
	byName := map[string]statItem{}
	for _, it := range items {
		byName[traitName(it.Name, it.Parent)] = it
	}
	names := map[uint]string{}
	for _, ing := range ings {
		names[ing.ID] = ing.Name
	}
	found, missing := map[uint]statItem{}, []string{}
	for _, ing := range ings {
		var parent *string
		if ing.ParentID != nil {
			p := names[*ing.ParentID]
			parent = &p
		}
		if it, ok := byName[traitName(ing.Name, parent)]; ok {
			found[ing.ID] = it
		} else {
			missing = append(missing, ing.Name)
		}
	}
	return found, missing
}

package migrations

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"log"
	"slices"
	"strings"

	"uszatakuchnia/db/entities"

	"gorm.io/gorm"
)

// Copy of content/ingredients/2026-12-26-cechy.json, frozen with the migration.
//
//go:embed 0017_ingredient_traits.json
var traitsFile []byte

// 0017: allergens get states and ingredients get origin, animal rennet and lactose, all inherited in the tree
// (columns from AutoMigrate; today's allergen rows become "contains" through the column default). Here:
//   - an ingredient from the file (by name and parent) whose allergens are the same as in the file takes its traits,
//   - any other keeps today's allergens as "contains" and the rest is unknown; its name goes to the log,
//   - allergens copied from the parent become inherited: only what differs from the parent is stored as own,
//   - the four diets worked out from the ingredients get a code.
//
// Works on an empty database too (no ingredients, no diets: the seed sets the codes).
var ingredientTraits = Migration{
	ID: "0017_ingredient_traits",
	Up: func(tx *gorm.DB) error {
		for label, code := range entities.DietCodes {
			if err := tx.Exec(`UPDATE taxonomy_values SET code = ? WHERE label = ?
				AND axis_id IN (SELECT id FROM taxonomy_axes WHERE code = 'diet')`, code, label).Error; err != nil {
				return err
			}
		}

		var file struct {
			Items []traitItem `json:"items"`
		}
		if err := json.Unmarshal(traitsFile, &file); err != nil {
			return err
		}
		var ings []traitIngredient
		if err := tx.Table("ingredients").Select("id, parent_id, name").Order("id").Scan(&ings).Error; err != nil {
			return err
		}
		var rows []struct {
			IngredientID uint
			Code         string
		}
		if err := tx.Table("ingredient_allergens").Select("ingredient_id, code").Scan(&rows).Error; err != nil {
			return err
		}
		today := map[uint][]string{}
		for _, r := range rows {
			today[r.IngredientID] = append(today[r.IngredientID], r.Code)
		}

		own, notes := planTraits(ings, today, file.Items)
		for _, n := range notes {
			log.Printf("0017_ingredient_traits: %s", n)
		}
		if err := tx.Exec(`DELETE FROM ingredient_allergens`).Error; err != nil {
			return err
		}
		for _, ing := range ings {
			t := own[ing.ID]
			if err := tx.Exec(`UPDATE ingredients SET origin = ?, animal_rennet = ?, lactose = ? WHERE id = ?`,
				t.column("origin"), t.column("rennet"), t.column("lactose"), ing.ID).Error; err != nil {
				return err
			}
			for _, a := range entities.Allergens {
				if state, ok := t[a.Code]; ok {
					if err := tx.Exec(`INSERT INTO ingredient_allergens (ingredient_id, code, state) VALUES (?, ?, ?)`,
						ing.ID, a.Code, state).Error; err != nil {
						return err
					}
				}
			}
		}
		return nil
	},
}

type traitIngredient struct {
	ID       uint
	ParentID *uint
	Name     string
}

// traitSet: allergen code or "origin" / "rennet" / "lactose" → value as stored in the database.
type traitSet map[string]string

func (t traitSet) column(key string) *string {
	if v, ok := t[key]; ok {
		return &v
	}
	return nil
}

type traitItem struct {
	Name   string                     `json:"name"`
	Parent *string                    `json:"parent"`
	Own    map[string]json.RawMessage `json:"own"`
}

func traitKeys() []string {
	keys := []string{"origin", "rennet", "lactose"}
	for _, a := range entities.Allergens {
		keys = append(keys, a.Code)
	}
	return keys
}

// own turns the file's entry into stored values. A missing key = from the parent; an allergen block lists what the
// ingredient contains, may contain and what isn't known, and everything else is "no".
func (it traitItem) own() traitSet {
	out := traitSet{}
	if raw, ok := it.Own["allergens"]; ok {
		var a struct{ Contains, May, Unknown []string }
		mustJSON(raw, &a)
		for _, x := range entities.Allergens {
			out[x.Code] = "no"
		}
		for state, codes := range map[string][]string{"contains": a.Contains, "may": a.May, "unknown": a.Unknown} {
			for _, c := range codes {
				out[c] = state
			}
		}
	}
	if raw, ok := it.Own["origin"]; ok {
		var codes *[]string
		mustJSON(raw, &codes)
		switch {
		case codes == nil:
			out["origin"] = "unknown"
		case len(*codes) == 0:
			out["origin"] = "none"
		default:
			out["origin"] = strings.Join(*codes, ",")
		}
	}
	for key, name := range map[string]string{"rennet": "animalRennet", "lactose": "lactose"} {
		if raw, ok := it.Own[name]; ok {
			var v string
			mustJSON(raw, &v)
			out[key] = v
		}
	}
	return out
}

// The file is embedded and covered by a test, so a bad one never gets here.
func mustJSON(raw json.RawMessage, v any) {
	if err := json.Unmarshal(raw, v); err != nil {
		panic(fmt.Errorf("0017_ingredient_traits.json: %w", err))
	}
}

func traitName(name string, parent *string) string {
	if parent == nil {
		return strings.ToLower(name)
	}
	return strings.ToLower(name + " < " + *parent)
}

// planTraits works out the own traits of every ingredient. today = its allergens before the migration.
func planTraits(ings []traitIngredient, today map[uint][]string, file []traitItem) (map[uint]traitSet, []string) {
	keys := traitKeys()

	// the file's tree, resolved: nearest value wins
	byName := map[string]traitItem{}
	for _, it := range file {
		byName[strings.ToLower(it.Name)] = it
	}
	var fromFile func(it traitItem) traitSet
	fromFile = func(it traitItem) traitSet {
		out := traitSet{}
		if it.Parent != nil {
			out = fromFile(byName[strings.ToLower(*it.Parent)])
		}
		for k, v := range it.own() {
			out[k] = v
		}
		return out
	}
	items := map[string]traitItem{}
	for _, it := range file {
		items[traitName(it.Name, it.Parent)] = it
	}

	byID := map[uint]traitIngredient{}
	for _, ing := range ings {
		byID[ing.ID] = ing
	}
	own := map[uint]traitSet{}
	resolved := map[uint]traitSet{}
	notes := []string{}
	var plan func(ing traitIngredient)
	plan = func(ing traitIngredient) {
		if _, done := own[ing.ID]; done {
			return
		}
		own[ing.ID] = traitSet{} // also stops a loop in the tree
		up := traitSet{}
		var parentName *string
		if ing.ParentID != nil {
			if p, ok := byID[*ing.ParentID]; ok {
				plan(p)
				up = resolved[p.ID]
				parentName = &p.Name
			}
		}

		target := traitSet{}
		it, known := items[traitName(ing.Name, parentName)]
		if known {
			target = fromFile(it)
		}
		if note := differs(ing.Name, known, target, today[ing.ID]); note != "" {
			notes = append(notes, note)
			// Today's allergens stay. Of the rest only the parent's warnings pass; its "no" isn't checked for this one.
			target = traitSet{}
			for _, k := range keys {
				if v := up[k]; v == "contains" || v == "may" {
					target[k] = v
				}
			}
			for _, c := range today[ing.ID] {
				target[c] = "contains"
			}
		}

		res := traitSet{}
		for _, k := range keys {
			want, inherited := orUnknown(target[k]), orUnknown(up[k])
			res[k] = want
			if want != inherited {
				own[ing.ID][k] = want
			}
		}
		resolved[ing.ID] = res
	}
	for _, ing := range ings {
		plan(ing)
	}
	return own, notes
}

func orUnknown(v string) string {
	if v == "" {
		return "unknown"
	}
	return v
}

// differs says why the ingredient can't take the file's traits; "" = it can.
func differs(name string, known bool, target traitSet, today []string) string {
	if !known {
		return fmt.Sprintf("„%s” is not in the file (name and parent), kept allergens: [%s]", name, strings.Join(today, ", "))
	}
	inFile := []string{}
	for _, a := range entities.Allergens {
		if target[a.Code] == "contains" {
			inFile = append(inFile, a.Code)
		}
	}
	same := len(inFile) == len(today)
	for _, c := range today {
		same = same && slices.Contains(inFile, c)
	}
	if same {
		return ""
	}
	return fmt.Sprintf("„%s” has other allergens than the file, kept: [%s], file: [%s]",
		name, strings.Join(today, ", "), strings.Join(inFile, ", "))
}

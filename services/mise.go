package services

import (
	"fmt"
	"slices"
	"strings"
	"unicode/utf8"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
)

// MaxMiseTextLen is the longest preparation, in characters of the raw text (matches the varchar size).
const MaxMiseTextLen = 500

// MaxMiseHowLen is the longest "how" (matches the varchar size).
const MaxMiseHowLen = 40

// effectiveMise: the preparations the recipe will have after this save — the request's, or the stored ones when
// the field is missing. Those are checked too: a save that drops a step or an ingredient could leave them dangling.
func effectiveMise(tx *gorm.DB, req dtos.UpsertRecipeRequest, selfID uint) ([]dtos.UpsertMiseRequest, error) {
	if req.Mise != nil {
		return *req.Mise, nil
	}
	if selfID == 0 {
		return nil, nil
	}
	var rows []entities.RecipeMiseItem
	if err := tx.Where("recipe_id = ?", selfID).Order("sort_order").Find(&rows).Error; err != nil {
		return nil, err
	}
	return storedMise(rows), nil
}

func storedMise(rows []entities.RecipeMiseItem) []dtos.UpsertMiseRequest {
	out := make([]dtos.UpsertMiseRequest, 0, len(rows))
	for _, m := range rows {
		out = append(out, dtos.UpsertMiseRequest{
			Key: m.Key, Text: m.Text, BeforeStep: m.BeforeStep,
			How:  dtos.Optional[string]{Set: true, Value: m.How},
			When: dtos.Optional[string]{Set: true, Value: m.When},
		})
	}
	return out
}

// validateMise: bad data is always an error; a step or an ingredient that isn't in the recipe only blocks
// publishing, so a draft can still be saved and fixed (as in validateStepRefs).
func validateMise(items []dtos.UpsertMiseRequest, req dtos.UpsertRecipeRequest, publish bool, add func(field, msg string)) {
	keys := requestRowKeys(req)
	seen := map[string]bool{}
	for i, m := range items {
		f := fmt.Sprintf("mise[%d]", i)
		where := fmt.Sprintf("Mise en place, przygotowanie %d", i+1)

		if k := strings.TrimSpace(m.Key); k != "" {
			if !rowKeyRe.MatchString(k) {
				add(f+".key", where+": klucz to małe litery, cyfry i „-”, najwyżej 32 znaki")
			} else if seen[k] {
				add(f+".key", fmt.Sprintf("%s: klucz „%s” powtarza się w przepisie", where, k))
			}
			seen[k] = true
		}

		if n := m.BeforeStep; n != nil {
			if *n < 0 {
				add(f+".beforeStep", where+": numer kroku nie może być ujemny")
			} else if publish && (*n == 0 || *n > len(req.Steps)) {
				add(f+".beforeStep", where+": nie ma kroku, przed którym to jest — wybierz inny moment")
			}
		}

		if how := cleanHow(m.How.Value); how != nil {
			if utf8.RuneCountInString(*how) > MaxMiseHowLen {
				add(f+".how", fmt.Sprintf("%s: „jak” może mieć najwyżej %d znaków", where, MaxMiseHowLen))
			} else if strings.Contains(*how, "{{") || strings.Contains(*how, "}}") {
				add(f+".how", where+": „jak” to sam tekst, bez „{{…}}”")
			}
		}
		if w := m.When.Value; w != nil && *w != entities.MiseStart && *w != entities.MiseLater && *w != entities.MiseFresh {
			add(f+".when", where+": „kiedy” to start, later, fresh albo null")
		}

		text := strings.TrimSpace(m.Text)
		if text == "" {
			add(f+".text", where+": napisz, co przygotować")
			continue
		}
		if utf8.RuneCountInString(text) > MaxMiseTextLen {
			add(f+".text", fmt.Sprintf("%s: najwyżej %d znaków", where, MaxMiseTextLen))
		}
		if strayBraces(text) {
			add(f+".text", where+": nieprawidłowy znacznik „{{…}}” (odwołania nie mogą się zagnieżdżać)")
		}
		for _, r := range ParseStepRefs(text) {
			if r.Kind != "ing" {
				// the whole row is a button on the page, so a glossary term (a button too) can't sit inside it
				add(f+".text", fmt.Sprintf("%s: można wstawiać tylko ilości składników, nie „{{%s:…}}”", where, r.Kind))
				continue
			}
			checkIngRef(r, where, f+".text", publish, keys, add)
		}
	}
}

// cleanHow: trimmed; blank = nil.
func cleanHow(how *string) *string {
	if how == nil {
		return nil
	}
	v := strings.TrimSpace(*how)
	if v == "" {
		return nil
	}
	return &v
}

// keepMise fills in the How and When a request leaves out with those of the stored item with the same key.
func keepMise(in []dtos.UpsertMiseRequest, stored []entities.RecipeMiseItem) []dtos.UpsertMiseRequest {
	byKey := map[string]entities.RecipeMiseItem{}
	for _, m := range stored {
		byKey[m.Key] = m
	}
	out := slices.Clone(in)
	for i := range out {
		m := &out[i]
		old := byKey[strings.TrimSpace(m.Key)]
		if !m.How.Set {
			m.How = dtos.Optional[string]{Set: true, Value: old.How}
		}
		if !m.When.Set {
			m.When = dtos.Optional[string]{Set: true, Value: old.When}
		}
	}
	return out
}

// miseRows: the rows to store, in the request's order. Run after validateMise.
func miseRows(in []dtos.UpsertMiseRequest) []entities.RecipeMiseItem {
	given := make([]string, len(in))
	for i, m := range in {
		given[i] = m.Key
	}
	keys := fillRowKeys(given)
	out := make([]entities.RecipeMiseItem, 0, len(in))
	for i, m := range in {
		out = append(out, entities.RecipeMiseItem{
			SortOrder: i + 1, Key: keys[i], Text: strings.TrimSpace(m.Text),
			How: cleanHow(m.How.Value), BeforeStep: m.BeforeStep, When: m.When.Value,
		})
	}
	return out
}

// replaceRecipeMise replaces the recipe's preparations (nil in the request = unchanged).
func replaceRecipeMise(tx *gorm.DB, recipeID uint, req dtos.UpsertRecipeRequest) error {
	if req.Mise == nil {
		return nil
	}
	var stored []entities.RecipeMiseItem
	if err := tx.Where("recipe_id = ?", recipeID).Find(&stored).Error; err != nil {
		return err
	}
	if err := tx.Where("recipe_id = ?", recipeID).Delete(&entities.RecipeMiseItem{}).Error; err != nil {
		return err
	}
	rows := miseRows(keepMise(*req.Mise, stored))
	if len(rows) == 0 {
		return nil
	}
	for i := range rows {
		rows[i].RecipeID = recipeID
	}
	return tx.Create(&rows).Error
}

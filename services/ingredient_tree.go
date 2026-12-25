package services

import (
	"fmt"
	"net/http"
	"strings"
	"unicode/utf8"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
)

// MaxIngredientDepth: general ingredient → kind → variety (the middle one can be skipped).
const MaxIngredientDepth = 3

// ancestors: id first, then its parents up to the root.
func (ix *NutritionIndex) ancestors(id uint) []uint {
	out := []uint{}
	seen := map[uint]bool{}
	for cur := &id; cur != nil && !seen[*cur]; cur = ix.Parent[*cur] {
		seen[*cur] = true
		out = append(out, *cur)
	}
	return out
}

func (ix *NutritionIndex) root(id uint) uint {
	a := ix.ancestors(id)
	return a[len(a)-1]
}

// subtree: id and everything below it.
func (ix *NutritionIndex) subtree(id uint) []uint {
	out := []uint{id}
	seen := map[uint]bool{id: true}
	for i := 0; i < len(out); i++ {
		for _, c := range ix.Children[out[i]] {
			if !seen[c] {
				seen[c] = true
				out = append(out, c)
			}
		}
	}
	return out
}

// height: levels in the subtree of id, itself included.
func (ix *NutritionIndex) height(id uint) int {
	base, max := len(ix.ancestors(id)), 0
	for _, x := range ix.subtree(id) {
		if d := len(ix.ancestors(x)) - base + 1; d > max {
			max = d
		}
	}
	return max
}

// parentError says why selfID (0 = new) can't go under parentID with everything below it; "" = it can.
// An unchanged parent is never too deep: data from before the limit stays editable.
func (ix *NutritionIndex) parentError(selfID, parentID uint) string {
	if _, ok := ix.Names[parentID]; !ok {
		return "Nieznany składnik nadrzędny"
	}
	height := 1
	if selfID != 0 {
		if ix.isSelfOrDescendant(parentID, selfID) {
			return "Składnik nie może być własnym podskładnikiem"
		}
		if cur := ix.Parent[selfID]; cur != nil && *cur == parentID {
			return ""
		}
		height = ix.height(selfID)
	}
	up := ix.ancestors(parentID)
	if len(up)+height <= MaxIngredientDepth {
		return ""
	}
	options := []string{}
	for i, id := range up {
		if len(up)-i+height <= MaxIngredientDepth {
			options = append(options, "„"+ix.Names[id]+"”")
		}
	}
	if len(options) == 0 {
		return "Najwyżej trzy poziomy, a ten składnik ma już pod sobą rodzaje i odmiany."
	}
	return "Najwyżej trzy poziomy. Wybierz " + strings.Join(options, " albo ") + "."
}

// cleanSummary: one line, nil when blank.
func cleanSummary(s *string) *string {
	if s == nil {
		return nil
	}
	v := oneLine(*s)
	if v == "" {
		return nil
	}
	return &v
}

func validateSummary(s, field string, add func(field, msg string)) {
	if utf8.RuneCountInString(oneLine(s)) > MaxIngredientSummaryLen {
		add(field, fmt.Sprintf("Opis może mieć najwyżej %d znaków", MaxIngredientSummaryLen))
	}
}

// AddVarieties creates sub-ingredients under parentID and moves loose ingredients there: all of them or none.
// New ones take the parent's type and allergens (a missing allergen would go unnoticed in recipes); everything else is
// filled in later.
func AddVarieties(conn *gorm.DB, parentID uint, req dtos.AddVarietiesRequest) UpsertResult {
	var parent entities.Ingredient
	if res := conn.Preload("Allergens").Limit(1).Find(&parent, parentID); res.Error != nil {
		return UpsertResult{http.StatusInternalServerError, map[string]any{"error": res.Error.Error()}}
	} else if res.RowsAffected == 0 {
		return UpsertResult{http.StatusNotFound, map[string]any{"error": "ingredient not found"}}
	}
	ix, err := LoadNutritionIndex(conn)
	if err != nil {
		return UpsertResult{http.StatusInternalServerError, map[string]any{"error": err.Error()}}
	}
	if errs := validateVarieties(ix, parentID, req); len(errs) > 0 {
		return UpsertResult{http.StatusUnprocessableEntity, map[string]any{"error": "validation failed", "fields": errs}}
	}

	created := []uint{}
	err = conn.Transaction(func(tx *gorm.DB) error {
		for _, it := range req.Items {
			row := entities.Ingredient{
				Name: oneLine(it.Name), ParentID: &parentID, TypeID: parent.TypeID, Summary: cleanSummary(it.Summary),
			}
			if err := tx.Omit("Type", "Parent", "Image", "Allergens", "Conversions", "PieceSizes").Create(&row).Error; err != nil {
				return err
			}
			for _, a := range parent.Allergens {
				if err := tx.Create(&entities.IngredientAllergen{IngredientID: row.ID, Code: a.Code}).Error; err != nil {
					return err
				}
			}
			created = append(created, row.ID)
		}
		for _, m := range req.Move {
			set := map[string]any{"parent_id": parentID}
			if s := cleanSummary(m.Summary); s != nil {
				set["summary"] = gorm.Expr("COALESCE(summary, ?)", *s)
			}
			if err := tx.Model(&entities.Ingredient{}).Where("id = ?", m.ID).Updates(set).Error; err != nil {
				return err
			}
		}
		// The parent may inherit macros from what was moved under it.
		return RecomputeRecipes(tx)
	})
	if err != nil {
		return UpsertResult{http.StatusInternalServerError, map[string]any{"error": err.Error()}}
	}
	return UpsertResult{http.StatusCreated, map[string]any{"created": created, "moved": len(req.Move)}}
}

func validateVarieties(ix *NutritionIndex, parentID uint, req dtos.AddVarietiesRequest) []dtos.FieldError {
	errs := []dtos.FieldError{}
	add := func(field, msg string) { errs = append(errs, dtos.FieldError{Field: field, Message: msg}) }
	if len(req.Items)+len(req.Move) == 0 {
		add("items", "Podaj co najmniej jedną odmianę")
	}
	if len(req.Items) > 0 {
		if msg := ix.parentError(0, parentID); msg != "" {
			add("parentId", msg)
		}
	}
	taken := map[string]bool{}
	for _, name := range ix.Names {
		taken[strings.ToLower(oneLine(name))] = true
	}
	for i, it := range req.Items {
		f := fmt.Sprintf("items[%d]", i)
		name := strings.ToLower(oneLine(it.Name))
		switch {
		case name == "":
			add(f+".name", "Podaj nazwę")
		case taken[name]:
			add(f+".name", fmt.Sprintf("„%s” już jest", oneLine(it.Name)))
		}
		taken[name] = true
		if it.Summary != nil {
			validateSummary(*it.Summary, f+".summary", add)
		}
	}
	seen := map[uint]bool{}
	for i, m := range req.Move {
		f := fmt.Sprintf("move[%d]", i)
		switch up, known := ix.Parent[m.ID]; {
		case !known:
			add(f+".id", "Nie ma takiego składnika")
		case seen[m.ID]:
			add(f+".id", "Ten składnik jest na liście dwa razy")
		case up != nil:
			add(f+".id", fmt.Sprintf("„%s” jest już pod: %s", ix.Names[m.ID], ix.Names[*up]))
		default:
			if msg := ix.parentError(m.ID, parentID); msg != "" {
				add(f+".id", msg)
			}
		}
		seen[m.ID] = true
		if m.Summary != nil {
			validateSummary(*m.Summary, f+".summary", add)
		}
	}
	return errs
}

// FillIngredientCards sets the published card on each ingredient. The list is public, so drafts stay out for everyone.
func FillIngredientCards(tx *gorm.DB, items []dtos.IngredientDto) error {
	ids := make([]uint, 0, len(items))
	for _, it := range items {
		ids = append(ids, it.ID)
	}
	refs, err := publishedCardRefs(tx, ids)
	if err != nil {
		return err
	}
	for i := range items {
		items[i].Card = refs[items[i].ID]
	}
	return nil
}

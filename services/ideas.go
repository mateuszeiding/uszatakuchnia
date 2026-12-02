package services

import (
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Notes are free text typed on the go; the cap only stops a runaway paste.
const MaxIdeaNotesLen = 20000

var (
	ErrIdeaNotFound = errors.New("idea not found")
	ErrIdeaInvalid  = errors.New("validation failed")
	ErrIdeaLinked   = errors.New("idea already has a recipe")
)

func IdeaToDto(i entities.Idea) dtos.IdeaDto {
	d := dtos.IdeaDto{
		ID: i.ID, Title: i.Title, Notes: i.Notes, Status: i.Status, DoneAt: i.DoneAt,
		CreatedAt: i.CreatedAt, UpdatedAt: i.UpdatedAt,
	}
	if i.Recipe != nil {
		d.Recipe = &dtos.IdeaRecipeDto{ID: i.Recipe.ID, Name: i.Recipe.Name, Status: i.Recipe.Status}
	}
	return d
}

// The list shows "→ {recipe}" and the detail its status: name and status are enough.
func withIdeaRecipe(tx *gorm.DB) *gorm.DB {
	return tx.Preload("Recipe", func(db *gorm.DB) *gorm.DB { return db.Select("id", "name", "status") })
}

// ListIdeas: newest first; the page splits them into to-do and done.
func ListIdeas(tx *gorm.DB) ([]entities.Idea, error) {
	var out []entities.Idea
	err := withIdeaRecipe(tx).Order("created_at DESC, id DESC").Find(&out).Error
	return out, err
}

func GetIdea(tx *gorm.DB, id uint) (entities.Idea, error) {
	var i entities.Idea
	if err := withIdeaRecipe(tx).First(&i, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return i, ErrIdeaNotFound
		}
		return i, err
	}
	return i, nil
}

// IdeaTitle: one line, 1–120 characters.
func IdeaTitle(s string) (string, *dtos.FieldError) {
	t := oneLine(s)
	switch {
	case t == "":
		return t, &dtos.FieldError{Field: "title", Message: "Wpisz, co to za pomysł"}
	case utf8.RuneCountInString(t) > entities.MaxIdeaTitleLen:
		return t, &dtos.FieldError{Field: "title", Message: fmt.Sprintf("Tytuł może mieć najwyżej %d znaków", entities.MaxIdeaTitleLen)}
	}
	return t, nil
}

func CreateIdea(tx *gorm.DB, req dtos.CreateIdeaRequest) (entities.Idea, []dtos.FieldError, error) {
	title, fe := IdeaTitle(req.Title)
	if fe != nil {
		return entities.Idea{}, []dtos.FieldError{*fe}, ErrIdeaInvalid
	}
	i := entities.Idea{Title: title, Status: entities.IdeaTodo}
	return i, nil, tx.Create(&i).Error
}

// ApplyIdeaPatch changes the idea in memory (no recipe lookup): status sets / clears done_at, recipeId null unlinks.
func ApplyIdeaPatch(i *entities.Idea, req dtos.PatchIdeaRequest, now time.Time) []dtos.FieldError {
	errs := []dtos.FieldError{}
	if req.Title != nil {
		t, fe := IdeaTitle(*req.Title)
		if fe != nil {
			errs = append(errs, *fe)
		}
		i.Title = t
	}
	if req.Notes != nil {
		if utf8.RuneCountInString(*req.Notes) > MaxIdeaNotesLen {
			errs = append(errs, dtos.FieldError{Field: "notes", Message: fmt.Sprintf("Notatki mogą mieć najwyżej %d znaków", MaxIdeaNotesLen)})
		}
		i.Notes = strings.TrimRight(*req.Notes, " \t\r\n")
	}
	if req.Status != nil {
		switch *req.Status {
		case entities.IdeaTodo:
			i.DoneAt = nil
		case entities.IdeaDone:
			if i.Status != entities.IdeaDone || i.DoneAt == nil {
				i.DoneAt = &now
			}
		default:
			errs = append(errs, dtos.FieldError{Field: "status", Message: "Nieznany status"})
		}
		i.Status = *req.Status
	}
	if req.RecipeID.Set {
		i.RecipeID, i.Recipe = req.RecipeID.Value, nil
	}
	return errs
}

// PatchColumns: the columns a request changes. Only these are written, so a notes autosave and a status
// click that overlap don't put back each other's old values.
func PatchColumns(req dtos.PatchIdeaRequest) []string {
	cols := []string{}
	if req.Title != nil {
		cols = append(cols, "title")
	}
	if req.Notes != nil {
		cols = append(cols, "notes")
	}
	if req.Status != nil {
		cols = append(cols, "status", "done_at")
	}
	if req.RecipeID.Set {
		cols = append(cols, "recipe_id")
	}
	return append(cols, "updated_at")
}

// lockIdea takes the idea's row lock for the rest of the transaction; a missing idea is left to GetIdea.
func lockIdea(tx *gorm.DB, id uint) error {
	return tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id").Find(&entities.Idea{}, id).Error
}

// PatchIdea applies the fields present in the request and saves only those, under the row lock
// (status → done_at depends on the stored status). Returns the idea as stored.
func PatchIdea(db *gorm.DB, id uint, req dtos.PatchIdeaRequest, now time.Time) (entities.Idea, []dtos.FieldError, error) {
	var out entities.Idea
	var fields []dtos.FieldError
	err := db.Transaction(func(tx *gorm.DB) error {
		if err := lockIdea(tx, id); err != nil {
			return err
		}
		i, err := GetIdea(tx, id)
		if err != nil {
			return err
		}
		errs := ApplyIdeaPatch(&i, req, now)
		if i.RecipeID != nil && req.RecipeID.Set {
			var r entities.Recipe
			if err := tx.Select("id").First(&r, *i.RecipeID).Error; err != nil {
				if !errors.Is(err, gorm.ErrRecordNotFound) {
					return err
				}
				errs = append(errs, dtos.FieldError{Field: "recipeId", Message: "Nie ma takiego przepisu"})
			}
		}
		if len(errs) > 0 {
			fields = errs
			return ErrIdeaInvalid
		}
		if err := tx.Model(&i).Select(PatchColumns(req)).Updates(&i).Error; err != nil {
			return err
		}
		out, err = GetIdea(tx, id)
		return err
	})
	return out, fields, err
}

// IdeaDraft creates a recipe draft named after the idea and links it, in one transaction. The row lock makes a
// second, overlapping request wait and then see the link (409) instead of creating another draft.
func IdeaDraft(tx *gorm.DB, id uint) (entities.Idea, error) {
	var out entities.Idea
	err := tx.Transaction(func(tx *gorm.DB) error {
		if err := lockIdea(tx, id); err != nil {
			return err
		}
		i, err := GetIdea(tx, id)
		if err != nil {
			return err
		}
		if i.RecipeID != nil {
			return ErrIdeaLinked
		}
		r := entities.Recipe{Name: i.Title, Status: entities.StatusDraft, PortionMode: entities.PortionServings}
		if err := tx.Create(&r).Error; err != nil {
			return err
		}
		if err := tx.Model(&i).Update("recipe_id", r.ID).Error; err != nil {
			return err
		}
		i.RecipeID, i.Recipe = &r.ID, &r
		out = i
		return nil
	})
	return out, err
}

func DeleteIdea(tx *gorm.DB, id uint) error {
	res := tx.Delete(&entities.Idea{}, id)
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrIdeaNotFound
	}
	return nil
}

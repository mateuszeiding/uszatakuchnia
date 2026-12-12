package services

import (
	"fmt"
	"net/url"
	"strings"
	"unicode/utf8"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
)

// Limits of a recipe source (characters), matching the varchar sizes in entities.RecipeSource.
const (
	MaxSourceNameLen = 200
	MaxSourceURLLen  = 2048
	MaxSourceNoteLen = 80
)

// cleanSource trims the fields; empty url / note become nil. blank = the whole row is empty (skipped);
// the relation alone doesn't make a row (a new form row always has one).
func cleanSource(s dtos.UpsertSourceRequest) (name string, link, note *string, blank bool) {
	name = strings.TrimSpace(s.Name)
	link = trimmedOrNil(s.URL)
	note = trimmedOrNil(s.Note)
	return name, link, note, name == "" && link == nil && note == nil
}

// sourceRelation: the stored relation of a request row; empty = based_on. ok = false for an unknown value.
func sourceRelation(raw string) (rel string, ok bool) {
	switch v := strings.TrimSpace(raw); v {
	case "", entities.SourceBasedOn:
		return entities.SourceBasedOn, true
	case entities.SourceInspiration:
		return v, true
	default:
		return "", false
	}
}

func trimmedOrNil(p *string) *string {
	if p == nil {
		return nil
	}
	v := strings.TrimSpace(*p)
	if v == "" {
		return nil
	}
	return &v
}

// ValidSourceURL: an absolute http:// or https:// address with a host and no spaces.
func ValidSourceURL(raw string) bool {
	if strings.ContainsAny(raw, " \t\r\n") {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return false
	}
	scheme := strings.ToLower(u.Scheme)
	return scheme == "http" || scheme == "https"
}

// validateSources checks the source rows (drafts too: these are data errors, not completeness).
// Field indexes are the request's, blank rows included, so the form can put the message under its row.
func validateSources(req dtos.UpsertRecipeRequest, add func(field, msg string)) {
	if req.Sources == nil {
		return
	}
	for i, s := range *req.Sources {
		name, link, note, blank := cleanSource(s)
		if blank {
			continue
		}
		f := fmt.Sprintf("sources[%d]", i)
		if name == "" {
			add(f+".name", "Podaj nazwę — link sam nie wystarczy.")
		} else if utf8.RuneCountInString(name) > MaxSourceNameLen {
			add(f+".name", fmt.Sprintf("Nazwa może mieć najwyżej %d znaków", MaxSourceNameLen))
		}
		if link != nil {
			if !ValidSourceURL(*link) {
				add(f+".url", "Link musi zaczynać się od https:// albo http://")
			} else if utf8.RuneCountInString(*link) > MaxSourceURLLen {
				add(f+".url", fmt.Sprintf("Link może mieć najwyżej %d znaków", MaxSourceURLLen))
			}
		}
		if note != nil && utf8.RuneCountInString(*note) > MaxSourceNoteLen {
			add(f+".note", fmt.Sprintf("„Co stąd jest” może mieć najwyżej %d znaków", MaxSourceNoteLen))
		}
		if _, ok := sourceRelation(s.Relation); !ok {
			add(f+".relation", "Rodzaj źródła: „na podstawie” albo „inspiracja”")
		}
	}
}

// CleanSources drops blank rows and trims the rest, keeping the order. Run after validateSources.
func CleanSources(in []dtos.UpsertSourceRequest) []entities.RecipeSource {
	out := []entities.RecipeSource{}
	for _, s := range in {
		name, link, note, blank := cleanSource(s)
		if blank {
			continue
		}
		rel, _ := sourceRelation(s.Relation)
		out = append(out, entities.RecipeSource{SortOrder: len(out) + 1, Name: name, URL: link, Note: note, Relation: rel})
	}
	return out
}

// replaceRecipeSources replaces the recipe's sources (nil in the request = unchanged).
func replaceRecipeSources(tx *gorm.DB, recipeID uint, req dtos.UpsertRecipeRequest) error {
	if req.Sources == nil {
		return nil
	}
	if err := tx.Where("recipe_id = ?", recipeID).Delete(&entities.RecipeSource{}).Error; err != nil {
		return err
	}
	rows := CleanSources(*req.Sources)
	for i := range rows {
		rows[i].RecipeID = recipeID
	}
	if len(rows) == 0 {
		return nil
	}
	return tx.Create(&rows).Error
}

package services

import (
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"github.com/jackc/pgx/v5/pgconn"
	"golang.org/x/text/unicode/norm"
	"gorm.io/gorm"
)

// Limits match the database columns (characters).
const (
	MaxKnowledgeNameLen      = 120
	MaxKnowledgeSlugLen      = 140
	MaxKnowledgeAliasLen     = 80
	MaxKnowledgeSummaryLen   = 160
	MaxKnowledgeImageAltLen  = 255
	MaxKnowledgeFactNameLen  = 60
	MaxKnowledgeFactValueLen = 120
	MaxKnowledgeFactNoteLen  = 120
	MaxKnowledgeGroupLen     = 60 // topic names too
	maxSimilarCards          = 6
)

var (
	ErrKnowledgeNotFound = errors.New("not found")
	ErrKnowledgeInvalid  = errors.New("validation failed")
	ErrKnowledgeTaken    = errors.New("already taken")
	ErrKnowledgeInUse    = errors.New("cards use it")
	ErrKnowledgeMoveTo   = errors.New("moveTo must be another group of the same topic")
)

// reservedSlugs share a place in the path with GET /api/knowledge/{slug}.
var reservedSlugs = map[string]bool{"cards": true, "topics": true, "groups": true, "varieties": true}

var (
	slugPattern  = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	notSlugChars = regexp.MustCompile(`[^a-z0-9]+`)
	photoURL     = regexp.MustCompile(`^/api/photos/([1-9][0-9]{0,9})$`)
)

// Slugify: "Mąka pszenna typ 00" → "maka-pszenna-typ-00". web/src/shared/utils/knowledge.ts mirrors it for the preview.
func Slugify(s string) string {
	var b strings.Builder
	for _, r := range norm.NFD.String(strings.ToLower(s)) {
		switch {
		case unicode.Is(unicode.Mn, r):
		case r == 'ł':
			b.WriteRune('l')
		default:
			b.WriteRune(r)
		}
	}
	return strings.Trim(notSlugChars.ReplaceAllString(b.String(), "-"), "-")
}

// cleanParagraphs trims line ends and leaves one blank line between paragraphs.
func cleanParagraphs(s string) string {
	lines := strings.Split(strings.ReplaceAll(s, "\r\n", "\n"), "\n")
	for i, l := range lines {
		lines[i] = strings.TrimRight(l, " \t")
	}
	return manyBlankLines.ReplaceAllString(strings.TrimSpace(strings.Join(lines, "\n")), "\n\n")
}

// ─── Reading ─────────────────

func byName(tx *gorm.DB) *gorm.DB { return tx.Order("lower(name), id") }

func bySort(tx *gorm.DB) *gorm.DB { return tx.Order("sort") }

// ListKnowledgeCards: published cards; with admin the drafts too, plus what links to each card.
func ListKnowledgeCards(tx *gorm.DB, admin bool) ([]dtos.KnowledgeListItemDto, error) {
	q := byName(tx.Omit("body").Preload("Topic").Preload("Group").Preload("Aliases", bySort))
	if admin {
		q = q.Preload("Ingredient")
	} else {
		q = q.Where("status = ?", entities.KnowledgePublished)
	}
	var cards []entities.KnowledgeCard
	if err := q.Find(&cards).Error; err != nil {
		return nil, err
	}
	out := make([]dtos.KnowledgeListItemDto, 0, len(cards))
	for _, c := range cards {
		out = append(out, knowledgeListItem(c))
	}
	if !admin || len(cards) == 0 {
		return out, nil
	}
	usage, err := IngredientUsage(tx)
	if err != nil {
		return nil, err
	}
	terms, err := cardTerms(tx, 0)
	if err != nil {
		return nil, err
	}
	for i, c := range cards {
		out[i].Links = knowledgeLinks(c, usage, terms[c.ID])
	}
	return out, nil
}

// KnowledgeOrigin is the recipe and its ingredient the reader opened the card from; zero = not from a recipe.
type KnowledgeOrigin struct{ RecipeID, IngredientID uint }

// GetKnowledgeCard finds a card by id (≠ 0) or slug. A reader (not the owner) gets a draft as not found.
func GetKnowledgeCard(tx *gorm.DB, id uint, slug string, owner bool, from KnowledgeOrigin) (dtos.KnowledgeCardDto, error) {
	q := tx.Preload("Topic").Preload("Group").Preload("Aliases", bySort).Preload("Facts", bySort).Preload("Ingredient")
	if id != 0 {
		q = q.Where("id = ?", id)
	} else {
		q = q.Where("slug = ?", slug)
	}
	if !owner {
		q = q.Where("status = ?", entities.KnowledgePublished)
	}
	var c entities.KnowledgeCard
	if res := q.Limit(1).Find(&c); res.Error != nil {
		return dtos.KnowledgeCardDto{}, res.Error
	} else if res.RowsAffected == 0 {
		return dtos.KnowledgeCardDto{}, ErrKnowledgeNotFound
	}

	d := dtos.KnowledgeCardDto{
		KnowledgeListItemDto: knowledgeListItem(c),
		Body:                 c.Body,
		Facts:                factDtos(c.Facts),
		Similar:              []dtos.KnowledgeListItemDto{},
		Recipes:              []dtos.KnowledgeRecipeDto{},
	}
	family := []uint{c.ID} // cards left out of "similar"
	if c.IngredientID != nil {
		tree, err := loadIngredientTree(tx)
		if err != nil {
			return d, err
		}
		family = append(family, tree.familyCards(*c.IngredientID)...)
		d.Tree = tree.dto(*c.IngredientID)
		if d.Recipes, err = tree.recipesBelow(tx, *c.IngredientID); err != nil {
			return d, err
		}
		if d.From, err = tree.fromRecipe(tx, *c.IngredientID, from.RecipeID, from.IngredientID); err != nil {
			return d, err
		}
	}
	if c.GroupID != nil {
		var similar []entities.KnowledgeCard
		if err := byName(tx.Omit("body").Preload("Topic").Preload("Group").Preload("Aliases", bySort)).
			Where("group_id = ? AND id NOT IN ? AND status = ?", *c.GroupID, family, entities.KnowledgePublished).
			Limit(maxSimilarCards).Find(&similar).Error; err != nil {
			return d, err
		}
		for _, s := range similar {
			d.Similar = append(d.Similar, knowledgeListItem(s))
		}
	}
	if owner {
		usage, err := IngredientUsage(tx)
		if err != nil {
			return d, err
		}
		terms, err := cardTerms(tx, c.ID)
		if err != nil {
			return d, err
		}
		d.Links = knowledgeLinks(c, usage, terms[c.ID])
	}
	return d, nil
}

func knowledgeListItem(c entities.KnowledgeCard) dtos.KnowledgeListItemDto {
	d := dtos.KnowledgeListItemDto{
		ID: c.ID, Slug: c.Slug, Name: c.Name, Summary: c.Summary, Status: c.Status,
		Aliases: make([]string, 0, len(c.Aliases)),
		Topic:   dtos.KnowledgeTopicRefDto{ID: c.Topic.ID, Name: c.Topic.Name, Slug: c.Topic.Slug, Sort: c.Topic.Sort},
	}
	for _, a := range c.Aliases {
		d.Aliases = append(d.Aliases, a.Alias)
	}
	if c.Group != nil {
		d.Group = &dtos.KnowledgeGroupRefDto{ID: c.Group.ID, Name: c.Group.Name, Sort: c.Group.Sort}
	}
	if c.ImageURL != nil && c.ImageAlt != nil {
		d.Image = &dtos.KnowledgeImageDto{URL: *c.ImageURL, Alt: *c.ImageAlt}
	}
	return d
}

func knowledgeLinks(c entities.KnowledgeCard, usage map[uint]int, terms []dtos.KnowledgeTermDto) *dtos.KnowledgeLinksDto {
	l := &dtos.KnowledgeLinksDto{Terms: terms, UpdatedAt: c.UpdatedAt}
	if l.Terms == nil {
		l.Terms = []dtos.KnowledgeTermDto{}
	}
	if c.Ingredient != nil {
		l.Ingredient = &dtos.KnowledgeIngredientDto{ID: c.Ingredient.ID, Name: c.Ingredient.Name, UsedIn: usage[c.Ingredient.ID]}
	}
	return l
}

// cardTerms: card id → glossary terms that lead to it, A–Z (id 0 = every card).
func cardTerms(tx *gorm.DB, id uint) (map[uint][]dtos.KnowledgeTermDto, error) {
	q := byName(tx).Where("card_id IS NOT NULL")
	if id != 0 {
		q = q.Where("card_id = ?", id)
	}
	var terms []entities.GlossaryTerm
	if err := q.Find(&terms).Error; err != nil {
		return nil, err
	}
	out := map[uint][]dtos.KnowledgeTermDto{}
	for _, t := range terms {
		out[*t.CardID] = append(out[*t.CardID], dtos.KnowledgeTermDto{ID: t.ID, Name: t.Name})
	}
	return out, nil
}

// ─── Links from recipes and the glossary (published cards only, for everyone) ─────────────────

// PreloadTermCard loads a term's card; a draft stays nil.
func PreloadTermCard(tx *gorm.DB) *gorm.DB {
	return tx.Preload("Card", "status = ?", entities.KnowledgePublished)
}

func KnowledgeCardRef(c *entities.KnowledgeCard) *dtos.KnowledgeCardRefDto {
	if c == nil || c.Status != entities.KnowledgePublished {
		return nil
	}
	return &dtos.KnowledgeCardRefDto{Slug: c.Slug, Name: c.Name, Summary: c.Summary}
}

// publishedCardRefs: ingredient id → its published card.
func publishedCardRefs(tx *gorm.DB, ingredientIDs []uint) (map[uint]*dtos.KnowledgeCardRefDto, error) {
	refs := map[uint]*dtos.KnowledgeCardRefDto{}
	if len(ingredientIDs) == 0 {
		return refs, nil
	}
	var cards []entities.KnowledgeCard
	if err := tx.Select("slug, name, summary, status, ingredient_id").
		Where("ingredient_id IN ? AND status = ?", uniqueUints(ingredientIDs), entities.KnowledgePublished).
		Find(&cards).Error; err != nil {
		return nil, err
	}
	for i := range cards {
		refs[*cards[i].IngredientID] = KnowledgeCardRef(&cards[i])
	}
	return refs, nil
}

// FillKnowledgeCards sets `card` on rows and substitutes, and `about` from it, with one query for the whole recipe.
func FillKnowledgeCards(tx *gorm.DB, rows []dtos.RecipeIngredientDto, ix *NutritionIndex) error {
	ids := []uint{}
	for _, r := range rows {
		ids = append(ids, r.IngredientID, ix.root(r.IngredientID))
		for _, s := range r.Substitutes {
			ids = append(ids, s.IngredientID, ix.root(s.IngredientID))
		}
	}
	refs, err := publishedCardRefs(tx, ids)
	if err != nil {
		return err
	}
	setKnowledgeCards(rows, refs, ix)
	return nil
}

func setKnowledgeCards(rows []dtos.RecipeIngredientDto, refs map[uint]*dtos.KnowledgeCardRefDto, ix *NutritionIndex) {
	fill := func(id uint, card **dtos.KnowledgeCardRefDto, about **string) {
		ref := refs[id]
		if ref == nil {
			return
		}
		c := *ref
		if root := ix.root(id); root != id && refs[root] != nil {
			c.Overview = &dtos.KnowledgeCardLinkDto{Slug: refs[root].Slug, Name: refs[root].Name}
		}
		*card, *about = &c, &c.Summary
	}
	for i := range rows {
		r := &rows[i]
		fill(r.IngredientID, &r.Card, &r.About)
		for j := range r.Substitutes {
			s := &r.Substitutes[j]
			fill(s.IngredientID, &s.Card, &s.About)
		}
	}
}

// ─── Saving a card ─────────────────

// applyKnowledgeRequest overlays the request's own fields on the card (a new one = zero value) and cleans the text.
// References (topic, group, ingredient, terms, photo) are resolved in resolveKnowledgeRefs.
func applyKnowledgeRequest(c *entities.KnowledgeCard, req dtos.UpsertKnowledgeCardRequest) {
	if req.Name != nil {
		c.Name = oneLine(*req.Name)
	}
	if req.Slug != nil {
		c.Slug = strings.ToLower(strings.TrimSpace(*req.Slug))
	}
	if c.Slug == "" {
		c.Slug = Slugify(c.Name)
	}
	if req.Summary != nil {
		c.Summary = oneLine(*req.Summary)
	}
	if req.Body.Set {
		c.Body = nil
		if req.Body.Value != nil {
			if b := cleanParagraphs(*req.Body.Value); b != "" {
				c.Body = &b
			}
		}
	}
	if req.Image.Set {
		c.ImageURL, c.ImageAlt = nil, nil
		if img := req.Image.Value; img != nil && strings.TrimSpace(img.URL) != "" {
			url, alt := strings.TrimSpace(img.URL), oneLine(img.Alt)
			c.ImageURL, c.ImageAlt = &url, &alt
		}
	}
	if req.Aliases != nil {
		c.Aliases = []entities.KnowledgeCardAlias{}
		seen := map[string]bool{}
		for _, a := range *req.Aliases {
			a = oneLine(a)
			if a == "" || seen[strings.ToLower(a)] {
				continue
			}
			seen[strings.ToLower(a)] = true
			c.Aliases = append(c.Aliases, entities.KnowledgeCardAlias{Alias: a})
		}
	}
	if req.Facts != nil {
		c.Facts = []entities.KnowledgeCardFact{}
		for _, f := range *req.Facts {
			fact := entities.KnowledgeCardFact{Name: oneLine(f.Name), Value: oneLine(f.Value)}
			if f.Note != nil {
				if n := oneLine(*f.Note); n != "" {
					fact.Note = &n
				}
			}
			if fact.Name == "" && fact.Value == "" && fact.Note == nil {
				continue // an empty row in the form
			}
			c.Facts = append(c.Facts, fact)
		}
	}
	if req.Status != nil {
		c.Status = *req.Status
	}
	if c.Status == "" {
		c.Status = entities.KnowledgeDraft
	}
}

// validateKnowledgeFields checks everything that needs no database.
func validateKnowledgeFields(c entities.KnowledgeCard) []dtos.FieldError {
	errs := []dtos.FieldError{}
	add := func(f, m string) { errs = append(errs, dtos.FieldError{Field: f, Message: m}) }
	text := func(field, s string, max int, empty, tooLong string) {
		switch n := utf8.RuneCountInString(s); {
		case n == 0 && empty != "":
			add(field, empty)
		case n > max:
			add(field, fmt.Sprintf("%s może mieć najwyżej %d znaków", tooLong, max))
		}
	}
	text("name", c.Name, MaxKnowledgeNameLen, "Podaj nazwę", "Nazwa")
	switch {
	case c.Slug == "" && c.Name == "": // the name's error is enough
	case !slugPattern.MatchString(c.Slug) || len(c.Slug) > MaxKnowledgeSlugLen:
		add("slug", fmt.Sprintf("Adres: małe litery bez polskich znaków, cyfry i łączniki, najwyżej %d znaków", MaxKnowledgeSlugLen))
	case reservedSlugs[c.Slug]:
		add("slug", "Ten adres jest zajęty przez aplikację, wybierz inny")
	}
	text("summary", c.Summary, MaxKnowledgeSummaryLen, "Napisz krótki opis", "Krótki opis")
	for i, a := range c.Aliases {
		text(fmt.Sprintf("aliases[%d]", i), a.Alias, MaxKnowledgeAliasLen, "", "Inna nazwa")
	}
	if c.ImageURL != nil {
		if !photoURL.MatchString(*c.ImageURL) {
			add("image.url", "Wgraj zdjęcie (JPG, PNG albo WebP)")
		}
		text("image.alt", *c.ImageAlt, MaxKnowledgeImageAltLen, "Opisz, co widać na zdjęciu", "Tekst alternatywny")
	}
	for i, f := range c.Facts {
		p := fmt.Sprintf("facts[%d]", i)
		text(p+".name", f.Name, MaxKnowledgeFactNameLen, "Podaj nazwę cechy", "Nazwa cechy")
		text(p+".value", f.Value, MaxKnowledgeFactValueLen, "Podaj wartość", "Wartość")
		if f.Note != nil {
			text(p+".note", *f.Note, MaxKnowledgeFactNoteLen, "", "Dopisek")
		}
	}
	if c.Status != entities.KnowledgeDraft && c.Status != entities.KnowledgePublished {
		add("status", "Stan: draft albo published")
	}
	return errs
}

// idByName: the id of the row with this name (case-insensitive); 0 = none.
func idByName(tx *gorm.DB, name string) (uint, error) {
	var ids []uint
	err := tx.Where("lower(name) = lower(?)", oneLine(name)).Order("id").Limit(1).Pluck("id", &ids).Error
	if err != nil || len(ids) == 0 {
		return 0, err
	}
	return ids[0], nil
}

func exists(tx *gorm.DB) (bool, error) {
	var n int64
	err := tx.Limit(1).Count(&n).Error
	return n > 0, err
}

// resolveKnowledgeRefs turns ids or names into references on the card and checks them. termIDs nil = unchanged.
func resolveKnowledgeRefs(tx *gorm.DB, c *entities.KnowledgeCard, req dtos.UpsertKnowledgeCardRequest) (
	termIDs *[]uint, errs []dtos.FieldError, err error,
) {
	add := func(f, m string) { errs = append(errs, dtos.FieldError{Field: f, Message: m}) }

	switch {
	case req.TopicID != nil:
		c.TopicID = *req.TopicID
	case req.Topic != nil:
		if c.TopicID, err = idByName(tx.Model(&entities.KnowledgeTopic{}), *req.Topic); err != nil {
			return nil, nil, err
		}
	}
	topicOK, err := exists(tx.Model(&entities.KnowledgeTopic{}).Where("id = ?", c.TopicID))
	if err != nil {
		return nil, nil, err
	}
	if !topicOK {
		if req.TopicID == nil && req.Topic == nil {
			add("topicId", "Wybierz temat")
		} else {
			add("topicId", "Nie ma takiego tematu")
		}
	}

	switch {
	case req.GroupID.Set:
		c.GroupID = req.GroupID.Value
	case req.Group.Set && (req.Group.Value == nil || oneLine(*req.Group.Value) == ""):
		c.GroupID = nil
	case req.Group.Set:
		id, err := idByName(tx.Model(&entities.KnowledgeGroup{}).Where("topic_id = ?", c.TopicID), *req.Group.Value)
		if err != nil {
			return nil, nil, err
		}
		c.GroupID = &id // 0 fails the check below
	}
	if c.GroupID != nil && topicOK {
		ok, err := exists(tx.Model(&entities.KnowledgeGroup{}).Where("id = ? AND topic_id = ?", *c.GroupID, c.TopicID))
		if err != nil {
			return nil, nil, err
		}
		if !ok {
			add("groupId", "W tym temacie nie ma takiej grupy")
		}
	}

	switch {
	case req.IngredientID.Set:
		c.IngredientID = req.IngredientID.Value
	case req.Ingredient.Set && (req.Ingredient.Value == nil || oneLine(*req.Ingredient.Value) == ""):
		c.IngredientID = nil
	case req.Ingredient.Set:
		id, err := idByName(tx.Model(&entities.Ingredient{}), *req.Ingredient.Value)
		if err != nil {
			return nil, nil, err
		}
		c.IngredientID = &id
	}
	if c.IngredientID != nil {
		ok, err := exists(tx.Model(&entities.Ingredient{}).Where("id = ?", *c.IngredientID))
		if err != nil {
			return nil, nil, err
		}
		if !ok {
			add("ingredientId", "Nie ma takiego składnika w bazie")
		} else {
			var other []string
			if err := tx.Model(&entities.KnowledgeCard{}).Where("ingredient_id = ? AND id <> ?", *c.IngredientID, c.ID).
				Limit(1).Pluck("name", &other).Error; err != nil {
				return nil, nil, err
			}
			if len(other) > 0 {
				add("ingredientId", fmt.Sprintf("Ten składnik prowadzi już do karty „%s”", other[0]))
			}
		}
	}

	switch {
	case req.TermIDs != nil:
		ids := uniqueUints(*req.TermIDs)
		if len(ids) > 0 {
			var n int64
			if err := tx.Model(&entities.GlossaryTerm{}).Where("id IN ?", ids).Count(&n).Error; err != nil {
				return nil, nil, err
			}
			if int(n) != len(ids) {
				add("termIds", "Któregoś z pojęć nie ma już w słowniczku")
			}
		}
		termIDs = &ids
	case req.Terms != nil:
		ids := []uint{}
		for _, name := range *req.Terms {
			id, err := idByName(tx.Model(&entities.GlossaryTerm{}), name)
			if err != nil {
				return nil, nil, err
			}
			if id == 0 {
				add("termIds", fmt.Sprintf("Nie ma pojęcia „%s” w słowniczku", oneLine(name)))
				continue
			}
			ids = append(ids, id)
		}
		termIDs = &ids
	}

	if req.Image.Set && c.ImageURL != nil {
		if m := photoURL.FindStringSubmatch(*c.ImageURL); m != nil {
			ok, err := exists(tx.Model(&entities.Photo{}).Where("id = ?", m[1]))
			if err != nil {
				return nil, nil, err
			}
			if !ok {
				add("image.url", "Nie ma takiego zdjęcia, wgraj je jeszcze raz")
			}
		}
	}

	taken, err := exists(tx.Model(&entities.KnowledgeCard{}).Where("slug = ? AND id <> ?", c.Slug, c.ID))
	if err != nil {
		return nil, nil, err
	}
	if taken {
		add("slug", "Ten adres ma już inna karta")
	}
	return termIDs, errs, nil
}

// SaveKnowledgeCard creates (id 0) or updates a card with its aliases, facts and glossary links; returns its id.
// ErrKnowledgeInvalid comes with field errors; nothing is written then.
func SaveKnowledgeCard(conn *gorm.DB, id uint, req dtos.UpsertKnowledgeCardRequest) (uint, []dtos.FieldError, error) {
	var errs []dtos.FieldError
	err := conn.Transaction(func(tx *gorm.DB) error {
		var c entities.KnowledgeCard
		if id != 0 {
			res := tx.Preload("Aliases", bySort).Preload("Facts", bySort).Limit(1).Find(&c, id)
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				return ErrKnowledgeNotFound
			}
		}
		applyKnowledgeRequest(&c, req)
		errs = validateKnowledgeFields(c)
		termIDs, refErrs, err := resolveKnowledgeRefs(tx, &c, req)
		if err != nil {
			return err
		}
		if errs = append(errs, refErrs...); len(errs) > 0 {
			return ErrKnowledgeInvalid
		}
		if c.Status == entities.KnowledgePublished && c.PublishedAt == nil {
			now := time.Now()
			c.PublishedAt = &now
		}

		if err := tx.Omit("Topic", "Group", "Ingredient", "Aliases", "Facts").Save(&c).Error; err != nil {
			return err
		}
		id = c.ID
		if req.Aliases != nil {
			if err := tx.Where("card_id = ?", id).Delete(&entities.KnowledgeCardAlias{}).Error; err != nil {
				return err
			}
			for i := range c.Aliases {
				c.Aliases[i].CardID, c.Aliases[i].Sort = id, i+1
			}
			if len(c.Aliases) > 0 {
				if err := tx.Create(&c.Aliases).Error; err != nil {
					return err
				}
			}
		}
		if req.Facts != nil {
			if err := tx.Where("card_id = ?", id).Delete(&entities.KnowledgeCardFact{}).Error; err != nil {
				return err
			}
			for i := range c.Facts {
				c.Facts[i].CardID, c.Facts[i].Sort = id, i+1
			}
			if len(c.Facts) > 0 {
				if err := tx.Create(&c.Facts).Error; err != nil {
					return err
				}
			}
		}
		if termIDs != nil {
			// UpdateColumn: linking a card isn't an edit of the term
			q := tx.Model(&entities.GlossaryTerm{}).Where("card_id = ?", id)
			if len(*termIDs) > 0 {
				q = q.Where("id NOT IN ?", *termIDs)
			}
			if err := q.UpdateColumn("card_id", nil).Error; err != nil {
				return err
			}
			if len(*termIDs) > 0 {
				if err := tx.Model(&entities.GlossaryTerm{}).Where("id IN ?", *termIDs).
					UpdateColumn("card_id", id).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	return id, errs, takenError(err)
}

// takenError: a unique index hit by a concurrent write (the checks above ran before it) is a conflict, not a crash.
func takenError(err error) error {
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return ErrKnowledgeTaken
	}
	return err
}

// DeleteKnowledgeCard: aliases and facts go with it; glossary terms stay and lose the link (ON DELETE rules).
func DeleteKnowledgeCard(tx *gorm.DB, id uint) error {
	res := tx.Delete(&entities.KnowledgeCard{}, id)
	if res.Error == nil && res.RowsAffected == 0 {
		return ErrKnowledgeNotFound
	}
	return res.Error
}

// ─── Topics and groups ─────────────────

// ListKnowledgeTopics: topics with their groups in order and card counts (drafts too, so it's for the owner).
func ListKnowledgeTopics(tx *gorm.DB) ([]dtos.KnowledgeTopicDto, error) {
	var topics []entities.KnowledgeTopic
	if err := tx.Preload("Groups", func(tx *gorm.DB) *gorm.DB { return tx.Order("sort, id") }).
		Order("sort, id").Find(&topics).Error; err != nil {
		return nil, err
	}
	var counts []struct {
		TopicID uint
		GroupID uint
		N       int
	}
	if err := tx.Model(&entities.KnowledgeCard{}).Select("topic_id, coalesce(group_id, 0) AS group_id, count(*) AS n").
		Group("topic_id, group_id").Scan(&counts).Error; err != nil {
		return nil, err
	}
	perTopic, perGroup := map[uint]int{}, map[uint]int{}
	for _, c := range counts {
		perTopic[c.TopicID] += c.N
		perGroup[c.GroupID] += c.N
	}
	out := make([]dtos.KnowledgeTopicDto, 0, len(topics))
	for _, t := range topics {
		d := dtos.KnowledgeTopicDto{
			KnowledgeTopicRefDto: dtos.KnowledgeTopicRefDto{ID: t.ID, Name: t.Name, Slug: t.Slug, Sort: t.Sort},
			Cards:                perTopic[t.ID],
			Groups:               make([]dtos.KnowledgeGroupDto, 0, len(t.Groups)),
		}
		for _, g := range t.Groups {
			d.Groups = append(d.Groups, dtos.KnowledgeGroupDto{
				KnowledgeGroupRefDto: dtos.KnowledgeGroupRefDto{ID: g.ID, Name: g.Name, Sort: g.Sort},
				Cards:                perGroup[g.ID],
			})
		}
		out = append(out, d)
	}
	return out, nil
}

func knowledgeNameErrors(name string) []dtos.FieldError {
	switch n := utf8.RuneCountInString(name); {
	case n == 0:
		return []dtos.FieldError{{Field: "name", Message: "Podaj nazwę"}}
	case n > MaxKnowledgeGroupLen:
		return []dtos.FieldError{{Field: "name", Message: fmt.Sprintf("Nazwa może mieć najwyżej %d znaków", MaxKnowledgeGroupLen)}}
	}
	return nil
}

func nextSort(tx *gorm.DB) (n int, err error) {
	err = tx.Select("COALESCE(MAX(sort), 0) + 1").Scan(&n).Error
	return n, err
}

// SaveKnowledgeTopic creates (id 0, last in order) or updates a topic.
func SaveKnowledgeTopic(tx *gorm.DB, id uint, req dtos.UpsertKnowledgeTopicRequest) (entities.KnowledgeTopic, []dtos.FieldError, error) {
	var t entities.KnowledgeTopic
	model := func() *gorm.DB { return tx.Model(&entities.KnowledgeTopic{}) }
	var err error
	if id != 0 {
		if err = tx.First(&t, id).Error; errors.Is(err, gorm.ErrRecordNotFound) {
			return t, nil, ErrKnowledgeNotFound
		}
	} else {
		t.Sort, err = nextSort(model())
	}
	if err != nil {
		return t, nil, err
	}
	if req.Name != nil {
		t.Name = oneLine(*req.Name)
	}
	if req.Slug != nil {
		t.Slug = strings.ToLower(strings.TrimSpace(*req.Slug))
	}
	if t.Slug == "" {
		t.Slug = Slugify(t.Name)
	}
	if req.Sort != nil {
		t.Sort = *req.Sort
	}
	errs := knowledgeNameErrors(t.Name)
	if len(errs) == 0 && (!slugPattern.MatchString(t.Slug) || len(t.Slug) > MaxKnowledgeSlugLen) {
		errs = append(errs, dtos.FieldError{Field: "slug", Message: "Adres: małe litery bez polskich znaków, cyfry i łączniki"})
	}
	if len(errs) > 0 {
		return t, errs, ErrKnowledgeInvalid
	}
	taken, err := exists(model().Where("(lower(name) = lower(?) OR slug = ?) AND id <> ?", t.Name, t.Slug, t.ID))
	if err != nil {
		return t, nil, err
	}
	if taken {
		return t, []dtos.FieldError{{Field: "name", Message: "Taki temat już jest"}}, ErrKnowledgeTaken
	}
	return t, nil, takenError(tx.Save(&t).Error)
}

// DeleteKnowledgeTopic: only an empty topic (its groups go with it). Returns the number of cards that block it.
func DeleteKnowledgeTopic(tx *gorm.DB, id uint) (int64, error) {
	var n int64
	if err := tx.Model(&entities.KnowledgeCard{}).Where("topic_id = ?", id).Count(&n).Error; err != nil {
		return 0, err
	}
	if n > 0 {
		return n, ErrKnowledgeInUse
	}
	res := tx.Delete(&entities.KnowledgeTopic{}, id)
	if res.Error == nil && res.RowsAffected == 0 {
		return 0, ErrKnowledgeNotFound
	}
	return 0, res.Error
}

// SaveKnowledgeGroup creates (id 0, last in its topic) or updates a group.
func SaveKnowledgeGroup(tx *gorm.DB, id uint, req dtos.UpsertKnowledgeGroupRequest) (entities.KnowledgeGroup, []dtos.FieldError, error) {
	var g entities.KnowledgeGroup
	model := func() *gorm.DB { return tx.Model(&entities.KnowledgeGroup{}) }
	if id != 0 {
		if err := tx.First(&g, id).Error; errors.Is(err, gorm.ErrRecordNotFound) {
			return g, nil, ErrKnowledgeNotFound
		} else if err != nil {
			return g, nil, err
		}
	} else {
		ok, err := exists(tx.Model(&entities.KnowledgeTopic{}).Where("id = ?", req.TopicID))
		if err != nil {
			return g, nil, err
		}
		if !ok {
			return g, []dtos.FieldError{{Field: "topicId", Message: "Nie ma takiego tematu"}}, ErrKnowledgeInvalid
		}
		g.TopicID = req.TopicID
		if g.Sort, err = nextSort(model().Where("topic_id = ?", g.TopicID)); err != nil {
			return g, nil, err
		}
	}
	if req.Name != nil {
		g.Name = oneLine(*req.Name)
	}
	if req.Sort != nil {
		g.Sort = *req.Sort
	}
	if errs := knowledgeNameErrors(g.Name); errs != nil {
		return g, errs, ErrKnowledgeInvalid
	}
	taken, err := exists(model().Where("topic_id = ? AND lower(name) = lower(?) AND id <> ?", g.TopicID, g.Name, g.ID))
	if err != nil {
		return g, nil, err
	}
	if taken {
		return g, []dtos.FieldError{{Field: "name", Message: "Taka grupa już jest w tym temacie"}}, ErrKnowledgeTaken
	}
	return g, nil, takenError(tx.Save(&g).Error)
}

// DeleteKnowledgeGroup: a group with cards needs moveTo (another group of the topic) or ungroup (cards stay without one).
// Returns the number of cards in the group.
func DeleteKnowledgeGroup(conn *gorm.DB, id, moveTo uint, ungroup bool) (int64, error) {
	var n int64
	err := conn.Transaction(func(tx *gorm.DB) error {
		var g entities.KnowledgeGroup
		if err := tx.First(&g, id).Error; errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrKnowledgeNotFound
		} else if err != nil {
			return err
		}
		if err := tx.Model(&entities.KnowledgeCard{}).Where("group_id = ?", id).Count(&n).Error; err != nil {
			return err
		}
		if moveTo != 0 {
			ok, err := exists(tx.Model(&entities.KnowledgeGroup{}).Where("id = ? AND id <> ? AND topic_id = ?", moveTo, id, g.TopicID))
			if err != nil {
				return err
			}
			if !ok {
				return ErrKnowledgeMoveTo
			}
			// UpdateColumn: a dictionary change isn't a card edit
			if err := tx.Model(&entities.KnowledgeCard{}).Where("group_id = ?", id).UpdateColumn("group_id", moveTo).Error; err != nil {
				return err
			}
		} else if n > 0 && !ungroup {
			return ErrKnowledgeInUse
		}
		return tx.Delete(&entities.KnowledgeGroup{}, id).Error // cards left in it: ON DELETE SET NULL
	})
	return n, err
}

// KnowledgeFactNames: fact names used in the topic, the most common first (form suggestions; drafts count too).
// With an ingredient, names from its siblings' cards come before the rest: that's what the overview compares.
func KnowledgeFactNames(tx *gorm.DB, topicID, ingredientID uint) ([]dtos.KnowledgeFactNameDto, error) {
	out := []dtos.KnowledgeFactNameDto{}
	err := tx.Table("knowledge_card_facts f").
		Select("min(f.name) AS name, count(DISTINCT f.card_id) AS cards").
		Joins("JOIN knowledge_cards c ON c.id = f.card_id").
		Joins("LEFT JOIN ingredients i ON i.id = c.ingredient_id").
		Joins("LEFT JOIN ingredients me ON me.id = ?", ingredientID).
		Where("c.topic_id = ? OR (i.parent_id = me.parent_id AND i.id <> me.id)", topicID).
		Group("lower(f.name)").
		Order("COALESCE(bool_or(i.parent_id = me.parent_id AND i.id <> me.id), false) DESC, cards DESC, name").
		Scan(&out).Error
	return out, err
}

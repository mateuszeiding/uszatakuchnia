package services

import (
	"slices"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// The ingredient tree as readers see it: kinds and varieties on a card, varieties in the search, what to buy for the
// recipe the reader came from. Only published cards and recipes count here, whoever asks.

// ingredientTree: names and parents (NutritionIndex) plus own summaries and published cards with their facts.
type ingredientTree struct {
	*NutritionIndex
	summary map[uint]*string
	cards   map[uint]*entities.KnowledgeCard
}

func loadIngredientTree(tx *gorm.DB) (*ingredientTree, error) {
	var ings []entities.Ingredient
	if err := tx.Select("id, name, parent_id, summary").Order("id").Find(&ings).Error; err != nil {
		return nil, err
	}
	var cards []entities.KnowledgeCard
	if err := tx.Omit("body").Preload("Facts", bySort).
		Where("ingredient_id IS NOT NULL AND status = ?", entities.KnowledgePublished).Find(&cards).Error; err != nil {
		return nil, err
	}
	return newIngredientTree(ings, cards), nil
}

func newIngredientTree(ings []entities.Ingredient, cards []entities.KnowledgeCard) *ingredientTree {
	t := &ingredientTree{
		NutritionIndex: &NutritionIndex{Names: map[uint]string{}, Parent: map[uint]*uint{}, Children: map[uint][]uint{}},
		summary:        map[uint]*string{},
		cards:          map[uint]*entities.KnowledgeCard{},
	}
	for _, i := range ings {
		t.Names[i.ID], t.Parent[i.ID], t.summary[i.ID] = i.Name, i.ParentID, i.Summary
		if i.ParentID != nil {
			t.Children[*i.ParentID] = append(t.Children[*i.ParentID], i.ID)
		}
	}
	for i := range cards {
		if c := &cards[i]; c.IngredientID != nil && c.Status == entities.KnowledgePublished {
			t.cards[*c.IngredientID] = c
		}
	}
	return t
}

// about: the card's summary, else the ingredient's own; nil = none.
func (t *ingredientTree) about(id uint) *string {
	if c := t.cards[id]; c != nil {
		return &c.Summary
	}
	return t.summary[id]
}

// cardAbove: the closest published card strictly above id.
func (t *ingredientTree) cardAbove(id uint) *entities.KnowledgeCard {
	for _, a := range t.ancestors(id)[1:] {
		if c := t.cards[a]; c != nil {
			return c
		}
	}
	return nil
}

func cardLink(c *entities.KnowledgeCard) *dtos.KnowledgeCardLinkDto {
	if c == nil {
		return nil
	}
	return &dtos.KnowledgeCardLinkDto{Slug: c.Slug, Name: c.Name}
}

func (t *ingredientTree) nodes(ids []uint, depth int) []dtos.KnowledgeNodeDto {
	out := []dtos.KnowledgeNodeDto{}
	if depth > MaxIngredientDepth {
		return out
	}
	for _, id := range ids {
		n := dtos.KnowledgeNodeDto{
			ID: id, Name: t.Names[id], About: t.about(id), Facts: []dtos.KnowledgeFactDto{},
			Children: t.nodes(t.Children[id], depth+1),
		}
		if c := t.cards[id]; c != nil {
			n.Slug = &c.Slug
			n.Facts = factDtos(c.Facts)
		}
		out = append(out, n)
	}
	return out
}

func (t *ingredientTree) dto(id uint) *dtos.KnowledgeTreeDto {
	return &dtos.KnowledgeTreeDto{
		ID: id, Name: t.Names[id], Root: t.Names[t.root(id)],
		Up:       cardLink(t.cardAbove(id)),
		Children: t.nodes(t.Children[id], 1),
	}
}

func factDtos(facts []entities.KnowledgeCardFact) []dtos.KnowledgeFactDto {
	out := make([]dtos.KnowledgeFactDto, 0, len(facts))
	for _, f := range facts {
		out = append(out, dtos.KnowledgeFactDto{Name: f.Name, Value: f.Value, Note: f.Note})
	}
	return out
}

// familyCards: ids of published cards whose ingredient shares the general ingredient with id.
func (t *ingredientTree) familyCards(id uint) []uint {
	out := []uint{}
	for _, x := range t.subtree(t.root(id)) {
		if c := t.cards[x]; c != nil {
			out = append(out, c.ID)
		}
	}
	return out
}

// recipesBelow: published recipes with id in a main row, then those with something below it (that name comes along).
func (t *ingredientTree) recipesBelow(tx *gorm.DB, id uint) ([]dtos.KnowledgeRecipeDto, error) {
	var rows []struct {
		ID           uint
		Name         string
		IngredientID uint
	}
	if err := tx.Table("recipe_ingredients ri").Select("r.id, r.name, ri.ingredient_id").
		Joins("JOIN recipes r ON r.id = ri.recipe_id").
		Where("r.status = ? AND ri.ingredient_id IN ?", entities.StatusPublished, t.subtree(id)).
		Order(clause.OrderBy{Expression: clause.Expr{ // gorm drops a plain gorm.Expr here
			SQL: "ri.ingredient_id <> ?, lower(r.name), r.id, ri.sort_order", Vars: []any{id}, WithoutParentheses: true,
		}}).
		Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := []dtos.KnowledgeRecipeDto{}
	seen := map[uint]bool{}
	for _, r := range rows {
		if seen[r.ID] {
			continue
		}
		seen[r.ID] = true
		d := dtos.KnowledgeRecipeDto{ID: r.ID, Name: r.Name}
		if r.IngredientID != id {
			name := t.Names[r.IngredientID]
			d.Ingredient = &name
		}
		out = append(out, d)
	}
	return out, nil
}

// fromRecipe: what the recipe the reader came from asks for. Nil (a plain card) when the recipe isn't published or
// doesn't exist, no longer has the ingredient, asks for a general one, or the card is about something else.
func (t *ingredientTree) fromRecipe(tx *gorm.DB, cardIngredient, recipeID, ingredientID uint) (*dtos.KnowledgeFromDto, error) {
	if recipeID == 0 || t.Parent[ingredientID] == nil || t.root(ingredientID) != t.root(cardIngredient) {
		return nil, nil
	}
	var rec entities.Recipe
	res := tx.Select("id, name").Where("id = ? AND status = ?", recipeID, entities.StatusPublished).
		Preload("Ingredients", func(tx *gorm.DB) *gorm.DB {
			return tx.Where("ingredient_id = ?", ingredientID).Order("sort_order")
		}).
		Preload("Ingredients.Substitutes", func(tx *gorm.DB) *gorm.DB { return tx.Order("position") }).
		Limit(1).Find(&rec)
	if res.Error != nil || res.RowsAffected == 0 || len(rec.Ingredients) == 0 {
		return nil, res.Error
	}
	// The same ingredient twice in a recipe: the row with substitutes says more.
	row := rec.Ingredients[0]
	for _, r := range rec.Ingredients {
		if len(row.Substitutes) == 0 {
			row = r
		}
	}
	d := &dtos.KnowledgeFromDto{
		Recipe:       dtos.KnowledgeRecipeRefDto{ID: rec.ID, Name: rec.Name},
		IngredientID: ingredientID,
		Name:         t.Names[ingredientID],
		Substitutes:  []dtos.KnowledgeFromSubstituteDto{},
	}
	for _, s := range row.Substitutes {
		d.Substitutes = append(d.Substitutes, dtos.KnowledgeFromSubstituteDto{
			IngredientID: s.IngredientID, Name: t.Names[s.IngredientID], Mix: s.Mix, Rating: s.Rating,
		})
	}
	return d, nil
}

// ListKnowledgeVarieties: ingredients without their own published card that sit below one that has it. The search on
// the knowledge page finds them by name and opens that card.
func ListKnowledgeVarieties(tx *gorm.DB) ([]dtos.KnowledgeVarietyDto, error) {
	t, err := loadIngredientTree(tx)
	if err != nil {
		return nil, err
	}
	return t.varieties(), nil
}

func (t *ingredientTree) varieties() []dtos.KnowledgeVarietyDto {
	out := []dtos.KnowledgeVarietyDto{}
	ids := []uint{}
	for root, up := range t.Parent {
		if up == nil {
			ids = append(ids, t.subtree(root)[1:]...)
		}
	}
	slices.Sort(ids) // the roots come from a map
	for _, id := range ids {
		card := t.cardAbove(id)
		if t.cards[id] != nil || card == nil {
			continue
		}
		up := t.ancestors(id)
		d := dtos.KnowledgeVarietyDto{
			ID: id, Name: t.Names[id], Parent: t.Names[up[1]], Root: t.Names[up[len(up)-1]],
			Kind: len(t.Children[id]) > 0, Card: *cardLink(card),
		}
		for _, a := range up {
			if d.About = t.about(a); d.About != nil {
				break
			}
		}
		out = append(out, d)
	}
	return out
}

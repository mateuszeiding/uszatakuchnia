package dtos

import "time"

// KnowledgeCardRefDto is the published card behind an ingredient name or a glossary term (popover text + link).
type KnowledgeCardRefDto struct {
	Slug    string `json:"slug"`
	Name    string `json:"name"`
	Summary string `json:"summary"`
	// Recipe rows only: the general ingredient's published card, when the ingredient sits under one. "Więcej" opens it.
	Overview *KnowledgeCardLinkDto `json:"overview,omitempty"`
}

type KnowledgeCardLinkDto struct {
	Slug string `json:"slug"`
	Name string `json:"name"`
}

type KnowledgeTopicRefDto struct {
	ID   uint   `json:"id"`
	Name string `json:"name"`
	Slug string `json:"slug"`
	Sort int    `json:"sort"`
}

type KnowledgeGroupRefDto struct {
	ID   uint   `json:"id"`
	Name string `json:"name"`
	Sort int    `json:"sort"`
}

type KnowledgeImageDto struct {
	URL string `json:"url"`
	Alt string `json:"alt"`
}

type KnowledgeFactDto struct {
	Name  string  `json:"name"`
	Value string  `json:"value"`
	Note  *string `json:"note"`
}

type KnowledgeRecipeRefDto struct {
	ID   uint   `json:"id"`
	Name string `json:"name"`
}

type KnowledgeRecipeDto struct {
	ID   uint   `json:"id"`
	Name string `json:"name"`
	// The ingredient below the card's one that the recipe uses; nil = the card's ingredient itself.
	Ingredient *string `json:"ingredient"`
}

// KnowledgeTreeDto places the card's ingredient in the ingredient tree.
type KnowledgeTreeDto struct {
	ID       uint                  `json:"id"`
	Name     string                `json:"name"`
	Root     string                `json:"root"` // the general ingredient's name (itself when it is one)
	Up       *KnowledgeCardLinkDto `json:"up"`   // the closest published card above
	Children []KnowledgeNodeDto    `json:"children"`
}

type KnowledgeNodeDto struct {
	ID       uint               `json:"id"`
	Name     string             `json:"name"`
	About    *string            `json:"about"` // the published card's summary, else the ingredient's own
	Slug     *string            `json:"slug"`  // the published card
	Facts    []KnowledgeFactDto `json:"facts"` // from that card
	Children []KnowledgeNodeDto `json:"children"`
}

// KnowledgeFromDto: the published recipe the reader came from and what it asks for.
type KnowledgeFromDto struct {
	Recipe       KnowledgeRecipeRefDto        `json:"recipe"`
	IngredientID uint                         `json:"ingredientId"`
	Name         string                       `json:"name"`
	Substitutes  []KnowledgeFromSubstituteDto `json:"substitutes"` // the author's order
}

type KnowledgeFromSubstituteDto struct {
	IngredientID uint    `json:"ingredientId"`
	Name         string  `json:"name"`
	Mix          bool    `json:"mix"`
	Rating       *string `json:"rating"`
}

// KnowledgeVarietyDto is a search result without its own card; it leads to the closest card above.
type KnowledgeVarietyDto struct {
	ID     uint                 `json:"id"`
	Name   string               `json:"name"`
	Parent string               `json:"parent"`
	Root   string               `json:"root"`
	Kind   bool                 `json:"kind"`  // has varieties of its own
	About  *string              `json:"about"` // its own, else the closest one above
	Card   KnowledgeCardLinkDto `json:"card"`
}

type KnowledgeIngredientDto struct {
	ID     uint   `json:"id"`
	Name   string `json:"name"`
	UsedIn int    `json:"usedIn"` // recipes, drafts and substitutes too
}

type KnowledgeTermDto struct {
	ID   uint   `json:"id"`
	Name string `json:"name"`
}

// KnowledgeListItemDto: readers only ever get published cards; `links` is for the owner.
type KnowledgeListItemDto struct {
	ID      uint                  `json:"id"`
	Slug    string                `json:"slug"`
	Name    string                `json:"name"`
	Aliases []string              `json:"aliases"`
	Topic   KnowledgeTopicRefDto  `json:"topic"`
	Group   *KnowledgeGroupRefDto `json:"group"`
	Summary string                `json:"summary"`
	Image   *KnowledgeImageDto    `json:"image"`
	Status  string                `json:"status"`
	Links   *KnowledgeLinksDto    `json:"links,omitempty"`
}

// KnowledgeLinksDto: what leads to the card (admin list, form, delete dialog). Owner only.
type KnowledgeLinksDto struct {
	Ingredient *KnowledgeIngredientDto `json:"ingredient"`
	Terms      []KnowledgeTermDto      `json:"terms"`
	UpdatedAt  time.Time               `json:"updatedAt"`
}

type KnowledgeCardDto struct {
	KnowledgeListItemDto
	Body  *string            `json:"body"`
	Facts []KnowledgeFactDto `json:"facts"`
	// Up to 6 published cards from the same group, A–Z, without the same ingredient family.
	Similar []KnowledgeListItemDto `json:"similar"`
	// Published recipes with the card's ingredient in a main row, A–Z, then those with something below it, A–Z.
	Recipes []KnowledgeRecipeDto `json:"recipes"`
	Tree    *KnowledgeTreeDto    `json:"tree"` // nil = no ingredient
	From    *KnowledgeFromDto    `json:"from"` // nil = not opened from a recipe (?recipe=&ingredient=)
}

// UpsertKnowledgeCardRequest: on PUT a missing field = unchanged; null clears an optional one, [] empties a list.
// On POST a missing field = empty, and a missing status = draft. Topic, group, ingredient and terms are given by id
// or by name (backups in content/knowledge/ store names); an id wins.
type UpsertKnowledgeCardRequest struct {
	Name         *string                     `json:"name"`
	Slug         *string                     `json:"slug"` // "" = from the name
	Aliases      *[]string                   `json:"aliases"`
	TopicID      *uint                       `json:"topicId"`
	Topic        *string                     `json:"topic"`
	GroupID      Optional[uint]              `json:"groupId"`
	Group        Optional[string]            `json:"group"`
	Summary      *string                     `json:"summary"`
	Body         Optional[string]            `json:"body"`
	Image        Optional[KnowledgeImageDto] `json:"image"`
	Facts        *[]KnowledgeFactDto         `json:"facts"`
	IngredientID Optional[uint]              `json:"ingredientId"`
	Ingredient   Optional[string]            `json:"ingredient"`
	TermIDs      *[]uint                     `json:"termIds"`
	Terms        *[]string                   `json:"terms"`
	Status       *string                     `json:"status"`
}

type KnowledgeGroupDto struct {
	KnowledgeGroupRefDto
	Cards int `json:"cards"` // drafts too
}

type KnowledgeTopicDto struct {
	KnowledgeTopicRefDto
	Cards  int                 `json:"cards"` // drafts too
	Groups []KnowledgeGroupDto `json:"groups"`
}

// Missing field = unchanged on PUT; on POST sort defaults to last and slug to one made from the name.
type UpsertKnowledgeTopicRequest struct {
	Name *string `json:"name"`
	Slug *string `json:"slug"`
	Sort *int    `json:"sort"`
}

// TopicID is read on POST only: a group doesn't move between topics.
type UpsertKnowledgeGroupRequest struct {
	TopicID uint    `json:"topicId"`
	Name    *string `json:"name"`
	Sort    *int    `json:"sort"`
}

type KnowledgeFactNameDto struct {
	Name  string `json:"name"`
	Cards int    `json:"cards"`
}

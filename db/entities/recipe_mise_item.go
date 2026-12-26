package entities

// RecipeMiseItem is one "mise en place" preparation: what to cut, measure or mix, and when. Not the same as
// RecipeStep.Prep, which marks a whole step to do hours ahead. Deleting the recipe deletes its items.
type RecipeMiseItem struct {
	RecipeID  uint `gorm:"not null;primaryKey;uniqueIndex:ux_recipe_mise_items_key,priority:1"`
	SortOrder int  `gorm:"not null;primaryKey"`

	// Stable item key within the recipe: the reader's ticks are saved by it, so reordering or rewording an item
	// doesn't move them.
	Key string `gorm:"type:varchar(32);not null;uniqueIndex:ux_recipe_mise_items_key,priority:2"`

	// The ingredients as refs ({{ing:<key>|part}}), with an optional name before them ("sos {{ing:a}} {{ing:b}}"), or a
	// whole sentence from before How existed.
	Text string `gorm:"type:varchar(500);not null"`

	// How to prepare it, briefly ("w paski"); nil = the page shows Text as a sentence.
	How *string `gorm:"type:varchar(40)"`

	// Number of the step that needs it; nil = step 1. A draft may point at a step that's gone (0 or past the end).
	BeforeStep *int

	// Mise* constant; nil = the page works it out from the step times. Not named "when": it's a reserved word in SQL.
	When *string `gorm:"column:prep_when;type:varchar(8)"`
}

// When to prepare an item, as set by the author.
const (
	MiseStart = "start" // always before starting
	MiseLater = "later" // can always wait
	MiseFresh = "fresh" // can't be done ahead
)

func (RecipeMiseItem) TableName() string { return "recipe_mise_items" }

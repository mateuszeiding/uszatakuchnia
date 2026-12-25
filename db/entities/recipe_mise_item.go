package entities

// RecipeMiseItem is one "mise en place" preparation: what to cut, measure or mix, and when. Not the same as
// RecipeStep.Prep, which marks a whole step to do hours ahead. Deleting the recipe deletes its items.
type RecipeMiseItem struct {
	RecipeID  uint `gorm:"not null;primaryKey;uniqueIndex:ux_recipe_mise_items_key,priority:1"`
	SortOrder int  `gorm:"not null;primaryKey"`

	// Stable item key within the recipe: the reader's ticks are saved by it, so reordering or rewording an item
	// doesn't move them.
	Key string `gorm:"type:varchar(32);not null;uniqueIndex:ux_recipe_mise_items_key,priority:2"`

	// One action, with ingredient refs as in a step ({{ing:<key>|part}}).
	Text string `gorm:"type:varchar(500);not null"`

	// Number of the step it's done before; nil = at the start. A draft may point at a step that's gone
	// (0 or past the end).
	BeforeStep *int
}

func (RecipeMiseItem) TableName() string { return "recipe_mise_items" }

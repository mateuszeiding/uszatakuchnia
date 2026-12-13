package entities

// Mix = "half and half": main ingredient + substitute, half the quantity each. A substitute counts as a use of the
// ingredient (ON DELETE RESTRICT). Deleting the recipe row deletes its substitutes (composite FK, migration 0008).
type RecipeIngredientSubstitute struct {
	RecipeID  uint `gorm:"not null;primaryKey;uniqueIndex:ux_recsub_option,priority:1"`
	SortOrder int  `gorm:"not null;primaryKey;uniqueIndex:ux_recsub_option,priority:2"`
	Position  int  `gorm:"not null;primaryKey"`

	IngredientID uint       `gorm:"not null;index:ix_recsub_ingredient;uniqueIndex:ux_recsub_option,priority:3"`
	Ingredient   Ingredient `gorm:"foreignKey:IngredientID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:RESTRICT"`

	Mix bool `gorm:"not null;default:false;uniqueIndex:ux_recsub_option,priority:4"`

	// The substitute's own amount for the whole recipe, in its own unit (as text, like RecipeIngredient.Quantity).
	// Both nil = the row's quantity and unit (the original behaviour); always both or neither. With Mix it's still
	// the full amount: half of the main row + half of this. Scales with the row (servings, size, form).
	Quantity *string `gorm:"type:varchar(32);check:chk_recsub_qty_blank,quantity IS NULL OR btrim(quantity) <> ''"`
	UnitID   *uint   `gorm:"index:ix_recsub_unit;check:chk_recsub_qty_unit,(quantity IS NULL) = (unit_id IS NULL)"`
	Unit     *Unit   `gorm:"foreignKey:UnitID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:RESTRICT"`
}

// OwnAmount: the substitute has its own quantity and unit.
func (s RecipeIngredientSubstitute) OwnAmount() bool { return s.Quantity != nil && s.UnitID != nil }

func (RecipeIngredientSubstitute) TableName() string { return "recipe_ingredient_substitutes" }

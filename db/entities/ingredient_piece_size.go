package entities

// PieceUnitName is the unit approximate pieces are counted in ("sztuka"), matched by its dictionary name.
const PieceUnitName = "sztuka"

// IngredientPieceSize is a named size of one piece ("mała", "średnia") with its weight as bought (with peel or shell).
// Optional: the recipe page uses sizes only for the hint next to grams ("ok. 1 mała"), never for macros.
// Exactly one size per ingredient is the default (the API checks it; the partial index keeps it at most one).
type IngredientPieceSize struct {
	ID           uint `gorm:"primaryKey;autoIncrement"`
	IngredientID uint `gorm:"not null;uniqueIndex:ux_ing_piece_size_name,priority:1;uniqueIndex:ux_ing_piece_size_default,where:is_default"`

	// Inflected forms for 1 / 2–4 / 5+ (mała / małe / małych).
	NameOne  string `gorm:"type:varchar(40);not null;check:chk_ing_piece_size_names,btrim(name_one) <> '' AND btrim(name_few) <> '' AND btrim(name_many) <> '';uniqueIndex:ux_ing_piece_size_name,priority:2,expression:lower(name_one)"`
	NameFew  string `gorm:"type:varchar(40);not null"`
	NameMany string `gorm:"type:varchar(40);not null"`

	GramsMin float64 `gorm:"type:numeric;not null;check:chk_ing_piece_size_min,grams_min > 0"`
	GramsMax float64 `gorm:"type:numeric;not null;check:chk_ing_piece_size_max,grams_max >= grams_min"`

	IsDefault bool `gorm:"not null;default:false"`
	Sort      int  `gorm:"not null;default:0"`
}

func (IngredientPieceSize) TableName() string { return "ingredient_piece_sizes" }

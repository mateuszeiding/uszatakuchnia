package entities

const (
	StatusDraft     = "draft"
	StatusPublished = "published"
)

type Recipe struct {
	ID          uint   `gorm:"primaryKey;autoIncrement"`
	Name        string `gorm:"type:varchar(255);not null;index:ix_recipes_name"`
	Servings    int    `gorm:"not null;default:0"` // 0 = not set (draft)
	Description *string
	Tagline     *string `gorm:"type:varchar(500)"`
	Tip         *string
	// "Don't mess this up" notes (shopping, safety, timing) in the author's order; nil is stored as [].
	Cautions StringList `gorm:"type:jsonb;not null;default:'[]'"`

	// Time in minutes, from–to. TimeMin 0 = not given (draft); TimeMax nil = no range.
	TimeMin    int `gorm:"not null;default:0"`
	TimeMax    *int
	Difficulty *int
	// Macro cache (services.RecomputeRecipes); nil = no data.
	Nutrition *RecipeNutrition `gorm:"type:jsonb"`

	Status string `gorm:"type:varchar(16);not null;default:'draft'"`

	// Portion (portion.go). Fields of every mode are kept whatever the mode, so switching back is lossless.
	PortionMode string `gorm:"type:varchar(16);not null;default:'servings'"`
	PieceUnitID *uint
	PieceUnit   *Unit             `gorm:"foreignKey:PieceUnitID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:RESTRICT"`
	PieceSizes  []RecipePieceSize `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	FormShape   *string           `gorm:"type:varchar(8)"`
	FormDCm     *int
	FormACm     *int
	FormBCm     *int
	FormPieces  *int
	// Weight of the cooked dish in grams: one serving (servings), one base-size piece (sized) or the whole form
	// (form); nil = not given, the page shows no weight.
	PortionWeightG *int

	Photo       *RecipePhoto       `gorm:"foreignKey:RecipeID;references:ID"`
	Steps       []RecipeStep       `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	Ingredients []RecipeIngredient `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	Taxonomy    []RecipeTaxonomy   `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	Equipment   []RecipeEquipment  `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	// Sources ("Na podstawie" / "Inspiracja") in the author's order.
	Sources []RecipeSource `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	// "Mise en place" in the author's order.
	Mise []RecipeMiseItem `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
}

// RecipeBase is a light recipe view for the list. NeedsPrep is computed in the query (EXISTS on prep steps
// that aren't optional).
type RecipeBase struct {
	ID         uint    `gorm:"primaryKey;autoIncrement"`
	Name       string  `gorm:"type:varchar(255);not null;index:ix_recipes_name"`
	Tagline    *string `gorm:"type:varchar(500)"`
	TimeMin    int
	TimeMax    *int
	Difficulty *int
	Status     string `gorm:"type:varchar(16);not null"`
	// Portion, for the size in the card meta line and whether kcal is per piece.
	Servings    int
	PortionMode string
	PieceUnitID *uint
	PieceUnit   *Unit             `gorm:"foreignKey:PieceUnitID;references:ID"`
	PieceSizes  []RecipePieceSize `gorm:"foreignKey:RecipeID;references:ID"`
	FormShape   *string
	FormDCm     *int
	FormACm     *int
	FormBCm     *int
	FormPieces  *int
	NeedsPrep   bool             `gorm:"->;-:migration"`
	Nutrition   *RecipeNutrition `gorm:"->;-:migration"`
	Photo       *RecipePhoto     `gorm:"foreignKey:RecipeID;references:ID"`
	Taxonomy    []RecipeTaxonomy `gorm:"foreignKey:RecipeID;references:ID"`
}

func (Recipe) TableName() string     { return "recipes" }
func (RecipeBase) TableName() string { return "recipes" }

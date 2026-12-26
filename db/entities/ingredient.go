package entities

type Ingredient struct {
	ID       uint        `gorm:"primaryKey;autoIncrement"`
	ParentID *uint       `gorm:"index:ix_ingredients_parent;uniqueIndex:ux_ingredients_parent_name"`
	Parent   *Ingredient `gorm:"foreignKey:ParentID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL"`

	Name   string         `gorm:"not null;uniqueIndex:ux_ingredients_parent_name"`
	TypeID uint           `gorm:"not null;index:ix_ingredients_type"`
	Type   IngredientType `gorm:"foreignKey:TypeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:RESTRICT"`

	// What sets it apart and what it's for, in one sentence; nil = none. The published card's summary wins over it.
	Summary *string `gorm:"type:varchar(160);check:chk_ingredients_summary_blank,summary IS NULL OR btrim(summary) <> ''"`

	SkipShopping bool `gorm:"not null;default:false"`

	// Macros per 100 g, approximate (brands differ). *Min nil = no own data (inherited from sub-ingredients),
	// *Max nil = single value.
	KcalMin    *float64 `gorm:"type:numeric"`
	KcalMax    *float64 `gorm:"type:numeric"`
	ProteinMin *float64 `gorm:"type:numeric"`
	ProteinMax *float64 `gorm:"type:numeric"`
	FatMin     *float64 `gorm:"type:numeric"`
	FatMax     *float64 `gorm:"type:numeric"`
	CarbsMin   *float64 `gorm:"type:numeric"`
	CarbsMax   *float64 `gorm:"type:numeric"`
	FiberMin   *float64 `gorm:"type:numeric"`
	FiberMax   *float64 `gorm:"type:numeric"`

	// Own traits (package traits); nil = inherited from the parent, or unknown at the root.
	// Origin: "unknown", "none" (checked, nothing from the list: salt, water) or codes joined with commas ("dairy,eggs").
	Origin       *string `gorm:"type:varchar(64)"`
	AnimalRennet *string `gorm:"type:varchar(16);check:chk_ingredients_rennet,animal_rennet IN ('yes', 'no', 'unknown')"`
	Lactose      *string `gorm:"type:varchar(16);check:chk_ingredients_lactose,lactose IN ('yes', 'traces', 'no', 'unknown')"`

	Allergens   []IngredientAllergen       `gorm:"foreignKey:IngredientID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	Stats       []IngredientStat           `gorm:"foreignKey:IngredientID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	Conversions []IngredientUnitConversion `gorm:"foreignKey:IngredientID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`

	// Named sizes of one piece, in the author's order; none = the hint uses the "sztuka" conversion alone.
	PieceSizes []IngredientPieceSize `gorm:"foreignKey:IngredientID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`

	Image Image `gorm:"polymorphic:Ref;polymorphicValue:ingredient"`
}

func (Ingredient) TableName() string { return "ingredients" }

func (i *Ingredient) macroFields(key string) (min, max **float64) {
	switch key {
	case "kcal":
		return &i.KcalMin, &i.KcalMax
	case "protein":
		return &i.ProteinMin, &i.ProteinMax
	case "fat":
		return &i.FatMin, &i.FatMax
	case "carbs":
		return &i.CarbsMin, &i.CarbsMax
	case "fiber":
		return &i.FiberMin, &i.FiberMax
	}
	return nil, nil
}

func (i Ingredient) MacroOf(key string) *MacroRange {
	min, max := i.macroFields(key)
	if min == nil || *min == nil {
		return nil
	}
	return &MacroRange{Min: **min, Max: *max}
}

// SetMacro sets (r != nil) or clears (r == nil) the min/max pair.
func (i *Ingredient) SetMacro(key string, r *MacroRange) {
	min, max := i.macroFields(key)
	if min == nil {
		return
	}
	if r == nil {
		*min, *max = nil, nil
		return
	}
	v := r.Min
	*min, *max = &v, r.Max
}

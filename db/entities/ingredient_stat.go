package entities

import "slices"

// StatFat is taken from the macros where the ingredient has them; an own value only fills the gap.
const StatFat = "fat"

// Stat is one trait of a dish that ingredients add up to ("Statystyki dania"). Max guards against a wrong unit.
type Stat struct {
	Code string
	Max  float64
}

// Stats in display order. Units, per 100 g of the ingredient as it is weighed:
// heat — Scoville units (SHU, fresh weight), salt — g of salt, acid — g of acids, smoke — points, smoked bacon = 10,
// sweet — g of sugars as sweet as sucrose, umami — mg of free glutamate (with nucleotides), fat — g.
var Stats = []Stat{
	{"heat", 16_000_000},
	{"salt", 100},
	{"acid", 100},
	{"smoke", 1000},
	{"sweet", 100_000}, // sweeteners
	{"umami", 100_000},
	{StatFat, 100},
}

func StatByCode(code string) (Stat, bool) {
	i := slices.IndexFunc(Stats, func(s Stat) bool { return s.Code == code })
	if i < 0 {
		return Stat{}, false
	}
	return Stats[i], true
}

// IngredientStat is the ingredient's own strength of one stat. No row = inherited from the parent (or unknown at the
// root), a nil value = own "unknown". Zero is a value: checked, there is none.
type IngredientStat struct {
	IngredientID uint     `gorm:"not null;primaryKey"`
	Code         string   `gorm:"type:varchar(16);not null;primaryKey"`
	Value        *float64 `gorm:"type:numeric;check:chk_ingredient_stats_value,value >= 0"`
}

func (IngredientStat) TableName() string { return "ingredient_stats" }

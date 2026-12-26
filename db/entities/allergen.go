package entities

type Allergen struct {
	Code  string
	Label string
}

// Allergens: the 14 EU allergens (Regulation 1169/2011). Fixed list, in display order.
var Allergens = []Allergen{
	{"gluten", "gluten"},
	{"milk", "mleko"},
	{"eggs", "jaja"},
	{"fish", "ryby"},
	{"crustaceans", "skorupiaki"},
	{"molluscs", "mięczaki"},
	{"peanuts", "orzeszki ziemne"},
	{"nuts", "orzechy"},
	{"soy", "soja"},
	{"celery", "seler"},
	{"mustard", "gorczyca"},
	{"sesame", "sezam"},
	{"sulphites", "siarczyny"},
	{"lupin", "łubin"},
}

func IsAllergenCode(code string) bool {
	for _, a := range Allergens {
		if a.Code == code {
			return true
		}
	}
	return false
}

// Allergen states. A code without an own state is inherited from the parent; without a parent it is unknown.
const (
	AllergenContains = "contains"
	AllergenMay      = "may" // depends on the producer
	AllergenNo       = "no"
	AllergenUnknown  = "unknown"
)

// IngredientAllergen is the ingredient's own state of one allergen. No row = inherited (or unknown at the root),
// never "doesn't contain". Rows from before the states existed all mean "contains", hence the default.
type IngredientAllergen struct {
	IngredientID uint   `gorm:"not null;primaryKey"`
	Code         string `gorm:"type:varchar(16);not null;primaryKey"`
	State        string `gorm:"type:varchar(16);not null;default:contains;check:chk_ingredient_allergens_state,state IN ('contains', 'may', 'no', 'unknown')"`
}

func (IngredientAllergen) TableName() string { return "ingredient_allergens" }

package entities

// Relation of a source to the recipe: what the reader is told in the header and which group lists it.
const (
	SourceBasedOn     = "based_on"    // practically the same recipe, with small changes (the default)
	SourceInspiration = "inspiration" // an idea, a technique or a flavour pairing; the recipe is our own
)

// RecipeSource is one entry of the recipe's sources (a video, a blog, a book, a person).
// The kind (YouTube, Instagram/TikTok, web, none) isn't stored: the page derives it from the URL.
// Deleting the recipe deletes its sources.
type RecipeSource struct {
	RecipeID  uint `gorm:"not null;primaryKey"`
	SortOrder int  `gorm:"not null;primaryKey"`

	Name     string  `gorm:"type:varchar(200);not null"`
	URL      *string `gorm:"column:url;type:varchar(2048)"` // http:// or https:// only; nil = no link
	Note     *string `gorm:"type:varchar(80)"`              // what the recipe took from it; nil = none
	Relation string  `gorm:"type:varchar(16);not null;default:'based_on';check:chk_recipe_sources_relation,relation IN ('based_on','inspiration')"`
}

func (RecipeSource) TableName() string { return "recipe_sources" }

// RelationOrDefault is Relation with the column default for a row not saved yet.
func (s RecipeSource) RelationOrDefault() string {
	if s.Relation == "" {
		return SourceBasedOn
	}
	return s.Relation
}

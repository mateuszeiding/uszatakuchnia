package entities

// RecipeSource is one entry of the recipe's "Na podstawie" list (a video, a blog, a book, a person).
// The kind (YouTube, Instagram/TikTok, web, none) isn't stored: the page derives it from the URL.
// Deleting the recipe deletes its sources.
type RecipeSource struct {
	RecipeID  uint `gorm:"not null;primaryKey"`
	SortOrder int  `gorm:"not null;primaryKey"`

	Name string  `gorm:"type:varchar(200);not null"`
	URL  *string `gorm:"column:url;type:varchar(2048)"` // http:// or https:// only; nil = no link
	Note *string `gorm:"type:varchar(80)"`              // what the recipe took from it; nil = none
}

func (RecipeSource) TableName() string { return "recipe_sources" }

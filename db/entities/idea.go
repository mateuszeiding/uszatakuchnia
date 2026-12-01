package entities

import "time"

const (
	IdeaTodo = "todo"
	IdeaDone = "done"
)

const MaxIdeaTitleLen = 120

// Idea is the owner's note of something to cook, practise or buy to try (admin → Pomysły). Owner only, never public.
// Deleting the linked recipe keeps the idea and clears the link (ON DELETE SET NULL, migration 0015).
type Idea struct {
	ID        uint   `gorm:"primaryKey;autoIncrement"`
	Title     string `gorm:"type:varchar(120);not null"`
	Notes     string `gorm:"type:text;not null;default:''"`
	Status    string `gorm:"type:varchar(8);not null;default:'todo'"`
	DoneAt    *time.Time
	RecipeID  *uint     `gorm:"index:ix_ideas_recipe"`
	Recipe    *Recipe   `gorm:"foreignKey:RecipeID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL"`
	CreatedAt time.Time `gorm:"not null;index:ix_ideas_created"`
	UpdatedAt time.Time `gorm:"not null"`
}

func (Idea) TableName() string { return "ideas" }

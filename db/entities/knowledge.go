package entities

import "time"

// Knowledge base (public cards under /wiedza): topic → optional group → card. Indexes and CHECKs that GORM tags
// can't express are in migration 0016.

const (
	KnowledgeDraft     = "draft"
	KnowledgePublished = "published"
)

// Name is unique case-insensitively (ux_knowledge_topics_name_lower).
type KnowledgeTopic struct {
	ID   uint   `gorm:"primaryKey;autoIncrement"`
	Name string `gorm:"type:varchar(60);not null"`
	Slug string `gorm:"type:varchar(140);not null;uniqueIndex:ux_knowledge_topics_slug"`
	Sort int    `gorm:"not null"`

	Groups []KnowledgeGroup `gorm:"foreignKey:TopicID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
}

func (KnowledgeTopic) TableName() string { return "knowledge_topics" }

// Name is unique within the topic, case-insensitively (ux_knowledge_groups_topic_name_lower).
type KnowledgeGroup struct {
	ID      uint   `gorm:"primaryKey;autoIncrement"`
	TopicID uint   `gorm:"not null"`
	Name    string `gorm:"type:varchar(60);not null"`
	Sort    int    `gorm:"not null"`
}

func (KnowledgeGroup) TableName() string { return "knowledge_groups" }

type KnowledgeCard struct {
	ID      uint            `gorm:"primaryKey;autoIncrement"`
	TopicID uint            `gorm:"not null;index:ix_knowledge_cards_topic"`
	Topic   KnowledgeTopic  `gorm:"foreignKey:TopicID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:RESTRICT"`
	GroupID *uint           `gorm:"index:ix_knowledge_cards_group"` // nil = outside groups
	Group   *KnowledgeGroup `gorm:"foreignKey:GroupID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL"`
	Name    string          `gorm:"type:varchar(120);not null"`
	Slug    string          `gorm:"type:varchar(140);not null;uniqueIndex:ux_knowledge_cards_slug"`
	Summary string          `gorm:"type:varchar(160);not null"` // the list, the popover and the page lead
	Body    *string         `gorm:"type:text"`                  // paragraphs separated by a blank line; nil = none
	// A photo from the photos table, as in RecipePhoto (/api/photos/<id>); the alt text is required with it.
	ImageURL *string `gorm:"type:varchar(255)"`
	ImageAlt *string `gorm:"type:varchar(255)"`
	// The ingredient whose name in recipes leads to this card; one ingredient = one card.
	IngredientID *uint       `gorm:"uniqueIndex:ux_knowledge_cards_ingredient"`
	Ingredient   *Ingredient `gorm:"foreignKey:IngredientID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL"`
	Status       string      `gorm:"type:varchar(16);not null"`
	PublishedAt  *time.Time  // first publication; going back to a draft keeps it
	CreatedAt    time.Time   `gorm:"not null"`
	UpdatedAt    time.Time   `gorm:"not null"`

	Aliases []KnowledgeCardAlias `gorm:"foreignKey:CardID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
	Facts   []KnowledgeCardFact  `gorm:"foreignKey:CardID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE"`
}

func (KnowledgeCard) TableName() string { return "knowledge_cards" }

// KnowledgeCardAlias: "also known as", unique within the card case-insensitively (ux_knowledge_card_aliases_lower).
type KnowledgeCardAlias struct {
	CardID uint   `gorm:"not null;primaryKey;autoIncrement:false"`
	Sort   int    `gorm:"not null;primaryKey;autoIncrement:false"`
	Alias  string `gorm:"type:varchar(80);not null"`
}

func (KnowledgeCardAlias) TableName() string { return "knowledge_card_aliases" }

type KnowledgeCardFact struct {
	CardID uint    `gorm:"not null;primaryKey;autoIncrement:false"`
	Sort   int     `gorm:"not null;primaryKey;autoIncrement:false"`
	Name   string  `gorm:"type:varchar(60);not null"`
	Value  string  `gorm:"type:varchar(120);not null"`
	Note   *string `gorm:"type:varchar(120)"`
}

func (KnowledgeCardFact) TableName() string { return "knowledge_card_facts" }

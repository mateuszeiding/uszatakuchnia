package dtos

type GlossaryTermDto struct {
	ID          uint   `json:"id"`
	Name        string `json:"name"`
	Explanation string `json:"explanation"`
	// The published card behind "Więcej"; nil = none (or a draft).
	Card *KnowledgeCardRefDto `json:"card"`
	// The linked card's id, drafts too; owner only.
	CardID *uint `json:"cardId,omitempty"`
	// Recipes (drafts too) that mark the term; owner only, nil for everyone else.
	UsedIn *int `json:"usedIn,omitempty"`
}

type UpsertGlossaryTermRequest struct {
	Name        string `json:"name"`
	Explanation string `json:"explanation"`
	// Missing = unchanged, null = no card.
	CardID Optional[uint] `json:"cardId"`
}

type GlossaryUsageDto struct {
	ID     uint   `json:"id"`
	Name   string `json:"name"`
	Status string `json:"status"`
}

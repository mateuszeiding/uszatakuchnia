package dtos

// RecipeMiseDto is one "mise en place" preparation in the author's order.
type RecipeMiseDto struct {
	Key  string `json:"key"`
	Text string `json:"text"`
	// How to prepare it, briefly; null = Text is a whole sentence.
	How *string `json:"how"`
	// Number of the step that needs it; null = step 1.
	BeforeStep *int `json:"beforeStep"`
	// "start" | "later" | "fresh"; null = worked out from the step times.
	When *string `json:"when"`
}

type UpsertMiseRequest struct {
	// Stable key ([a-z0-9-], up to 32); empty = the server picks one. Keep it on a round trip, or readers lose
	// the ticks on this item.
	Key string `json:"key"`
	// 1–500 characters, ingredient refs as in a step.
	Text string `json:"text"`
	// Up to 40 characters, no refs; null or blank = none. Missing = what the item with this key already has.
	How Optional[string] `json:"how"`
	// Step number from the same request; nil = step 1. A number without a step only blocks publishing
	// (the form sends 0 for a removed step).
	BeforeStep *int `json:"beforeStep"`
	// "start" | "later" | "fresh" | null (worked out); anything else = 422. Missing = as with How.
	When Optional[string] `json:"when"`
}

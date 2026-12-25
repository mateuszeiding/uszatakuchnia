package dtos

// RecipeMiseDto is one "mise en place" preparation in the author's order.
type RecipeMiseDto struct {
	Key  string `json:"key"`
	Text string `json:"text"`
	// Number of the step it's done before; null = at the start.
	BeforeStep *int `json:"beforeStep"`
}

type UpsertMiseRequest struct {
	// Stable key ([a-z0-9-], up to 32); empty = the server picks one. Keep it on a round trip, or readers lose
	// the ticks on this item.
	Key string `json:"key"`
	// 1–500 characters, ingredient refs as in a step.
	Text string `json:"text"`
	// Step number from the same request; nil = at the start. A number without a step only blocks publishing
	// (the form sends 0 for a removed step).
	BeforeStep *int `json:"beforeStep"`
}

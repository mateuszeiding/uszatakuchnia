package dtos

type RecipeStepDto struct {
	StepNo   int      `json:"stepNo"`
	Section  *string  `json:"section,omitempty"`
	Text     string   `json:"text"`
	Prep     bool     `json:"prep"`
	PrepLead *string  `json:"prepLead,omitempty"`
	Optional bool     `json:"optional"`
	// Minutes; null = not given, 0 = a moment. TimeMax only for a range.
	TimeMin *int     `json:"timeMin"`
	TimeMax *int     `json:"timeMax"`
	Hints   []string `json:"hints"`
}

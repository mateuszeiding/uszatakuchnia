package dtos

type RecipeEquipmentDto struct {
	EquipmentID uint    `json:"equipmentId"`
	Name        string  `json:"name"`
	Spec        *string `json:"spec"`
	Optional    bool    `json:"optional"`
	// Litres for the base portion; nil = no capacity.
	CapacityL *float64 `json:"capacityL"`
}

type EquipmentDto struct {
	ID     uint   `json:"id"`
	Name   string `json:"name"`
	UsedIn int    `json:"usedIn"`
}

type UpsertEquipmentRequest struct {
	EquipmentId uint    `json:"equipmentId"`
	Spec        *string `json:"spec"`
	Optional    bool    `json:"optional"`
	// Litres for the base portion (> 0, up to MaxCapacityL); nil / missing = no capacity.
	CapacityL *float64 `json:"capacityL"`
}

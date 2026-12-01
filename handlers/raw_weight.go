package handlers

import (
	"encoding/json"
	"net/http"

	"uszatakuchnia/db"
	"uszatakuchnia/dtos"
	resp "uszatakuchnia/http"
	"uszatakuchnia/services"
)

// RecipeRawWeight: POST /api/recipes/raw-weight {ingredients: [...]} — the raw ingredients in grams for the
// "Z surowych składników" hint next to the portion weight in the form. A read, but POST because the form sends
// its unsaved rows; like every POST it is owner only (resp.Begin).
func RecipeRawWeight(w http.ResponseWriter, r *http.Request) {
	var req dtos.RawWeightRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	ix, err := services.LoadNutritionIndex(db.DB())
	if err != nil {
		resp.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	resp.JSON(w, http.StatusOK, ix.RawWeight(req.Ingredients))
}

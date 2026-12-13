package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"uszatakuchnia/db"
	"uszatakuchnia/db/entities"
	"uszatakuchnia/db/mappers"
	resp "uszatakuchnia/http"
	"uszatakuchnia/services"

	"gorm.io/gorm"
)

// ─── Units (admin → Classification → Units) ─────────────────
//
//	POST   /api/taxonomy/units                    {name, forms, noQty}
//	PUT    /api/taxonomy/units/{id}               {name, forms, noQty}
//	DELETE /api/taxonomy/units/{id}?moveTo=<id>   recipe ingredients get moveTo (none = no unit)

type unitRequest struct {
	Name  string   `json:"name"`
	Forms []string `json:"forms"` // [1, 2–4, 5+] or empty = doesn't inflect
	NoQty bool     `json:"noQty"`
}

func UnitCreate(w http.ResponseWriter, r *http.Request) { saveUnit(w, r, 0) }

func UnitUpdate(w http.ResponseWriter, r *http.Request) { saveUnit(w, r, pathID(r)) }

// saveUnit: id 0 = new unit (appended at the end), otherwise update the existing one.
func saveUnit(w http.ResponseWriter, r *http.Request, id uint) {
	var req unitRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		resp.Error(w, http.StatusBadRequest, "name is required")
		return
	}
	forms := make([]string, 0, 3)
	for _, f := range req.Forms {
		if f = strings.TrimSpace(f); f != "" {
			forms = append(forms, f)
		}
	}
	if len(forms) != 0 && len(forms) != 3 {
		resp.Error(w, http.StatusBadRequest, "forms must have 3 entries (1, 2–4, 5+) or be empty")
		return
	}

	conn := db.DB()
	var unit entities.Unit
	if id != 0 {
		if err := conn.First(&unit, id).Error; err != nil {
			resp.Error(w, http.StatusNotFound, "unit not found")
			return
		}
	} else {
		conn.Model(&entities.Unit{}).Select("COALESCE(MAX(sort_order), 0) + 1").Scan(&unit.SortOrder)
	}

	var dup int64
	conn.Model(&entities.Unit{}).Where("lower(name) = lower(?) AND id <> ?", name, unit.ID).Count(&dup)
	if dup > 0 {
		resp.Error(w, http.StatusConflict, "unit already exists")
		return
	}

	unit.Name = name
	unit.NoQty = req.NoQty
	unit.FormOne, unit.FormFew, unit.FormMany = nil, nil, nil
	if len(forms) == 3 {
		unit.FormOne, unit.FormFew, unit.FormMany = &forms[0], &forms[1], &forms[2]
	}
	if err := conn.Save(&unit).Error; err != nil {
		resp.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	status := http.StatusOK
	if id == 0 {
		status = http.StatusCreated
	}
	resp.JSON(w, status, mappers.MapUnitToDto(unit))
}

func UnitDelete(w http.ResponseWriter, r *http.Request) {
	conn := db.DB()
	var unit entities.Unit
	if err := conn.First(&unit, pathID(r)).Error; err != nil {
		resp.Error(w, http.StatusNotFound, "unit not found")
		return
	}

	var moveTo *uint
	var target entities.Unit
	if s := r.URL.Query().Get("moveTo"); s != "" {
		n, err := strconv.ParseUint(s, 10, 64)
		if err != nil || uint(n) == unit.ID {
			resp.Error(w, http.StatusBadRequest, "invalid moveTo")
			return
		}
		if err := conn.First(&target, n).Error; err != nil {
			resp.Error(w, http.StatusBadRequest, "unknown moveTo unit")
			return
		}
		moveTo = &target.ID
	}

	var used, usedBySub, usedAsPiece int64
	conn.Model(&entities.RecipeIngredient{}).Where("unit_id = ?", unit.ID).Count(&used)
	conn.Model(&entities.RecipeIngredientSubstitute{}).Where("unit_id = ?", unit.ID).Count(&usedBySub)
	conn.Model(&entities.Recipe{}).Where("piece_unit_id = ?", unit.ID).Count(&usedAsPiece)

	// A piece unit needs a replacement that inflects (placek / placki / placków): without one, or with "g",
	// published "sized" recipes would be left failing validation on their next save (owner's decision 22.11).
	if usedAsPiece > 0 && moveTo == nil {
		resp.Error(w, http.StatusBadRequest, "Jednostka jest nazwą sztuki w przepisach — wybierz, na co ją przenieść.")
		return
	}
	if usedAsPiece > 0 && !services.IsPieceUnit(target) {
		resp.Error(w, http.StatusBadRequest,
			fmt.Sprintf("„%s” jest nazwą sztuki w przepisach — przenieś ją na jednostkę z odmianą (np. placek / placki / placków)", unit.Name))
		return
	}

	if err := conn.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&entities.RecipeIngredient{}).Where("unit_id = ?", unit.ID).
			Update("unit_id", moveTo).Error; err != nil {
			return err
		}
		if err := tx.Model(&entities.Recipe{}).Where("piece_unit_id = ?", unit.ID).
			Update("piece_unit_id", moveTo).Error; err != nil {
			return err
		}
		// a substitute's amount is quantity and unit together: without a target unit it goes back to "like the row"
		subs := tx.Model(&entities.RecipeIngredientSubstitute{}).Where("unit_id = ?", unit.ID)
		if moveTo != nil {
			subs = subs.Update("unit_id", moveTo)
		} else {
			subs = subs.Updates(map[string]any{"quantity": nil, "unit_id": nil})
		}
		if err := subs.Error; err != nil {
			return err
		}
		return tx.Delete(&entities.Unit{}, unit.ID).Error
	}); err != nil {
		resp.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	resp.JSON(w, http.StatusOK, map[string]any{"deleted": unit.ID, "moved": used + usedBySub + usedAsPiece})
}

// ─── Equipment (admin → Classification → Equipment) ─────────────────
//
//	POST   /api/taxonomy/equipment                       {name}
//	PUT    /api/taxonomy/equipment/{id}                  {name}
//	DELETE /api/taxonomy/equipment/{id}?replaceWith=<id>  recipes get other equipment (details stay)
//	DELETE /api/taxonomy/equipment/{id}?removeFromRecipes=true

func EquipmentCreate(w http.ResponseWriter, r *http.Request) { saveEquipment(w, r, 0) }

func EquipmentUpdate(w http.ResponseWriter, r *http.Request) { saveEquipment(w, r, pathID(r)) }

func saveEquipment(w http.ResponseWriter, r *http.Request, id uint) {
	var req struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	e, err := services.SaveEquipment(db.DB(), id, req.Name)
	switch {
	case errors.Is(err, services.ErrEquipmentNotFound):
		resp.Error(w, http.StatusNotFound, err.Error())
	case errors.Is(err, services.ErrEquipmentTaken):
		resp.Error(w, http.StatusConflict, err.Error())
	case err != nil:
		resp.Error(w, http.StatusBadRequest, err.Error())
	default:
		status := http.StatusOK
		if id == 0 {
			status = http.StatusCreated
		}
		resp.JSON(w, status, mappers.MapEquipmentToDto(e))
	}
}

func EquipmentDelete(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	id := pathID(r)
	replaceWith, _ := strconv.ParseUint(q.Get("replaceWith"), 10, 64)
	used, err := services.DeleteEquipment(db.DB(), id, uint(replaceWith), q.Get("removeFromRecipes") == "true")
	switch {
	case errors.Is(err, services.ErrEquipmentNotFound):
		resp.Error(w, http.StatusNotFound, err.Error())
	case errors.Is(err, services.ErrEquipmentInUse):
		resp.JSON(w, http.StatusConflict, map[string]any{"error": err.Error(), "usedIn": used})
	case errors.Is(err, services.ErrEquipmentReplace):
		resp.Error(w, http.StatusBadRequest, err.Error())
	case err != nil:
		resp.Error(w, http.StatusInternalServerError, err.Error())
	default:
		resp.JSON(w, http.StatusOK, map[string]any{"deleted": id, "recipes": used})
	}
}

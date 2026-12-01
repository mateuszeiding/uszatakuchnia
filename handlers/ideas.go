package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"uszatakuchnia/db"
	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
	resp "uszatakuchnia/http"
	"uszatakuchnia/services"
)

// ─── Ideas (admin → Pomysły; the owner's list, never public) ─────────────────
//
//	GET    /api/ideas                 owner
//	POST   /api/ideas                 {title}
//	GET    /api/ideas/{id}            owner
//	PATCH  /api/ideas/{id}            {title?, notes?, status?, recipeId?: id | null}
//	DELETE /api/ideas/{id}
//	POST   /api/ideas/{id}/draft      a recipe draft named after the idea, linked to it
//
// Writes pass the owner gate in resp.Begin; unlike other reads these aren't public, so they check it here.

func IdeaList(w http.ResponseWriter, r *http.Request) {
	if !resp.IsOwner(r) {
		resp.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	list, err := services.ListIdeas(db.DB())
	if err != nil {
		resp.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]dtos.IdeaDto, 0, len(list))
	for _, i := range list {
		out = append(out, services.IdeaToDto(i))
	}
	resp.JSON(w, http.StatusOK, out)
}

func IdeaGet(w http.ResponseWriter, r *http.Request) {
	if !resp.IsOwner(r) {
		resp.Error(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	i, err := services.GetIdea(db.DB(), pathID(r))
	ideaResult(w, http.StatusOK, i, nil, err)
}

func IdeaCreate(w http.ResponseWriter, r *http.Request) {
	var req dtos.CreateIdeaRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	i, fields, err := services.CreateIdea(db.DB(), req)
	ideaResult(w, http.StatusCreated, i, fields, err)
}

func IdeaPatch(w http.ResponseWriter, r *http.Request) {
	var req dtos.PatchIdeaRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	i, fields, err := services.PatchIdea(db.DB(), pathID(r), req, time.Now())
	ideaResult(w, http.StatusOK, i, fields, err)
}

func IdeaDraft(w http.ResponseWriter, r *http.Request) {
	i, err := services.IdeaDraft(db.DB(), pathID(r))
	ideaResult(w, http.StatusCreated, i, nil, err)
}

func IdeaDelete(w http.ResponseWriter, r *http.Request) {
	id := pathID(r)
	switch err := services.DeleteIdea(db.DB(), id); {
	case errors.Is(err, services.ErrIdeaNotFound):
		resp.Error(w, http.StatusNotFound, err.Error())
	case err != nil:
		resp.Error(w, http.StatusInternalServerError, err.Error())
	default:
		resp.JSON(w, http.StatusOK, map[string]any{"deleted": id})
	}
}

func ideaResult(w http.ResponseWriter, ok int, i entities.Idea, fields []dtos.FieldError, err error) {
	switch {
	case errors.Is(err, services.ErrIdeaNotFound):
		resp.Error(w, http.StatusNotFound, err.Error())
	case errors.Is(err, services.ErrIdeaInvalid):
		resp.JSON(w, http.StatusUnprocessableEntity, map[string]any{"error": err.Error(), "fields": fields})
	case errors.Is(err, services.ErrIdeaLinked):
		resp.Error(w, http.StatusConflict, err.Error())
	case err != nil:
		resp.Error(w, http.StatusInternalServerError, err.Error())
	default:
		resp.JSON(w, ok, services.IdeaToDto(i))
	}
}

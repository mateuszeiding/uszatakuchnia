package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"uszatakuchnia/db"
	"uszatakuchnia/dtos"
	resp "uszatakuchnia/http"
	"uszatakuchnia/services"
)

// ─── Knowledge base (/wiedza; admin → Wiedza) ─────────────────
//
//	GET    /api/knowledge                          published cards; ?admin=true (owner) adds drafts and links
//	GET    /api/knowledge/{slug}                   card + tree + similar + recipes; a draft is 404 for readers;
//	                                               ?recipe=<id>&ingredient=<id>: opened from that recipe's row
//	GET    /api/knowledge/varieties                sub-ingredients without a card, below a published one
//	GET    /api/knowledge/cards/{id}               the same by id, owner (form)
//	POST   /api/knowledge/cards                    no status = draft
//	PUT    /api/knowledge/cards/{id}               a missing field = unchanged, null = cleared
//	DELETE /api/knowledge/cards/{id}
//	GET    /api/knowledge/topics                   owner: topics, groups, card counts
//	POST   /api/knowledge/topics                   {name, slug?, sort?}; PUT /{id} the same
//	DELETE /api/knowledge/topics/{id}              409 while it has cards
//	GET    /api/knowledge/topics/{id}/fact-names   owner: form suggestions; ?ingredient=<id>: siblings' names first
//	POST   /api/knowledge/groups                   {topicId, name, sort?}; PUT /{id} {name?, sort?}
//	DELETE /api/knowledge/groups/{id}?moveTo=<id>  or ?ungroup=true: the cards stay without a group

// knowledgeResult answers with body, or with the error the services returned.
func knowledgeResult(w http.ResponseWriter, status int, body any, fields []dtos.FieldError, err error) {
	switch {
	case err == nil:
		resp.JSON(w, status, body)
	case errors.Is(err, services.ErrKnowledgeNotFound):
		resp.Error(w, http.StatusNotFound, err.Error())
	case errors.Is(err, services.ErrKnowledgeInvalid):
		resp.JSON(w, http.StatusUnprocessableEntity, map[string]any{"error": err.Error(), "fields": fields})
	case errors.Is(err, services.ErrKnowledgeTaken):
		resp.JSON(w, http.StatusConflict, map[string]any{"error": err.Error(), "fields": fields})
	case errors.Is(err, services.ErrKnowledgeMoveTo):
		resp.Error(w, http.StatusBadRequest, err.Error())
	default:
		resp.Error(w, http.StatusInternalServerError, err.Error())
	}
}

func createdOr200(id uint) int {
	if id == 0 {
		return http.StatusCreated
	}
	return http.StatusOK
}

func KnowledgeList(w http.ResponseWriter, r *http.Request) {
	admin := r.URL.Query().Get("admin") == "true"
	if admin && !resp.RequireOwner(w, r) {
		return
	}
	list, err := services.ListKnowledgeCards(db.DB(), admin)
	knowledgeResult(w, http.StatusOK, list, nil, err)
}

func KnowledgeGet(w http.ResponseWriter, r *http.Request) {
	card, err := services.GetKnowledgeCard(db.DB(), 0, r.PathValue("slug"), resp.IsOwner(r),
		services.KnowledgeOrigin{RecipeID: queryID(r, "recipe"), IngredientID: queryID(r, "ingredient")})
	knowledgeResult(w, http.StatusOK, card, nil, err)
}

// KnowledgeVarieties is public: ingredient names below published cards, for the search on the knowledge page.
func KnowledgeVarieties(w http.ResponseWriter, r *http.Request) {
	list, err := services.ListKnowledgeVarieties(db.DB())
	knowledgeResult(w, http.StatusOK, list, nil, err)
}

func KnowledgeCardByID(w http.ResponseWriter, r *http.Request) {
	if !resp.RequireOwner(w, r) {
		return
	}
	card, err := services.GetKnowledgeCard(db.DB(), pathID(r), "", true, services.KnowledgeOrigin{})
	knowledgeResult(w, http.StatusOK, card, nil, err)
}

func KnowledgeCardCreate(w http.ResponseWriter, r *http.Request) { saveKnowledgeCard(w, r, 0) }

func KnowledgeCardUpdate(w http.ResponseWriter, r *http.Request) { saveKnowledgeCard(w, r, pathID(r)) }

func saveKnowledgeCard(w http.ResponseWriter, r *http.Request, id uint) {
	var req dtos.UpsertKnowledgeCardRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	conn := db.DB()
	saved, fields, err := services.SaveKnowledgeCard(conn, id, req)
	if err != nil {
		knowledgeResult(w, 0, nil, fields, err)
		return
	}
	card, err := services.GetKnowledgeCard(conn, saved, "", true, services.KnowledgeOrigin{})
	knowledgeResult(w, createdOr200(id), card, nil, err)
}

func KnowledgeCardDelete(w http.ResponseWriter, r *http.Request) {
	id := pathID(r)
	err := services.DeleteKnowledgeCard(db.DB(), id)
	knowledgeResult(w, http.StatusOK, map[string]any{"deleted": id}, nil, err)
}

// ─── Topics and groups ───

func KnowledgeTopicList(w http.ResponseWriter, r *http.Request) {
	if !resp.RequireOwner(w, r) {
		return
	}
	list, err := services.ListKnowledgeTopics(db.DB())
	knowledgeResult(w, http.StatusOK, list, nil, err)
}

func KnowledgeTopicCreate(w http.ResponseWriter, r *http.Request) { saveKnowledgeTopic(w, r, 0) }

func KnowledgeTopicUpdate(w http.ResponseWriter, r *http.Request) {
	saveKnowledgeTopic(w, r, pathID(r))
}

func saveKnowledgeTopic(w http.ResponseWriter, r *http.Request, id uint) {
	var req dtos.UpsertKnowledgeTopicRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	t, fields, err := services.SaveKnowledgeTopic(db.DB(), id, req)
	knowledgeResult(w, createdOr200(id), dtos.KnowledgeTopicRefDto{ID: t.ID, Name: t.Name, Slug: t.Slug, Sort: t.Sort}, fields, err)
}

func KnowledgeTopicDelete(w http.ResponseWriter, r *http.Request) {
	id := pathID(r)
	used, err := services.DeleteKnowledgeTopic(db.DB(), id)
	if errors.Is(err, services.ErrKnowledgeInUse) {
		resp.JSON(w, http.StatusConflict, map[string]any{"error": err.Error(), "usedIn": used})
		return
	}
	knowledgeResult(w, http.StatusOK, map[string]any{"deleted": id}, nil, err)
}

func KnowledgeFactNames(w http.ResponseWriter, r *http.Request) {
	if !resp.RequireOwner(w, r) {
		return
	}
	list, err := services.KnowledgeFactNames(db.DB(), pathID(r), queryID(r, "ingredient"))
	knowledgeResult(w, http.StatusOK, list, nil, err)
}

func KnowledgeGroupCreate(w http.ResponseWriter, r *http.Request) { saveKnowledgeGroup(w, r, 0) }

func KnowledgeGroupUpdate(w http.ResponseWriter, r *http.Request) {
	saveKnowledgeGroup(w, r, pathID(r))
}

func saveKnowledgeGroup(w http.ResponseWriter, r *http.Request, id uint) {
	var req dtos.UpsertKnowledgeGroupRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		resp.Error(w, http.StatusBadRequest, "invalid body")
		return
	}
	g, fields, err := services.SaveKnowledgeGroup(db.DB(), id, req)
	knowledgeResult(w, createdOr200(id), dtos.KnowledgeGroupRefDto{ID: g.ID, Name: g.Name, Sort: g.Sort}, fields, err)
}

func KnowledgeGroupDelete(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	id := pathID(r)
	moveTo, _ := strconv.ParseUint(q.Get("moveTo"), 10, 32)
	used, err := services.DeleteKnowledgeGroup(db.DB(), id, uint(moveTo), q.Get("ungroup") == "true")
	if errors.Is(err, services.ErrKnowledgeInUse) {
		resp.JSON(w, http.StatusConflict, map[string]any{"error": err.Error(), "usedIn": used})
		return
	}
	knowledgeResult(w, http.StatusOK, map[string]any{"deleted": id, "cards": used}, nil, err)
}

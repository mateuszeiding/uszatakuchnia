package router

import (
	"net/http"

	h "uszatakuchnia/handlers"
)

// Routes is the whole API (+ link-preview bot pages at the end). A new endpoint = a new line here (vercel.json
// sends all of /api/* to one function, so nothing else is needed). Writes (anything but GET) require the owner:
// resp.Begin in api/index.go enforces it, and router_test.go checks every route in this table.
var Routes = []Route{
	// Recipes
	{http.MethodGet, "/api/recipes/list", h.RecipeList}, // ?admin=true also returns drafts (owner)
	{http.MethodPost, "/api/recipes", h.RecipeCreate},
	{http.MethodPost, "/api/recipes/raw-weight", h.RecipeRawWeight}, // form hint, owner
	{http.MethodGet, "/api/recipes/{id}", h.RecipeGet},              // draft: 404 for non-owners
	{http.MethodPut, "/api/recipes/{id}", h.RecipeUpdate},
	{http.MethodDelete, "/api/recipes/{id}", h.RecipeDelete},

	// Ingredients
	{http.MethodGet, "/api/ingredients/list", h.IngredientList},
	{http.MethodPost, "/api/ingredients", h.IngredientCreate},
	{http.MethodPut, "/api/ingredients/{id}", h.IngredientUpdate},
	{http.MethodPost, "/api/ingredients/{id}/varieties", h.IngredientAddVarieties}, // many sub-ingredients at once
	{http.MethodDelete, "/api/ingredients/{id}", h.IngredientDelete},
	{http.MethodGet, "/api/enums/ingredient", h.IngredientTypes},

	// Dictionaries (admin → Classification)
	{http.MethodGet, "/api/taxonomy/list", h.Dictionaries},
	{http.MethodPost, "/api/taxonomy/values", h.ValueCreate},
	{http.MethodPut, "/api/taxonomy/values/{id}", h.ValueUpdate},
	{http.MethodDelete, "/api/taxonomy/values/{id}", h.ValueDelete}, // ?moveTo=
	{http.MethodPost, "/api/taxonomy/units", h.UnitCreate},
	{http.MethodPut, "/api/taxonomy/units/{id}", h.UnitUpdate},
	{http.MethodDelete, "/api/taxonomy/units/{id}", h.UnitDelete}, // ?moveTo=
	{http.MethodPost, "/api/taxonomy/equipment", h.EquipmentCreate},
	{http.MethodPut, "/api/taxonomy/equipment/{id}", h.EquipmentUpdate},
	{http.MethodDelete, "/api/taxonomy/equipment/{id}", h.EquipmentDelete}, // ?replaceWith= | ?removeFromRecipes=true
	{http.MethodPost, "/api/taxonomy/challenge-formats", h.ChallengeFormatCreate},
	{http.MethodPut, "/api/taxonomy/challenge-formats/{id}", h.ChallengeFormatUpdate},
	{http.MethodDelete, "/api/taxonomy/challenge-formats/{id}", h.ChallengeFormatDelete}, // ?moveTo=

	// Challenges
	{http.MethodGet, "/api/challenges/list", h.ChallengeList},
	{http.MethodGet, "/api/challenges", h.ChallengeList}, // GET without an id = list
	{http.MethodPost, "/api/challenges", h.ChallengeCreate},
	{http.MethodGet, "/api/challenges/{id}", h.ChallengeGet},
	{http.MethodPut, "/api/challenges/{id}", h.ChallengeUpdate},
	{http.MethodDelete, "/api/challenges/{id}", h.ChallengeDelete},

	// Glossary (terms marked in steps and hints)
	{http.MethodGet, "/api/glossary", h.GlossaryList},
	{http.MethodPost, "/api/glossary", h.GlossaryCreate},
	{http.MethodPut, "/api/glossary/{id}", h.GlossaryUpdate},
	{http.MethodGet, "/api/glossary/{id}/usage", h.GlossaryUsage}, // owner
	{http.MethodDelete, "/api/glossary/{id}", h.GlossaryDelete},   // ?replaceWith= | ?removeMarks=true

	// Knowledge base. Writes live under cards/, topics/ and groups/, because {id} and {slug} can't share a place in
	// a path; those words and varieties are reserved slugs (services.reservedSlugs).
	{http.MethodGet, "/api/knowledge", h.KnowledgeList}, // ?admin=true also returns drafts (owner)
	{http.MethodGet, "/api/knowledge/varieties", h.KnowledgeVarieties},
	{http.MethodGet, "/api/knowledge/{slug}", h.KnowledgeGet}, // ?recipe=&ingredient=; draft: 404 for non-owners
	{http.MethodPost, "/api/knowledge/cards", h.KnowledgeCardCreate},
	{http.MethodGet, "/api/knowledge/cards/{id}", h.KnowledgeCardByID}, // owner
	{http.MethodPut, "/api/knowledge/cards/{id}", h.KnowledgeCardUpdate},
	{http.MethodDelete, "/api/knowledge/cards/{id}", h.KnowledgeCardDelete},
	{http.MethodGet, "/api/knowledge/topics", h.KnowledgeTopicList}, // owner
	{http.MethodPost, "/api/knowledge/topics", h.KnowledgeTopicCreate},
	{http.MethodPut, "/api/knowledge/topics/{id}", h.KnowledgeTopicUpdate},
	{http.MethodDelete, "/api/knowledge/topics/{id}", h.KnowledgeTopicDelete},
	{http.MethodGet, "/api/knowledge/topics/{id}/fact-names", h.KnowledgeFactNames}, // owner
	{http.MethodPost, "/api/knowledge/groups", h.KnowledgeGroupCreate},
	{http.MethodPut, "/api/knowledge/groups/{id}", h.KnowledgeGroupUpdate},
	{http.MethodDelete, "/api/knowledge/groups/{id}", h.KnowledgeGroupDelete}, // ?moveTo= | ?ungroup=true

	// Ideas (owner only, reads too)
	{http.MethodGet, "/api/ideas", h.IdeaList},
	{http.MethodPost, "/api/ideas", h.IdeaCreate},
	{http.MethodGet, "/api/ideas/{id}", h.IdeaGet},
	{http.MethodPatch, "/api/ideas/{id}", h.IdeaPatch},
	{http.MethodDelete, "/api/ideas/{id}", h.IdeaDelete},
	{http.MethodPost, "/api/ideas/{id}/draft", h.IdeaDraft},

	// Photos
	{http.MethodPost, "/api/photos", h.PhotoUpload},
	{http.MethodGet, "/api/photos/{id}", h.PhotoGet},

	// Pages for link-preview bots (Messenger, WhatsApp…): index.html with the recipe or knowledge card meta.
	// The only routes outside /api/; vercel.json sends only their user agents here (tested in router_test.go).
	{http.MethodGet, "/recipes/{id}", h.RecipeSharePage},
	{http.MethodGet, "/recipes/{id}/zakupy", h.ShoppingSharePage},
	{http.MethodGet, "/wiedza/{slug}", h.KnowledgeSharePage},
}

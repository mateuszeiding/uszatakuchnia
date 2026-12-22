package handlers

import (
	"context"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"

	"uszatakuchnia/db/entities"
)

func cardPage(t *testing.T, slug string, cards ...entities.KnowledgeCard) string {
	t.Helper()
	stub(t, nil, tplIndex)
	orig := loadShareCard
	t.Cleanup(func() { loadShareCard = orig })
	loadShareCard = func(_ context.Context, slug string) (*entities.KnowledgeCard, error) {
		for i := range cards {
			if cards[i].Slug == slug {
				return &cards[i], nil
			}
		}
		return nil, errors.New("not found")
	}
	r := httptest.NewRequest("GET", "/wiedza/"+slug, nil)
	r.SetPathValue("slug", slug)
	w := httptest.NewRecorder()
	KnowledgeSharePage(w, r)
	if w.Code != 200 {
		t.Errorf("status %d", w.Code)
	}
	return w.Body.String()
}

func TestKnowledgePageMeta(t *testing.T) {
	card := entities.KnowledgeCard{Slug: "tagliatelle", Name: "Tagliatelle", Summary: `Wstążki "5–7 mm".`, Status: entities.KnowledgePublished}
	body := cardPage(t, "tagliatelle", card)
	for _, want := range []string{
		`<title>Tagliatelle — Wiedza · Uszata Kuchnia</title>`,
		`<meta property="og:title" content="Tagliatelle — Wiedza" />`,
		`<meta property="og:description" content="Wstążki &#34;5–7 mm&#34;." />`,
		`<meta property="og:url" content="https://uszatakuchnia.test/wiedza/tagliatelle" />`,
		`<meta property="og:image" content="https://uszatakuchnia.test/og-image.png" />`,
		`<meta property="og:image:width" content="1200" />`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("missing %s in\n%s", want, body)
		}
	}
}

// A photo has other dimensions than the default image, so none are given.
func TestKnowledgePageMetaPhoto(t *testing.T) {
	card := entities.KnowledgeCard{
		Slug: "a", Name: "A", Summary: "s", Status: entities.KnowledgePublished, ImageURL: sp("/api/photos/7"), ImageAlt: sp("Dwie wstążki"),
	}
	body := cardPage(t, "a", card)
	if !strings.Contains(body, `og:image" content="https://uszatakuchnia.test/api/photos/7"`) ||
		!strings.Contains(body, `og:image:alt" content="Dwie wstążki"`) || strings.Contains(body, "og:image:width") {
		t.Errorf("photo meta wrong:\n%s", body)
	}
}

func TestKnowledgePageDraftDoesNotLeak(t *testing.T) {
	card := entities.KnowledgeCard{Slug: "tajna", Name: "Tajna karta", Summary: "Sekret.", Status: entities.KnowledgeDraft}
	for _, slug := range []string{"tajna", "nie-ma"} {
		body := cardPage(t, slug, card)
		if strings.Contains(body, "Tajna") || strings.Contains(body, "Sekret") || !strings.Contains(body, "<title>Uszata Kuchnia</title>") {
			t.Errorf("%s: want generic meta, got\n%s", slug, body)
		}
	}
}

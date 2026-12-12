package services

import (
	"strings"
	"testing"

	"uszatakuchnia/dtos"
)

func sourceErrors(sources []dtos.UpsertSourceRequest) map[string]string {
	got := map[string]string{}
	validateSources(dtos.UpsertRecipeRequest{Sources: &sources}, func(f, m string) { got[f] = m })
	return got
}

func TestValidateSources(t *testing.T) {
	got := sourceErrors([]dtos.UpsertSourceRequest{
		{Name: "Kenji", URL: ptr("https://www.youtube.com/watch?v=abc&t=754"), Note: ptr("proporcje ciasta")},
		{Name: "  ", URL: ptr("  "), Note: nil},                                      // blank: skipped
		{Name: "", URL: ptr("https://youtu.be/XyZ987?t=95")},                         // link without a name
		{Name: "Pizzeria", URL: ptr("pizzeriapodwawelem.pl/przepis")},                // no scheme
		{Name: "Babcia Hela"},                                                        // no link: fine
		{Name: "", Note: ptr("sos")},                                                 // note without a name
		{Name: strings.Repeat("ą", 201)},                                             // name too long
		{Name: "Blog", Note: ptr(strings.Repeat("x", 81))},                           // note too long
		{Name: "FTP", URL: ptr("ftp://example.com/x")},                               // wrong scheme
		{Name: "Spaces", URL: ptr("https://exa mple.com")},                           // space inside
		{Name: "Long", URL: ptr("https://example.com/" + strings.Repeat("a", 2040))}, // over 2048
	})
	want := map[string]string{
		"sources[2].name": "Podaj nazwę — link sam nie wystarczy.",
		"sources[3].url":  "Link musi zaczynać się od https:// albo http://",
		"sources[5].name": "Podaj nazwę — link sam nie wystarczy.",
		"sources[6].name": "Nazwa może mieć najwyżej 200 znaków",
		"sources[7].note": "„Co stąd jest” może mieć najwyżej 80 znaków",
		"sources[8].url":  "Link musi zaczynać się od https:// albo http://",
		"sources[9].url":  "Link musi zaczynać się od https:// albo http://",
		"sources[10].url": "Link może mieć najwyżej 2048 znaków",
	}
	if len(got) != len(want) {
		t.Fatalf("got %d errors %v, want %d", len(got), got, len(want))
	}
	for f, m := range want {
		if got[f] != m {
			t.Errorf("%s: got %q, want %q", f, got[f], m)
		}
	}
}

func TestValidateSourcesNilIsUnchanged(t *testing.T) {
	n := 0
	validateSources(dtos.UpsertRecipeRequest{}, func(string, string) { n++ })
	if n != 0 {
		t.Fatalf("nil sources produced %d errors", n)
	}
}

func TestCleanSources(t *testing.T) {
	out := CleanSources([]dtos.UpsertSourceRequest{
		{Name: "", URL: ptr(""), Note: ptr(" ")},
		{Name: "  Kenji  ", URL: ptr(" https://youtu.be/x "), Note: ptr("")},
		{Name: "Babcia Hela", Note: ptr(" sos ")},
	})
	if len(out) != 2 {
		t.Fatalf("got %d rows, want 2", len(out))
	}
	if out[0].SortOrder != 1 || out[0].Name != "Kenji" || out[0].URL == nil || *out[0].URL != "https://youtu.be/x" || out[0].Note != nil {
		t.Errorf("row 1: %+v", out[0])
	}
	if out[1].SortOrder != 2 || out[1].URL != nil || out[1].Note == nil || *out[1].Note != "sos" {
		t.Errorf("row 2: %+v", out[1])
	}
}

func TestValidSourceURL(t *testing.T) {
	for raw, ok := range map[string]bool{
		"https://www.youtube.com/watch?v=a&t=12m34s": true,
		"HTTP://Example.com":                         true,
		"https://youtu.be/a#t=95":                    true,
		"https://":                                   false,
		"javascript:alert(1)":                        false,
		"www.example.com":                            false,
		"//example.com/x":                            false,
	} {
		if ValidSourceURL(raw) != ok {
			t.Errorf("%q: want %v", raw, ok)
		}
	}
}

func TestValidateSourceRelation(t *testing.T) {
	got := sourceErrors([]dtos.UpsertSourceRequest{
		{Name: "Kenji"},                              // missing: based_on
		{Name: "Kenji", Relation: "based_on"},        // fine
		{Name: "IG", Relation: "inspiration"},        // fine
		{Name: "Typo", Relation: "inspiracja"},       // unknown
		{Name: "Old", Relation: "kind"},              // unknown
		{Name: " ", Relation: "nonsense"},            // blank row: skipped, relation alone doesn't count
		{Name: "Padded", Relation: " inspiration  "}, // trimmed
	})
	want := map[string]string{
		"sources[3].relation": "Rodzaj źródła: „na podstawie” albo „inspiracja”",
		"sources[4].relation": "Rodzaj źródła: „na podstawie” albo „inspiracja”",
	}
	if len(got) != len(want) {
		t.Fatalf("got %d errors %v, want %d", len(got), got, len(want))
	}
	for f, m := range want {
		if got[f] != m {
			t.Errorf("%s: got %q, want %q", f, got[f], m)
		}
	}
}

func TestCleanSourcesRelation(t *testing.T) {
	out := CleanSources([]dtos.UpsertSourceRequest{
		{Name: "A"},
		{Name: "B", Relation: "inspiration"},
		{Name: "", Relation: "inspiration"}, // blank: dropped
		{Name: "C", Relation: "based_on"},
		{Name: "D", Relation: " inspiration "},
	})
	want := []string{"based_on", "inspiration", "based_on", "inspiration"}
	if len(out) != len(want) {
		t.Fatalf("got %d rows, want %d", len(out), len(want))
	}
	for i, r := range out {
		if r.Relation != want[i] || r.SortOrder != i+1 {
			t.Errorf("row %d: %+v, want relation %s", i+1, r, want[i])
		}
	}
}

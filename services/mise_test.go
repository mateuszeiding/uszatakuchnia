package services

import (
	"strings"
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func miseErrors(publish bool, items ...dtos.UpsertMiseRequest) map[string]string {
	req := dtos.UpsertRecipeRequest{
		Ingredients: []dtos.UpsertIngredientRequest{{Key: "cebula"}, {Key: "jajko"}},
		Steps:       []dtos.UpsertStepRequest{{Text: "a"}, {Text: "b"}},
	}
	got := map[string]string{}
	validateMise(items, req, publish, func(f, m string) { got[f] = m })
	return got
}

func wantFields(t *testing.T, name string, got map[string]string, fields ...string) {
	t.Helper()
	if len(got) != len(fields) {
		t.Errorf("%s: got %v, want fields %v", name, got, fields)
		return
	}
	for _, f := range fields {
		if got[f] == "" {
			t.Errorf("%s: no error for %s in %v", name, f, got)
		}
	}
}

func TestValidateMiseAcceptsStartAndEveryStep(t *testing.T) {
	for _, publish := range []bool{false, true} {
		wantFields(t, "valid", miseErrors(publish,
			dtos.UpsertMiseRequest{Text: "Cebulę {{ing:cebula|1/2}} pokrój"},
			dtos.UpsertMiseRequest{Key: "a1", Text: "Wyjmij patelnię", BeforeStep: ptr(1)},
			dtos.UpsertMiseRequest{Text: strings.Repeat("ą", MaxMiseTextLen), BeforeStep: ptr(2)},
		))
	}
}

func TestValidateMiseRejectsBadDataInDraftsToo(t *testing.T) {
	for _, publish := range []bool{false, true} {
		wantFields(t, "bad", miseErrors(publish,
			dtos.UpsertMiseRequest{Text: "  "},
			dtos.UpsertMiseRequest{Text: strings.Repeat("ą", MaxMiseTextLen+1)},
			dtos.UpsertMiseRequest{Text: "x", BeforeStep: ptr(-1)},
			dtos.UpsertMiseRequest{Text: "{{ing:cebula|5/8}}"},
			dtos.UpsertMiseRequest{Text: "{{term:5|posiekaj}}"},
			dtos.UpsertMiseRequest{Text: "{{ing:cebula"},
			dtos.UpsertMiseRequest{Key: "Zły", Text: "x"},
			dtos.UpsertMiseRequest{Key: "a1", Text: "x"},
			dtos.UpsertMiseRequest{Key: "a1", Text: "x"},
		), "mise[0].text", "mise[1].text", "mise[2].beforeStep", "mise[3].text", "mise[4].text",
			"mise[5].text", "mise[6].key", "mise[8].key")
	}
}

// A removed step (0, or a number past the end) or a removed ingredient: the draft saves, publishing doesn't.
func TestValidateMiseRemovedStepOrIngredientBlocksPublishingOnly(t *testing.T) {
	items := []dtos.UpsertMiseRequest{
		{Text: "x", BeforeStep: ptr(0)},
		{Text: "x", BeforeStep: ptr(3)},
		{Text: "Por {{ing:por}} pokrój"},
	}
	wantFields(t, "draft", miseErrors(false, items...))
	wantFields(t, "publish", miseErrors(true, items...), "mise[0].beforeStep", "mise[1].beforeStep", "mise[2].text")
}

func TestMiseRowsKeepOrderAndKeys(t *testing.T) {
	rows := miseRows([]dtos.UpsertMiseRequest{
		{Key: " a1 ", Text: " Cebulę pokrój ", BeforeStep: ptr(2)},
		{Text: "Czosnek posiekaj"},
	})
	if len(rows) != 2 || rows[0].SortOrder != 1 || rows[1].SortOrder != 2 {
		t.Fatalf("order: %+v", rows)
	}
	if rows[0].Key != "a1" || rows[0].Text != "Cebulę pokrój" || *rows[0].BeforeStep != 2 {
		t.Errorf("first row: %+v", rows[0])
	}
	if !rowKeyRe.MatchString(rows[1].Key) || rows[1].Key == "a1" || rows[1].BeforeStep != nil {
		t.Errorf("second row needs its own key and no step: %+v", rows[1])
	}
}

func TestStoredMiseIsTheRequestShape(t *testing.T) {
	got := storedMise([]entities.RecipeMiseItem{{Key: "a1", Text: "x", BeforeStep: ptr(4)}})
	if len(got) != 1 || got[0].Key != "a1" || got[0].Text != "x" || *got[0].BeforeStep != 4 {
		t.Errorf("got %+v", got)
	}
}

func TestValidateMiseHowAndWhen(t *testing.T) {
	set := func(v string) dtos.Optional[string] { return dtos.Optional[string]{Set: true, Value: &v} }
	for _, publish := range []bool{false, true} {
		wantFields(t, "valid", miseErrors(publish,
			dtos.UpsertMiseRequest{Text: "{{ing:cebula}}", How: set("w grubą kostkę"), When: set("start")},
			dtos.UpsertMiseRequest{Text: "{{ing:cebula}}", How: set(strings.Repeat("ą", MaxMiseHowLen)), When: set("later")},
			dtos.UpsertMiseRequest{Text: "makaron", How: set(" "), When: set("fresh")},
			dtos.UpsertMiseRequest{Text: "x", How: dtos.Optional[string]{Set: true}, When: dtos.Optional[string]{Set: true}},
		))
		wantFields(t, "bad", miseErrors(publish,
			dtos.UpsertMiseRequest{Text: "x", How: set(strings.Repeat("ą", MaxMiseHowLen+1))},
			dtos.UpsertMiseRequest{Text: "x", How: set("{{ing:cebula}} w kostkę")},
			dtos.UpsertMiseRequest{Text: "x", When: set("soon")},
			dtos.UpsertMiseRequest{Text: "x", When: set("")},
		), "mise[0].how", "mise[1].how", "mise[2].when", "mise[3].when")
	}
}

// A client that doesn't know the fields must not wipe them; null clears.
func TestKeepMiseFillsMissingFieldsByKey(t *testing.T) {
	stored := []entities.RecipeMiseItem{{Key: "a1", Text: "x", How: ptr("w kostkę"), When: ptr("later")}}
	got := keepMise([]dtos.UpsertMiseRequest{
		{Key: " a1 ", Text: "y"},
		{Key: "a1", Text: "y", How: dtos.Optional[string]{Set: true}, When: dtos.Optional[string]{Set: true, Value: ptr("start")}},
		{Text: "x"},
	}, stored)
	rows := miseRows(got)
	if *rows[0].How != "w kostkę" || *rows[0].When != "later" {
		t.Errorf("missing fields should stay: %+v", rows[0])
	}
	if rows[1].How != nil || *rows[1].When != "start" {
		t.Errorf("null clears, a value replaces: %+v", rows[1])
	}
	if rows[2].How != nil || rows[2].When != nil {
		t.Errorf("a new item has neither: %+v", rows[2])
	}
}

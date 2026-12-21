package services

import (
	"reflect"
	"strings"
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func size(one, few, many string, min, max float64, def bool) entities.IngredientPieceSize {
	return entities.IngredientPieceSize{NameOne: one, NameFew: few, NameMany: many, GramsMin: min, GramsMax: max, IsDefault: def}
}

func onionSizes() []entities.IngredientPieceSize {
	return []entities.IngredientPieceSize{
		size("mała", "małe", "małych", 60, 100, false),
		size("średnia", "średnie", "średnich", 100, 150, true),
	}
}

// oliwa (5) → oliwa extra virgin (8): the parent has the "sztuka" conversion and sizes.
func TestResolvePieceInheritsConversionWithSizes(t *testing.T) {
	ix := testIndex()
	ix.Conversions[5][unitSzt] = rng(100, 150)
	ix.PieceSizes = map[uint][]entities.IngredientPieceSize{5: onionSizes()}
	want := &dtos.PieceDto{GramsMin: 100, GramsMax: 150, Sizes: []dtos.IngredientPieceSizeDto{
		{Forms: []string{"mała", "małe", "małych"}, GramsMin: 60, GramsMax: 100},
		{Forms: []string{"średnia", "średnie", "średnich"}, GramsMin: 100, GramsMax: 150, IsDefault: true},
	}}
	for _, id := range []uint{5, 8} {
		if got := ix.ResolvePiece(id); !reflect.DeepEqual(got, want) {
			t.Errorf("ingredient %d: %+v, want %+v", id, got, want)
		}
	}
}

// Sizes come from the same ingredient as the conversion: a child with its own "sztuka" weighs differently,
// so the parent's sizes don't apply to it.
func TestResolvePieceOwnConversionDropsParentSizes(t *testing.T) {
	ix := testIndex()
	ix.Conversions[5][unitSzt] = rng(100, 150)
	ix.Conversions[8] = map[uint]entities.MacroRange{unitSzt: rng(20)}
	ix.PieceSizes = map[uint][]entities.IngredientPieceSize{5: onionSizes()}
	got := ix.ResolvePiece(8)
	if got == nil || got.GramsMin != 20 || got.GramsMax != 20 || got.Sizes == nil || len(got.Sizes) != 0 {
		t.Errorf("piece = %+v, want 20–20 without sizes", got)
	}
	ix.PieceSizes[8] = []entities.IngredientPieceSize{size("spora", "spore", "sporych", 15, 25, true)}
	if got = ix.ResolvePiece(8); len(got.Sizes) != 1 || got.Sizes[0].Forms[0] != "spora" {
		t.Errorf("sizes = %+v, want the own list only", got.Sizes)
	}
}

func TestResolvePieceWithoutSztuka(t *testing.T) {
	ix := testIndex()
	ix.PieceSizes = map[uint][]entities.IngredientPieceSize{1: onionSizes()} // only a "łyżka" conversion
	for _, id := range []uint{1, 2, 6} {
		if got := ix.ResolvePiece(id); got != nil {
			t.Errorf("ingredient %d: %+v, want nil", id, got)
		}
	}
	ix = testIndex()
	delete(ix.UnitIDByName, "sztuka")
	if got := ix.ResolvePiece(4); got != nil {
		t.Errorf("no such unit: %+v, want nil", got)
	}
}

func TestFillPieces(t *testing.T) {
	items := []dtos.RecipeIngredientDto{
		{IngredientID: 4, Substitutes: []dtos.RecipeSubstituteDto{{IngredientID: 6}, {IngredientID: 4}}},
		{IngredientID: 2},
	}
	FillPieces(items, testIndex())
	if p := items[0].Piece; p == nil || p.GramsMin != 50 || p.GramsMax != 65 {
		t.Errorf("row piece = %+v, want 50–65", p)
	}
	if items[0].Substitutes[0].Piece != nil || items[0].Substitutes[1].Piece == nil {
		t.Errorf("substitutes = %+v", items[0].Substitutes)
	}
	if items[1].Piece != nil {
		t.Errorf("spaghetti piece = %+v, want nil", items[1].Piece)
	}
}

func sizesReq(sizes ...dtos.IngredientPieceSizeRequest) dtos.IngredientRequest {
	req := validReq()
	req.Conversions = append(req.Conversions, dtos.ConversionRequest{UnitID: unitSzt, GramsMin: 100, GramsMax: fp(150)})
	req.PieceSizes = &sizes
	return req
}

func reqSize(one string, min, max float64, def bool) dtos.IngredientPieceSizeRequest {
	return dtos.IngredientPieceSizeRequest{Forms: []string{one, one + "e", one + "ych"}, GramsMin: min, GramsMax: max, IsDefault: def}
}

func TestValidatePieceSizesOK(t *testing.T) {
	for name, req := range map[string]dtos.IngredientRequest{
		"two sizes": sizesReq(reqSize("mała", 60, 100, false), reqSize("średnia", 100, 100, true)),
		"cleared":   sizesReq(),
		"no field":  validReq(),
	} {
		if errs := ValidateIngredientRequest(req, testIndex(), 3); len(errs) != 0 {
			t.Errorf("%s: %v", name, errs)
		}
	}
	// clearing works without "sztuka" too
	req := validReq()
	req.PieceSizes = &[]dtos.IngredientPieceSizeRequest{}
	if errs := ValidateIngredientRequest(req, testIndex(), 3); len(errs) != 0 {
		t.Errorf("cleared without sztuka: %v", errs)
	}
}

func TestValidatePieceSizesErrors(t *testing.T) {
	noConv := sizesReq(reqSize("mała", 60, 100, true))
	noConv.Conversions = noConv.Conversions[:1]
	blank := reqSize("mała", 60, 100, true)
	blank.Forms[1] = "  "
	short := reqSize("mała", 60, 100, true)
	short.Forms = short.Forms[:2]
	long := reqSize("mała", 60, 100, true)
	long.Forms[2] = strings.Repeat("ż", 41)
	max40 := reqSize("mała", 60, 100, true)
	max40.Forms[2] = strings.Repeat("ż", 40)

	for name, c := range map[string]struct {
		req   dtos.IngredientRequest
		field string // "" = valid
	}{
		"no sztuka conversion": {noConv, "pieceSizes"},
		"no default":           {sizesReq(reqSize("mała", 60, 100, false)), "pieceSizes"},
		"two defaults":         {sizesReq(reqSize("mała", 60, 100, true), reqSize("duża", 150, 250, true)), "pieceSizes"},
		"blank form":           {sizesReq(blank), "pieceSizes[0].forms[1]"},
		"missing form":         {sizesReq(short), "pieceSizes[0].forms[2]"},
		"form too long":        {sizesReq(long), "pieceSizes[0].forms[2]"},
		"40 characters":        {sizesReq(max40), ""},
		"zero grams":           {sizesReq(reqSize("mała", 0, 100, true)), "pieceSizes[0].gramsMin"},
		"max below min":        {sizesReq(reqSize("mała", 100, 60, true)), "pieceSizes[0].gramsMax"},
		"duplicate name":       {sizesReq(reqSize("mała", 60, 100, true), reqSize(" MAŁA", 100, 150, false)), "pieceSizes[1].forms[0]"},
	} {
		errs := ValidateIngredientRequest(c.req, testIndex(), 3)
		if c.field == "" {
			if len(errs) != 0 {
				t.Errorf("%s: %v, want no errors", name, errs)
			}
			continue
		}
		if len(errs) != 1 || errs[0].Field != c.field || errs[0].Message == "" {
			t.Errorf("%s: %v, want one error on %s", name, errs, c.field)
		}
	}
}

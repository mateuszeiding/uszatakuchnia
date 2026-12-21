package services

import (
	"fmt"
	"strings"
	"unicode/utf8"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"

	"gorm.io/gorm"
)

// MaxPieceFormLen: varchar(40) in ingredient_piece_sizes.
const MaxPieceFormLen = 40

// ResolvePiece: the ingredient's "sztuka" conversion (own or the nearest ancestor's) together with the sizes of the
// same ingredient. Nil = no such conversion, so no approximate pieces, even if sizes exist.
func (ix *NutritionIndex) ResolvePiece(id uint) *dtos.PieceDto {
	unitID, ok := ix.UnitIDByName[entities.PieceUnitName]
	if !ok {
		return nil
	}
	seen := map[uint]bool{}
	for cur := &id; cur != nil && !seen[*cur]; cur = ix.Parent[*cur] {
		seen[*cur] = true
		if r, ok := ix.Conversions[*cur][unitID]; ok {
			return &dtos.PieceDto{GramsMin: r.Min, GramsMax: r.Upper(), Sizes: mapPieceSizes(ix.PieceSizes[*cur])}
		}
	}
	return nil
}

func mapPieceSizes(a []entities.IngredientPieceSize) []dtos.IngredientPieceSizeDto {
	out := make([]dtos.IngredientPieceSizeDto, 0, len(a))
	for _, s := range a {
		out = append(out, dtos.IngredientPieceSizeDto{
			Forms:     []string{s.NameOne, s.NameFew, s.NameMany},
			GramsMin:  s.GramsMin,
			GramsMax:  s.GramsMax,
			IsDefault: s.IsDefault,
		})
	}
	return out
}

// FillPieces sets the piece data of every row and every substitute.
func FillPieces(items []dtos.RecipeIngredientDto, ix *NutritionIndex) {
	for i := range items {
		items[i].Piece = ix.ResolvePiece(items[i].IngredientID)
		for k := range items[i].Substitutes {
			sub := &items[i].Substitutes[k]
			sub.Piece = ix.ResolvePiece(sub.IngredientID)
		}
	}
}

// validatePieceSizes: sizes need the ingredient's own "sztuka" conversion, all three forms, both weights
// and exactly one default. An empty list is fine (it clears the sizes).
func validatePieceSizes(sizes []dtos.IngredientPieceSizeRequest, hasPieceUnit bool, add func(field, msg string)) {
	if len(sizes) == 0 {
		return
	}
	if !hasPieceUnit {
		add("pieceSizes", "Rozmiary wymagają przelicznika „"+entities.PieceUnitName+"”")
	}
	names := map[string]bool{}
	defaults := 0
	for i, s := range sizes {
		f := fmt.Sprintf("pieceSizes[%d]", i)
		for k := range 3 {
			field := fmt.Sprintf("%s.forms[%d]", f, k)
			form := s.Form(k)
			switch {
			case form == "":
				add(field, "Podaj wszystkie trzy formy nazwy")
			case utf8.RuneCountInString(form) > MaxPieceFormLen:
				add(field, fmt.Sprintf("Nazwa: do %d znaków", MaxPieceFormLen))
			}
		}
		if name := strings.ToLower(s.Form(0)); name != "" {
			if names[name] {
				add(f+".forms[0]", "Taki rozmiar już jest")
			}
			names[name] = true
		}
		if s.GramsMin <= 0 {
			add(f+".gramsMin", "Podaj wagę większą od 0")
		} else if s.GramsMax < s.GramsMin {
			add(f+".gramsMax", "„Do” nie może być mniejsze niż „od”")
		}
		if s.IsDefault {
			defaults++
		}
	}
	if defaults != 1 {
		add("pieceSizes", "Wybierz jeden rozmiar domyślny")
	}
}

// savePieceSizes replaces the ingredient's own list.
func savePieceSizes(tx *gorm.DB, ingredientID uint, sizes []dtos.IngredientPieceSizeRequest) error {
	if err := tx.Where("ingredient_id = ?", ingredientID).Delete(&entities.IngredientPieceSize{}).Error; err != nil {
		return err
	}
	for i, s := range sizes {
		row := entities.IngredientPieceSize{
			IngredientID: ingredientID,
			NameOne:      s.Form(0), NameFew: s.Form(1), NameMany: s.Form(2),
			GramsMin: s.GramsMin, GramsMax: s.GramsMax,
			IsDefault: s.IsDefault, Sort: i + 1,
		}
		if err := tx.Create(&row).Error; err != nil {
			return err
		}
	}
	return nil
}

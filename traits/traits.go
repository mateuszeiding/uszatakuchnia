// Package traits holds what we know about an ingredient (allergens, origin, animal rennet, lactose) and how it is
// inherited in the ingredient tree. It knows neither the database nor recipes, and it doesn't judge: the rules that
// turn traits into allergens and diets of a dish live in one place, web/src/shared/traits/rules.ts.
package traits

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"uszatakuchnia/db/entities"
)

const Unknown = "unknown"

// Origins in display order. Gelatine counts as meat; honey is vegetarian but not vegan.
var Origins = []string{"plant", "dairy", "eggs", "meat", "fish", "honey"}

var (
	allergenStates = []string{entities.AllergenContains, entities.AllergenMay, entities.AllergenNo, Unknown}
	rennetStates   = []string{"yes", "no", Unknown}
	lactoseStates  = []string{"yes", "traces", "no", Unknown}
)

const originNone = "none"

// Origin is where the ingredient comes from. Known with an empty list = checked, nothing from the list (salt, water).
type Origin struct {
	Known bool
	Codes []string
}

func (o Origin) MarshalJSON() ([]byte, error) {
	if !o.Known {
		return []byte("null"), nil
	}
	return json.Marshal(append([]string{}, o.Codes...))
}

func (o *Origin) UnmarshalJSON(b []byte) error {
	var codes *[]string
	if err := json.Unmarshal(b, &codes); err != nil {
		return err
	}
	*o = Origin{}
	if codes != nil {
		*o = Origin{Known: true, Codes: *codes}
	}
	return nil
}

// Own traits of one ingredient. A missing allergen code, a nil Origin and an empty string = inherited.
type Own struct {
	Allergens    map[string]string
	Origin       *Origin
	AnimalRennet string
	Lactose      string
}

// JSON: only the own traits are there; "origin": null is an own "unknown".
func (o Own) MarshalJSON() ([]byte, error) {
	out := map[string]any{"allergens": o.Allergens}
	if o.Allergens == nil {
		out["allergens"] = map[string]string{}
	}
	if o.Origin != nil {
		out["origin"] = *o.Origin
	}
	if o.AnimalRennet != "" {
		out["animalRennet"] = o.AnimalRennet
	}
	if o.Lactose != "" {
		out["lactose"] = o.Lactose
	}
	return json.Marshal(out)
}

func (o *Own) UnmarshalJSON(b []byte) error {
	var raw struct {
		Allergens    map[string]string `json:"allergens"`
		AnimalRennet string            `json:"animalRennet"`
		Lactose      string            `json:"lactose"`
	}
	if err := json.Unmarshal(b, &raw); err != nil {
		return err
	}
	var keys map[string]json.RawMessage
	if err := json.Unmarshal(b, &keys); err != nil {
		return err
	}
	*o = Own{Allergens: raw.Allergens, AnimalRennet: raw.AnimalRennet, Lactose: raw.Lactose}
	// a pointer would lose the difference between a missing key and null
	if v, ok := keys["origin"]; ok {
		o.Origin = &Origin{}
		return o.Origin.UnmarshalJSON(v)
	}
	return nil
}

// Validate returns field (relative to the traits object) → message.
func (o Own) Validate() map[string]string {
	errs := map[string]string{}
	for code, state := range o.Allergens {
		if !entities.IsAllergenCode(code) {
			errs["allergens."+code] = "Nieznany alergen"
		} else if !slices.Contains(allergenStates, state) {
			errs["allergens."+code] = "Dozwolone: " + strings.Join(allergenStates, ", ")
		}
	}
	if o.Origin != nil {
		for _, c := range o.Origin.Codes {
			if !slices.Contains(Origins, c) {
				errs["origin"] = fmt.Sprintf("Nieznane pochodzenie: %s", c)
			}
		}
	}
	if o.AnimalRennet != "" && !slices.Contains(rennetStates, o.AnimalRennet) {
		errs["animalRennet"] = "Dozwolone: " + strings.Join(rennetStates, ", ")
	}
	if o.Lactose != "" && !slices.Contains(lactoseStates, o.Lactose) {
		errs["lactose"] = "Dozwolone: " + strings.Join(lactoseStates, ", ")
	}
	return errs
}

// Resolved traits: the nearest value in the tree wins. An allergen code that isn't there is unknown.
type Resolved struct {
	Allergens    map[string]string `json:"allergens"`
	Origin       Origin            `json:"origin"`
	AnimalRennet string            `json:"animalRennet"`
	Lactose      string            `json:"lactose"`
	// Ingredients below this one whose traits differ: a general ingredient promises only what all of them keep.
	Varieties []Variety `json:"varieties,omitempty"`
}

type Variety struct {
	Name   string   `json:"name"`
	Traits Resolved `json:"traits"`
}

// Contains lists the allergens that are certainly in, in EU list order.
func (r Resolved) Contains() []string {
	out := []string{}
	for _, a := range entities.Allergens {
		if r.Allergens[a.Code] == entities.AllergenContains {
			out = append(out, a.Code)
		}
	}
	return out
}

func (r Resolved) equal(o Resolved) bool {
	for _, a := range entities.Allergens {
		if r.Allergens[a.Code] != o.Allergens[a.Code] {
			return false
		}
	}
	return r.Origin.Known == o.Origin.Known && slices.Equal(r.Origin.Codes, o.Origin.Codes) &&
		r.AnimalRennet == o.AnimalRennet && r.Lactose == o.Lactose
}

// Resolve merges own traits, nearest first (the ingredient, its parent, the grandparent).
func Resolve(chain ...Own) Resolved {
	r := Resolved{Allergens: map[string]string{}, AnimalRennet: Unknown, Lactose: Unknown}
	for i := len(chain) - 1; i >= 0; i-- {
		o := chain[i]
		for code, state := range o.Allergens {
			if state == Unknown {
				delete(r.Allergens, code)
			} else {
				r.Allergens[code] = state
			}
		}
		if o.Origin != nil {
			r.Origin = *o.Origin
		}
		if o.AnimalRennet != "" {
			r.AnimalRennet = o.AnimalRennet
		}
		if o.Lactose != "" {
			r.Lactose = o.Lactose
		}
	}
	return r
}

// Index is the whole ingredient tree with own traits and stats.
type Index struct {
	Own      map[uint]Own
	OwnStats map[uint]OwnStats
	Parent   map[uint]*uint
	Children map[uint][]uint
	Names    map[uint]string
}

func NewIndex(ings []entities.Ingredient) *Index {
	ix := &Index{Own: map[uint]Own{}, OwnStats: map[uint]OwnStats{}, Parent: map[uint]*uint{}, Children: map[uint][]uint{}, Names: map[uint]string{}}
	for _, ing := range ings {
		ix.Own[ing.ID] = FromEntity(ing)
		ix.OwnStats[ing.ID] = OwnStats{}
		for _, s := range ing.Stats {
			ix.OwnStats[ing.ID][s.Code] = s.Value
		}
		ix.Parent[ing.ID] = ing.ParentID
		ix.Names[ing.ID] = ing.Name
		if ing.ParentID != nil {
			ix.Children[*ing.ParentID] = append(ix.Children[*ing.ParentID], ing.ID)
		}
	}
	return ix
}

// chain is the ingredient and its ancestors, nearest first.
func (ix *Index) chain(id uint) []uint {
	out := []uint{}
	for cur := &id; cur != nil && !slices.Contains(out, *cur); cur = ix.Parent[*cur] {
		out = append(out, *cur)
	}
	return out
}

func (ix *Index) nearest(id uint) Resolved {
	chain := []Own{}
	for _, cur := range ix.chain(id) {
		chain = append(chain, ix.Own[cur])
	}
	return Resolve(chain...)
}

// Resolve gives the ingredient's traits and the varieties below it that differ.
func (ix *Index) Resolve(id uint) Resolved {
	r := ix.nearest(id)
	seen := map[uint]bool{id: true}
	queue := slices.Clone(ix.Children[id])
	for len(queue) > 0 {
		c := queue[0]
		queue = queue[1:]
		if seen[c] {
			continue
		}
		seen[c] = true
		queue = append(queue, ix.Children[c]...)
		if v := ix.nearest(c); !v.equal(r) {
			r.Varieties = append(r.Varieties, Variety{Name: ix.Names[c], Traits: v})
		}
	}
	return r
}

// FromEntity needs Allergens preloaded.
func FromEntity(e entities.Ingredient) Own {
	o := Own{Allergens: map[string]string{}}
	for _, a := range e.Allergens {
		o.Allergens[a.Code] = a.State
	}
	if e.Origin != nil {
		switch *e.Origin {
		case Unknown:
			o.Origin = &Origin{}
		case originNone:
			o.Origin = &Origin{Known: true, Codes: []string{}}
		default:
			o.Origin = &Origin{Known: true, Codes: strings.Split(*e.Origin, ",")}
		}
	}
	if e.AnimalRennet != nil {
		o.AnimalRennet = *e.AnimalRennet
	}
	if e.Lactose != nil {
		o.Lactose = *e.Lactose
	}
	return o
}

// Columns are the values of ingredients.origin, animal_rennet and lactose (nil = inherited).
func (o Own) Columns() (origin, rennet, lactose *string) {
	if o.Origin != nil {
		v := Unknown
		if o.Origin.Known {
			codes := []string{}
			for _, c := range Origins { // display order, no repeats
				if slices.Contains(o.Origin.Codes, c) {
					codes = append(codes, c)
				}
			}
			v = originNone
			if len(codes) > 0 {
				v = strings.Join(codes, ",")
			}
		}
		origin = &v
	}
	if o.AnimalRennet != "" {
		rennet = &o.AnimalRennet
	}
	if o.Lactose != "" {
		lactose = &o.Lactose
	}
	return origin, rennet, lactose
}

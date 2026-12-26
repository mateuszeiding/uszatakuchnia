package traits

import (
	"fmt"
	"math"
	"strconv"

	"uszatakuchnia/db/entities"
)

// OwnStats are strengths set on the ingredient itself (entities.Stats). A missing code is inherited, a nil value is an
// own "unknown", zero is a value.
type OwnStats map[string]*float64

// Stats are resolved strengths; a code that isn't there is unknown.
type Stats map[string]float64

// Validate returns field (relative to the stats object) → message.
func (o OwnStats) Validate() map[string]string {
	errs := map[string]string{}
	for code, v := range o {
		s, known := entities.StatByCode(code)
		switch {
		case !known:
			errs[code] = "Nieznana cecha"
		case v == nil:
		case math.IsNaN(*v) || *v < 0:
			errs[code] = "Wartość nie może być ujemna"
		case *v > s.Max:
			errs[code] = fmt.Sprintf("Najwyżej %s", strconv.FormatFloat(s.Max, 'f', -1, 64))
		}
	}
	return errs
}

// ResolveStats merges own stats, nearest first (the ingredient, its parent, the grandparent).
func ResolveStats(chain ...OwnStats) Stats {
	out := Stats{}
	for i := len(chain) - 1; i >= 0; i-- {
		for code, v := range chain[i] {
			if v == nil {
				delete(out, code)
			} else {
				out[code] = *v
			}
		}
	}
	return out
}

// Stats of the ingredient after inheritance. A general ingredient has its own typical values: stats are approximate,
// so its varieties don't limit them the way they limit allergens.
func (ix *Index) Stats(id uint) Stats {
	chain := []OwnStats{}
	for _, cur := range ix.chain(id) {
		chain = append(chain, ix.OwnStats[cur])
	}
	return ResolveStats(chain...)
}

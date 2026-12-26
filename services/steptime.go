package services

import (
	"fmt"
	"strings"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

// MaxStepMinutes is the longest step time (7 days).
const MaxStepMinutes = 7 * 24 * 60

// validateStepTime: a missing time is fine, also when publishing; bad numbers are an error in a draft too.
func validateStepTime(i int, s dtos.UpsertStepRequest, add func(field, msg string)) {
	lo, hi := s.TimeMin.Value, s.TimeMax.Value
	fMin, fMax := fmt.Sprintf("steps[%d].timeMin", i), fmt.Sprintf("steps[%d].timeMax", i)
	bad := func(n *int) string {
		switch {
		case n == nil:
			return ""
		case *n < 0:
			return fmt.Sprintf("Krok %d: czas nie może być ujemny", i+1)
		case *n > MaxStepMinutes:
			return fmt.Sprintf("Krok %d: czas to najwyżej %d minut (7 dni)", i+1, MaxStepMinutes)
		}
		return ""
	}
	if msg := bad(lo); msg != "" {
		add(fMin, msg)
	}
	if msg := bad(hi); msg != "" {
		add(fMax, msg)
	} else if hi != nil && lo == nil {
		add(fMax, fmt.Sprintf("Krok %d: podaj najpierw pierwszą liczbę", i+1))
	} else if hi != nil && *hi < *lo {
		add(fMax, fmt.Sprintf("Krok %d: druga liczba nie może być mniejsza", i+1))
	}
}

// stepTime: the values to store; a range from a number to itself is that number.
func stepTime(s dtos.UpsertStepRequest) (lo, hi *int) {
	lo, hi = s.TimeMin.Value, s.TimeMax.Value
	if lo != nil && hi != nil && *lo == *hi {
		hi = nil
	}
	return lo, hi
}

// keepStepTimes fills in the times a request leaves out (both fields missing). Steps have no key, so a step takes the
// time of the stored one with the same text; a reworded step takes the time of its number, if the number of steps
// hasn't changed and no other step has taken it. Call before the old rows are deleted.
func keepStepTimes(steps []dtos.UpsertStepRequest, stored []entities.RecipeStep) {
	taken := make([]bool, len(stored))
	take := func(i, j int) {
		taken[j] = true
		if s := &steps[i]; !s.TimeMin.Set && !s.TimeMax.Set {
			s.TimeMin = dtos.Optional[int]{Set: true, Value: stored[j].TimeMin}
			s.TimeMax = dtos.Optional[int]{Set: true, Value: stored[j].TimeMax}
		}
	}
	matched := make([]bool, len(steps))
	for i, s := range steps {
		for j, old := range stored {
			if !taken[j] && strings.TrimSpace(old.Text) == strings.TrimSpace(s.Text) {
				take(i, j)
				matched[i] = true
				break
			}
		}
	}
	if len(steps) != len(stored) {
		return
	}
	for i := range steps {
		if !matched[i] && !taken[i] {
			take(i, i)
		}
	}
}

package services

import (
	"encoding/json"
	"testing"

	"uszatakuchnia/db/entities"
	"uszatakuchnia/dtos"
)

func stepReqs(t *testing.T, body string) []dtos.UpsertStepRequest {
	t.Helper()
	var steps []dtos.UpsertStepRequest
	if err := json.Unmarshal([]byte(body), &steps); err != nil {
		t.Fatal(err)
	}
	return steps
}

func TestValidateStepTimes(t *testing.T) {
	got := map[string]string{}
	validateSteps(dtos.UpsertRecipeRequest{Steps: stepReqs(t, `[
		{"text":"none"},
		{"text":"none","timeMin":null,"timeMax":null},
		{"text":"a moment","timeMin":0},
		{"text":"number","timeMin":5},
		{"text":"range","timeMin":20,"timeMax":25},
		{"text":"max below min","timeMin":25,"timeMax":20},
		{"text":"max alone","timeMax":20},
		{"text":"negative","timeMin":-1},
		{"text":"negative max","timeMin":0,"timeMax":-5},
		{"text":"over the limit","timeMin":10081}
	]`)}, func(f, m string) { got[f] = m })
	wantFields(t, "times", got, "steps[5].timeMax", "steps[6].timeMax", "steps[7].timeMin", "steps[8].timeMax", "steps[9].timeMin")
}

func timesOf(steps []dtos.UpsertStepRequest) [][2]int {
	out := make([][2]int, len(steps))
	for i, s := range steps {
		lo, hi := stepTime(s)
		out[i] = [2]int{-1, -1}
		if lo != nil {
			out[i][0] = *lo
		}
		if hi != nil {
			out[i][1] = *hi
		}
	}
	return out
}

func wantTimes(t *testing.T, name string, got [][2]int, want ...[2]int) {
	t.Helper()
	if len(got) != len(want) {
		t.Fatalf("%s: got %v, want %v", name, got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("%s, step %d: got %v, want %v", name, i+1, got[i], want[i])
		}
	}
}

// -1 = no value. No time and "a moment" (0) are different states.
func TestStepTimeStates(t *testing.T) {
	wantTimes(t, "states", timesOf(stepReqs(t, `[{"text":"a"},{"text":"b","timeMin":0},{"text":"c","timeMin":20,"timeMax":25},{"text":"d","timeMin":5,"timeMax":5}]`)),
		[2]int{-1, -1}, [2]int{0, -1}, [2]int{20, 25}, [2]int{5, -1})
}

func TestKeepStepTimes(t *testing.T) {
	stored := []entities.RecipeStep{
		{StepNo: 1, Text: "fry", TimeMin: ptr(5)},
		{StepNo: 2, Text: "add", TimeMin: ptr(0)},
		{StepNo: 3, Text: "simmer", TimeMin: ptr(20), TimeMax: ptr(25)},
	}
	keep := func(body string) [][2]int {
		steps := stepReqs(t, body)
		keepStepTimes(steps, stored)
		return timesOf(steps)
	}
	wantTimes(t, "same text, also after moving and adding", keep(`[{"text":" simmer "},{"text":"new"},{"text":"fry"},{"text":"add"}]`),
		[2]int{20, 25}, [2]int{-1, -1}, [2]int{5, -1}, [2]int{0, -1})
	wantTimes(t, "reworded step keeps its number's time while the count is the same", keep(`[{"text":"fry"},{"text":"add"},{"text":"simmer gently"}]`),
		[2]int{5, -1}, [2]int{0, -1}, [2]int{20, 25})
	wantTimes(t, "reworded and removed: nothing to go by", keep(`[{"text":"fry"},{"text":"simmer gently"}]`),
		[2]int{5, -1}, [2]int{-1, -1})
	wantTimes(t, "null clears, a value replaces", keep(`[{"text":"fry","timeMin":null},{"text":"add","timeMin":3,"timeMax":4},{"text":"simmer"}]`),
		[2]int{-1, -1}, [2]int{3, 4}, [2]int{20, 25})
	wantTimes(t, "a number's time isn't taken twice", keep(`[{"text":"add"},{"text":"fry quickly"},{"text":"simmer"}]`),
		[2]int{0, -1}, [2]int{-1, -1}, [2]int{20, 25})
}

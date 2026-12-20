package services

import (
	"context"

	"github.com/sahaniindrajit/voocl/internal/usage"
)

// Usage shows how much was dictated and what it cost.
type Usage struct{ Base }

// Totals sums up a period.
type Totals struct {
	Dictations     int     `json:"dictations"`
	Words          int     `json:"words"`
	AudioSeconds   float64 `json:"audioSeconds"`
	CostUSD        float64 `json:"costUsd"`
	WordsPerMinute int     `json:"wordsPerMinute"`
	SavedSeconds   float64 `json:"savedSeconds"`
}

// UsageSummary is everything the Usage page shows.
type UsageSummary struct {
	Today   Totals `json:"today"`
	Week    Totals `json:"week"`
	Month   Totals `json:"month"`
	AllTime Totals `json:"allTime"`
	// PricesUpdated is the date of the price table, as YYYY-MM-DD.
	PricesUpdated string `json:"pricesUpdated"`
}

// Summary returns the totals.
func (u *Usage) Summary(ctx context.Context) (UsageSummary, error) {
	s, err := u.engine.Usage(ctx)
	return UsageSummary{
		Today: totalsOf(s.Today), Week: totalsOf(s.Week), Month: totalsOf(s.Month), AllTime: totalsOf(s.AllTime),
		PricesUpdated: usage.PricesUpdated,
	}, u.message(err)
}

func totalsOf(t usage.Totals) Totals {
	return Totals{
		Dictations: t.Dictations, Words: t.Words, AudioSeconds: t.Audio.Seconds(), CostUSD: t.CostUSD,
		WordsPerMinute: t.WordsPerMinute(), SavedSeconds: t.TimeSaved().Seconds(),
	}
}

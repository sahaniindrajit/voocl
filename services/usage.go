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
	// Days are the last 60 days, oldest first and ending today: the chart
	// shows up to 30, and the 30 before them are for comparing.
	Days []UsageDay `json:"days"`
	// TodayByHour holds the words of each hour of today, from midnight.
	TodayByHour []int `json:"todayByHour"`
	// PricesUpdated is the date of the price table, as YYYY-MM-DD.
	PricesUpdated string `json:"pricesUpdated"`
}

// UsageDay sums up one day.
type UsageDay struct {
	// Date is the local day, as YYYY-MM-DD.
	Date         string  `json:"date"`
	Words        int     `json:"words"`
	Dictations   int     `json:"dictations"`
	AudioSeconds float64 `json:"audioSeconds"`
}

// chartDays is how many days the Usage page gets: the 30 its chart can show,
// and the 30 before them, to compare with.
const chartDays = 60

// Summary returns the totals.
func (u *Usage) Summary(ctx context.Context) (UsageSummary, error) {
	s, err := u.engine.Usage(ctx)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	days, err := u.engine.UsageDays(ctx, chartDays)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	hours, err := u.engine.WordsByHour(ctx)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	out := UsageSummary{
		Today: totalsOf(s.Today), Week: totalsOf(s.Week), Month: totalsOf(s.Month), AllTime: totalsOf(s.AllTime),
		Days:          make([]UsageDay, len(days)),
		TodayByHour:   hours[:],
		PricesUpdated: usage.PricesUpdated,
	}
	for i, d := range days {
		out.Days[i] = UsageDay{Date: d.Date, Words: d.Words, Dictations: d.Dictations, AudioSeconds: d.Audio.Seconds()}
	}
	return out, nil
}

func totalsOf(t usage.Totals) Totals {
	return Totals{
		Dictations: t.Dictations, Words: t.Words, AudioSeconds: t.Audio.Seconds(), CostUSD: t.CostUSD,
		WordsPerMinute: t.WordsPerMinute(), SavedSeconds: t.TimeSaved().Seconds(),
	}
}

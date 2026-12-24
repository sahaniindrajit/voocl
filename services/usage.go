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
	// Year are the last 53 weeks, oldest first and ending today, for the
	// activity calendar.
	Year []UsageDay `json:"year"`
	// Streak counts days in a row with dictations.
	Streak UsageStreak `json:"streak"`
	// TodayByHour holds the words of each hour of today, from midnight.
	TodayByHour []int `json:"todayByHour"`
	// Apps are the apps dictated into, as far back as the history goes, the
	// most words first.
	Apps []UsageApp `json:"apps"`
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

// UsageStreak counts days in a row with at least one dictation.
type UsageStreak struct {
	// Current ends today, or yesterday while nothing was dictated yet today.
	Current int `json:"current"`
	// Longest is the longest run so far.
	Longest int `json:"longest"`
	// ActiveDays is how many days had a dictation.
	ActiveDays int `json:"activeDays"`
}

// UsageApp sums up one app.
type UsageApp struct {
	// Name is the app's name. Empty where it wasn't known.
	Name       string `json:"name"`
	Dictations int    `json:"dictations"`
	Words      int    `json:"words"`
}

// chartDays is how many days the Usage page gets: the 30 its chart can show,
// and the 30 before them, to compare with.
const chartDays = 60

// calendarDays is how many days the activity calendar gets: 53 weeks, so a
// year fits whatever weekday today is.
const calendarDays = 53 * 7

// Summary returns the totals.
func (u *Usage) Summary(ctx context.Context) (UsageSummary, error) {
	s, err := u.engine.Usage(ctx)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	year, err := u.engine.UsageDays(ctx, calendarDays)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	streak, err := u.engine.UsageStreaks(ctx)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	hours, err := u.engine.WordsByHour(ctx)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	apps, err := u.engine.WordsByApp(ctx)
	if err != nil {
		return UsageSummary{}, u.message(err)
	}
	out := UsageSummary{
		Today: totalsOf(s.Today), Week: totalsOf(s.Week), Month: totalsOf(s.Month), AllTime: totalsOf(s.AllTime),
		Year:          make([]UsageDay, len(year)),
		Streak:        UsageStreak{Current: streak.Current, Longest: streak.Longest, ActiveDays: streak.ActiveDays},
		TodayByHour:   hours[:],
		Apps:          make([]UsageApp, len(apps)),
		PricesUpdated: usage.PricesUpdated,
	}
	for i, d := range year {
		out.Year[i] = UsageDay{Date: d.Date, Words: d.Words, Dictations: d.Dictations, AudioSeconds: d.Audio.Seconds()}
	}
	for i, a := range apps {
		out.Apps[i] = UsageApp{Name: a.App, Dictations: a.Dictations, Words: a.Words}
	}
	// The chart's days are the end of the calendar's.
	out.Days = out.Year[max(len(out.Year)-chartDays, 0):]
	return out, nil
}

func totalsOf(t usage.Totals) Totals {
	return Totals{
		Dictations: t.Dictations, Words: t.Words, AudioSeconds: t.Audio.Seconds(), CostUSD: t.CostUSD,
		WordsPerMinute: t.WordsPerMinute(), SavedSeconds: t.TimeSaved().Seconds(),
	}
}

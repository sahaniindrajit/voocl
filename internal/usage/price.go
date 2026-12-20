package usage

import "time"

// PricesUpdated is when the price table was last checked against the
// providers' pricing pages.
const PricesUpdated = "2026-12-20"

const (
	perMillion = 1_000_000
	// typingSpeed is the words per minute the time saved is compared to.
	typingSpeed = 40
)

// transcribePrices are in US dollars per minute of audio.
var transcribePrices = map[string]float64{
	"gpt-transcribe":         0.0045,
	"gpt-4o-transcribe":      0.006,
	"gpt-4o-mini-transcribe": 0.003,
	"whisper-1":              0.006,
	"parakeet-tdt-0.6b-v2":   0,
}

type tokenPrice struct{ input, output float64 }

// cleanupPrices are in US dollars per million tokens.
var cleanupPrices = map[string]tokenPrice{
	"gpt-6-luna":       {0.10, 0.50},
	"claude-haiku-5-5": {0.10, 0.50},
}

// Cost estimates the price of one dictation in US dollars. known is false if
// a model isn't in the price table; its part counts as 0.
func Cost(transcribeModel string, audio time.Duration, cleanupModel string, inputTokens, outputTokens int) (usd float64, known bool) {
	known = true
	perMinute, ok := transcribePrices[transcribeModel]
	usd = perMinute * audio.Minutes()
	known = known && ok
	if cleanupModel != "" {
		p, ok := cleanupPrices[cleanupModel]
		usd += (p.input*float64(inputTokens) + p.output*float64(outputTokens)) / perMillion
		known = known && ok
	}
	return usd, known
}

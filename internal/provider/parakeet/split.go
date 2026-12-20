package parakeet

import "github.com/sahaniindrajit/voocl/internal/audio"

// Memory use grows steeply with the length of what's transcribed at once
// (5 minutes take over 5 GB), so longer recordings are split where the
// speaker pauses.
const (
	maxPiece  = 20 * sampleRate
	minPiece  = 8 * sampleRate
	minRest   = 2 * sampleRate
	frame     = sampleRate / 50 // 20 ms
	pauseSize = 10              // frames: look for 200 ms of quiet
)

// split cuts samples into pieces the model can handle.
func split(samples []int16) [][]int16 {
	var pieces [][]int16
	for len(samples) > maxPiece {
		cut := quietest(samples, minPiece, min(maxPiece, len(samples)-minRest))
		pieces = append(pieces, samples[:cut])
		samples = samples[cut:]
	}
	if len(samples) > 0 {
		pieces = append(pieces, samples)
	}
	return pieces
}

// quietest returns the middle of the quietest 200 ms between two offsets.
func quietest(samples []int16, from, to int) int {
	var levels []int
	for i := from; i+frame <= to; i += frame {
		sum := 0
		for _, s := range samples[i : i+frame] {
			sum += max(int(s), -int(s))
		}
		levels = append(levels, sum)
	}
	best, bestSum := 0, -1
	sum := 0
	for i, l := range levels {
		sum += l
		if i >= pauseSize {
			sum -= levels[i-pauseSize]
		}
		if i >= pauseSize-1 && (bestSum < 0 || sum < bestSum) {
			best, bestSum = i-pauseSize+1, sum
		}
	}
	return from + (best+pauseSize/2)*frame
}

// worthTranscribing is false for silent pieces, for which the model tends to
// invent words.
func worthTranscribing(piece []int16) bool {
	return !audio.Clip{Samples: piece, SampleRate: sampleRate}.IsSilent()
}

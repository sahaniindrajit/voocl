package parakeet

import "time"

// Memory use grows steeply with the length of what's transcribed at once
// (5 minutes take over 5 GB), so longer recordings are split where the
// speaker pauses.
const (
	maxPiece  = 20 * sampleRate
	minPiece  = 8 * sampleRate
	minRest   = 2 * sampleRate
	frame     = sampleRate / 50 // 20 ms
	pauseSize = 10              // frames: look for 200 ms of quiet
	// A clear pause is 400 ms long and much quieter than the speech around it.
	clearPause = 20
	quietRatio = 6
)

// split cuts samples into pieces the model can handle.
func split(samples []int16) [][]int16 {
	var pieces [][]int16
	for len(samples) > maxPiece {
		cut, _ := quietest(samples, minPiece, min(maxPiece, len(samples)-minRest), pauseSize)
		pieces = append(pieces, samples[:cut])
		samples = samples[cut:]
	}
	if len(samples) > 0 {
		pieces = append(pieces, samples)
	}
	return pieces
}

// finishedPart returns where to end the part that can be transcribed while
// the recording goes on, or 0 if it's too early. Up to the longest piece it
// waits for a clear pause: cut elsewhere, the model ends a sentence too soon.
func finishedPart(samples []int16) int {
	to := min(maxPiece, len(samples)-minRest)
	if to < minPiece+clearPause*frame {
		return 0
	}
	if cut, level := quietest(samples, minPiece, to, clearPause); level <= loudnessOf(samples[:to])/quietRatio {
		return cut
	}
	if to < maxPiece {
		return 0
	}
	cut, _ := quietest(samples, minPiece, to, pauseSize)
	return cut
}

const (
	// draftPause is how many frames of quiet make a pause worth a draft: 200 ms.
	// It's short, because people stop recording soon after the last word.
	draftPause = 10
	// maxDraftPause is the longest pause a draft waits for: 600 ms.
	maxDraftPause = 30
	// clicks is how many loud frames after a draft aren't speech yet: 80 ms.
	// Letting go of the keys can be heard, and a word takes longer.
	clicks = 4
	// alwaysQuiet is a level that's quiet in any recording.
	alwaysQuiet = 60
)

// pauseFor returns how many frames of quiet a draft that takes this long is
// worth. If the user goes on and then stops while a draft is being made, they
// wait for it, so a long one needs a pause that's more likely the end.
func pauseFor(draft time.Duration) int {
	const frameTime = time.Second * frame / sampleRate
	return min(max(int(draft/2/frameTime), draftPause), maxDraftPause)
}

// isPause reports whether samples end with a pause of that many frames after
// some speech.
func isPause(samples []int16, frames int) bool {
	end := len(samples) - frames*frame
	return end > 0 && loudnessOf(samples[end:]) <= loudnessOf(samples[:end])/quietRatio
}

// staysQuiet reports whether nothing was said after the pause that ends at from.
// It compares with the noise in that pause, not with the speech, so that a word
// said softly isn't missed.
func staysQuiet(samples []int16, from int) bool {
	noise := loudnessOf(samples[max(from-draftPause*frame, 0):from])
	loud := 0
	for i := from; i < len(samples); i += frame {
		if loudnessOf(samples[i:min(i+frame, len(samples))]) > max(3*noise, alwaysQuiet) {
			loud++
		}
	}
	return loud <= clicks
}

// quietest looks for the quietest place between two offsets that's size frames
// long. It returns its middle and its average level.
func quietest(samples []int16, from, to, size int) (middle, level int) {
	var levels []int
	for i := from; i+frame <= to; i += frame {
		levels = append(levels, loudnessOf(samples[i:i+frame]))
	}
	best, bestSum := 0, -1
	sum := 0
	for i, l := range levels {
		sum += l
		if i >= size {
			sum -= levels[i-size]
		}
		if i >= size-1 && (bestSum < 0 || sum < bestSum) {
			best, bestSum = i-size+1, sum
		}
	}
	return from + (best+size/2)*frame, bestSum / size
}

// loudnessOf returns the average level of samples.
func loudnessOf(samples []int16) int {
	sum := 0
	for _, s := range samples {
		sum += max(int(s), -int(s))
	}
	return sum / max(len(samples), 1)
}

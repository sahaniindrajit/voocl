#!/bin/bash
# Dictates into TextEdit with the local model, the way a person would, and
# checks what Voocl pasted. A virtual microphone hears a spoken sentence.
#
#   scripts/e2e/macos.sh bin/voocl.app results
#
# It replaces Voocl's settings and the audio devices, so it runs in CI only,
# where the job's processes may use the microphone and Accessibility. The
# results folder gets screenshots and the log.
set -euo pipefail

app=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
results=$2
here=$(cd "$(dirname "$0")" && pwd)
data="$HOME/Library/Application Support/Voocl"
log="$data/logs/voocl.log"
work=$(mktemp -d)
said="Hello from the Mac. This is a test of voice dictation."
mkdir -p "$results"

fail() {
	echo "FAILED: $1" >&2
	screencapture -x "$results/failed.png" || true
	cp "$log" "$results/" 2>/dev/null || true
	exit 1
}

# eventually waits up to 30 seconds for a command to succeed.
eventually() {
	for _ in $(seq 300); do
		if "$@" >/dev/null 2>&1; then return 0; fi
		sleep 0.1
	done
	return 1
}

# words prints the words of a text, one per line, in lower case.
words() {
	printf %s "$1" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z' '\n' | grep . || true
}

# heard succeeds if the text has all but one of the words that were said: the
# model can mishear a short word, like "Mac" as "back".
heard() {
	local have missed=0 w
	have=" $(words "$1" | tr '\n' ' ') "
	for w in $(words "$said"); do
		case $have in *" $w "*) ;; *) missed=$((missed + 1)) ;; esac
	done
	[ "$missed" -le 1 ]
}

[ -n "${CI:-}" ] || fail "this changes your settings and audio devices, so it only runs in CI"

prepare() {
	export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1
	(brew install --cask blackhole-2ch && brew install switchaudio-osx) >"$work/brew.log" 2>&1 &
	local brew=$!
	swiftc -O "$here/keys.swift" -o "$work/keys" &
	local swift=$!
	(cd "$here/../.." && go run ./scripts/e2e/model "$data/models") 2>"$work/model.log" || {
		cat "$work/model.log" >&2
		fail "the model didn't download"
	}
	wait "$swift" || fail "the key helper didn't build"
	wait "$brew" || {
		cat "$work/brew.log" >&2
		fail "BlackHole didn't install"
	}
	cat >"$data/settings.json" <<-EOF
		{"version": 2, "mode": "local", "onboardingDone": true, "sounds": false, "muteMedia": false,
		 "launchAtStartup": false, "telemetry": false}
	EOF
}

# use_blackhole makes the virtual device the microphone and the speakers, so
# what the speakers play, the microphone hears.
use_blackhole() {
	sudo killall coreaudiod || true # it finds the new device when it starts again
	eventually sh -c 'SwitchAudioSource -a | grep -q "BlackHole 2ch"' || fail "BlackHole doesn't show up"
	SwitchAudioSource -t input -s "BlackHole 2ch" >/dev/null
	SwitchAudioSource -t output -s "BlackHole 2ch" >/dev/null
	say -o "$work/speech.aiff" "$said"
}

dictate() {
	: >"$work/note.txt"
	open -a TextEdit "$work/note.txt"
	rm -f "$log"
	# Started from here, it shares the job's permissions; opened from the
	# Finder, it would have to ask for them.
	"$app/Contents/MacOS/voocl" --background >"$work/voocl.out" 2>&1 &
	voocl=$!
	eventually grep -q "watching the keyboard" "$log" || fail "Voocl doesn't watch the keyboard"
	open -a TextEdit
	eventually sh -c "[ \"\$('$work/keys' front)\" = TextEdit ]" || fail "TextEdit isn't in front"
	printf before | pbcopy

	"$work/keys" hold
	sleep 0.4
	afplay "$work/speech.aiff" &
	sleep 1
	screencapture -x "$results/listening.png"
	wait $!
	sleep 0.4
	"$work/keys" release

	eventually sh -c "[ -n \"\$('$work/keys' text TextEdit)\" ]" || fail "nothing was pasted"
	sleep 1 # the rest of the text
	screencapture -x "$results/pasted.png"
	text=$("$work/keys" text TextEdit)
	echo "Said:   $said"
	echo "Pasted: $text"
	heard "$text" || fail "the pasted text isn't what was said"
	eventually sh -c '[ "$(pbpaste)" = before ]' || fail "the clipboard wasn't put back"
	grep -q "dictation done" "$log" || fail "the log doesn't show the dictation"
}

stop() {
	kill "$voocl"
	wait "$voocl" || true
	grep -q "msg=stopped" "$log" || fail "Voocl didn't stop cleanly"
	cp "$log" "$results/"
}

prepare
use_blackhole
dictate
stop
echo "ok"

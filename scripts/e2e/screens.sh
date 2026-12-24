#!/bin/bash
# Opens every page of the real app with made-up data, in light and dark, and
# saves pictures of the window. They show how the system's own web view draws
# it. Build the frontend first.
#
#   scripts/e2e/screens.sh results
#
# On macOS it replaces Voocl's settings and history, so there it runs in CI
# only. On Linux it uses folders and screens of its own. The speech model has to
# be in Voocl's folder already, or the pages ask to download it.
set -euo pipefail

mkdir -p "$1"
results=$(cd "$1" && pwd)
root=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
system=$(uname -s)

# A page of the window, and yes if it's longer than the window.
pages="home:/:yes dictionary:/dictionary:no snippets:/snippets:no style:/style:yes usage:/usage:yes
	settings-general:/settings/general:yes settings-shortcuts:/settings/shortcuts:no
	settings-transcription:/settings/transcription:no settings-about:/settings/about:no"

fail() {
	echo "FAILED: $1" >&2
	[ ! -f "${log:-}" ] || cat "$log" >&2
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

prepare() {
	cd "$root"
	go build -o "$work/sample" ./scripts/e2e/sample
	if [ "$system" = Darwin ]; then
		[ -n "${CI:-}" ] || fail "this replaces your settings and history, so it only runs in CI"
		export MACOSX_DEPLOYMENT_TARGET=12.0 CGO_CFLAGS=-mmacosx-version-min=12.0 CGO_LDFLAGS=-mmacosx-version-min=12.0
		cp -R bin/voocl.app "$work/voocl.app"
		app="$work/voocl.app/Contents/MacOS/voocl"
		swiftc -O scripts/e2e/keys.swift -o "$work/keys"
	else
		app="$work/voocl"
	fi
	go build -tags production,e2e -trimpath -buildvcs=false -o "$app" .
	if [ "$system" = Darwin ]; then codesign --force --deep --sign - "$work/voocl.app"; fi
}

# folders sets where the app keeps its files while it has the theme $1.
folders() {
	if [ "$system" = Darwin ]; then
		config="$HOME/Library/Application Support/Voocl"
		log="$config/logs/voocl.log"
		return
	fi
	export XDG_CONFIG_HOME="$work/$1/config" XDG_DATA_HOME="$work/$1/data"
	unset WAYLAND_DISPLAY
	config=$XDG_CONFIG_HOME/Voocl
	log=$XDG_DATA_HOME/Voocl/logs/voocl.log
	mkdir -p "$XDG_DATA_HOME/Voocl"
	ln -sfn "$models" "$XDG_DATA_HOME/Voocl/models"
}

# start opens the window on a page.
start() {
	rm -f "$log"
	VOOCL_PAGE="#$1" "$app" >"$work/$theme.out" 2>&1 &
	voocl=$!
	if [ "$system" = Darwin ]; then
		eventually "$work/keys" window "$voocl" || fail "the window doesn't open"
		eventually "$work/keys" activate "$voocl" || fail "the window doesn't come to the front"
	else
		eventually xdotool search --onlyvisible --name '^Voocl$' || fail "the window doesn't open"
	fi
	sleep 1.5
}

stop() {
	# The page asks for everything it shows as it opens. The setup also asks for
	# a microphone, and these computers may have none.
	! grep "request from the window failed" "$log" | grep -qv "start microphone" || fail "a page couldn't load"
	kill "$voocl"
	wait "$voocl" || true
}

capture() {
	if [ "$system" = Darwin ]; then
		screencapture -x -o -l "$("$work/keys" window "$voocl")" "$1"
	else
		import -window root "$1"
	fi
}

# picture saves the window once it has stopped changing.
picture() {
	local file="$results/$1-$theme.png" before="$work/$theme-before.png"
	capture "$file"
	for _ in $(seq 10); do
		mv "$file" "$before"
		sleep 0.4
		capture "$file"
		cmp -s "$file" "$before" && break
	done
	[ -s "$file" ] || fail "no picture of $1"
	echo "$1-$theme.png"
}

# different fails if two pictures are the same, such as when a click did nothing.
different() {
	local file sum seen=
	for file in "$results"/*-"$theme.png"; do
		sum=$(cksum <"$file")
		case $seen in *"[$sum]"*) fail "$(basename "$file") is the same as another picture" ;; esac
		seen="$seen[$sum]"
	done
}

scroll_down() {
	if [ "$system" = Darwin ]; then
		"$work/keys" scroll "$voocl"
	else
		xdotool mousemove 700 500 click --repeat 40 --delay 5 5
	fi
	sleep 0.5
}

# next goes on in the setup: with Enter from the welcome, and then with
# Continue, 100 by 38 from the window's bottom right.
next() {
	if [ "$system" = Darwin ]; then
		if [ "$1" = welcome ]; then "$work/keys" enter; else "$work/keys" click "$voocl" 100 38; fi
	elif [ "$1" = welcome ]; then
		xdotool search --onlyvisible --name '^Voocl$' windowfocus --sync key Return
	else
		xdotool mousemove $((1040 - 100)) $((720 - 38)) click 1
	fi
	sleep 1
}

# pictures saves every page with the theme $1.
pictures() {
	theme=$1
	folders "$theme"
	rm -f "$config"/settings.json "$config"/voocl.db*
	"$work/sample" "$config" "$theme"
	local page name path long
	for page in $pages; do
		IFS=: read -r name path long <<<"$page"
		start "$path"
		picture "$name"
		if [ "$long" = yes ]; then
			scroll_down
			picture "$name-bottom"
		fi
		stop
	done
	rm -f "$config"/settings.json "$config"/voocl.db*
	"$work/sample" "$config" "$theme" setup
	start /
	picture setup-welcome
	next welcome
	picture setup-microphone
	next microphone
	picture setup-mode
	next mode
	picture setup-shortcut
	stop
	different
}

# with_screen runs this script for one theme on a screen of the window's size,
# with a session and an unlocked keyring like a desktop has. Without -noreset the
# screen restarts when the app quits, and the next one may fail to connect.
with_screen() {
	xvfb-run -a -s "-screen 0 1040x720x24 -noreset" dbus-run-session -- bash -c '
		printf screens | gnome-keyring-daemon --unlock --components=secrets >/dev/null
		exec "$0" "$@"' "$root/scripts/e2e/screens.sh" "$results" "$1" "$work"
}

if [ $# -eq 3 ]; then # called by with_screen
	trap - EXIT
	work=$3
	app=$work/voocl
	pictures "$2"
	exit
fi
prepare
if [ "$system" = Darwin ]; then
	pictures light
	pictures dark
else
	export models=${XDG_DATA_HOME:-$HOME/.local/share}/Voocl/models # before HOME changes
	[ -d "$models" ] || fail "the speech model isn't in $models"
	export GNOME_KEYRING_CONTROL='' HOME="$work/home"
	mkdir -p "$HOME"
	with_screen light &
	light=$!
	with_screen dark
	wait "$light"
fi

#!/bin/bash
# Installs, updates, starts and removes the packages in a folder with
# install.sh. It changes the system, so it's for CI and containers:
#
#   scripts/install_test.sh bin [deb|rpm|appimage ...]
#   scripts/install_test.sh bin macos
set -euo pipefail

folder=$(mktemp -d)
cp "$1"/voocl-* "$folder"
shift
sum() { if [ "$(uname -s)" = Darwin ]; then shasum -a 256 "$@"; else sha256sum "$@"; fi; }
(cd "$folder" && sum voocl-* >checksums.txt)
export VOOCL_DOWNLOAD_URL="file://$folder" VOOCL_NO_START=1
script=$(dirname "$0")/install.sh
log=$HOME/.local/share/Voocl/logs/voocl.log
autostart=$HOME/.config/autostart/io.github.sahaniindrajit.voocl.desktop
if [ "$(uname -s)" = Darwin ]; then
	log="$HOME/Library/Application Support/Voocl/logs/voocl.log"
fi

fail() {
	echo "FAILED: $1" >&2
	[ ! -f "$log" ] || cat "$log" >&2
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

# start runs an app and waits until its window shows a page.
start() {
	rm -f "$log"
	if [ "$kind" = macos ]; then
		open "$1"
		eventually pgrep -f com.apple.WebKit.WebContent || fail "$1 doesn't show its window"
	else
		xvfb-run -a dbus-run-session -- "$1" &
		eventually pgrep -x WebKitWebProces || fail "$1 doesn't show its window"
		eventually grep -q "^Exec=\"$1\" --background" "$autostart" || fail "$1 doesn't start with the system"
	fi
	sleep 2 # a crash of the window takes a moment
	pgrep -x voocl >/dev/null || fail "$1 ended by itself"
	! grep -q "starting with the system" "$log" || fail "$1 doesn't start with the system"
}

check_stopped() {
	if [ "$kind" = macos ]; then
		eventually sh -c '! pgrep -x voocl' || fail "Voocl is still running"
	else
		wait || true
	fi
	grep -q "msg=stopped" "$log" || fail "the script didn't let Voocl finish"
}

for kind in "$@"; do
	echo "== $kind"
	export VOOCL_KIND=$kind
	app=/usr/bin/voocl
	[ "$kind" != appimage ] || app=$HOME/.local/bin/voocl
	[ "$kind" != macos ] || app=/Applications/Voocl.app

	mv "$folder/checksums.txt" "$folder/right.txt"
	sed 's/^......../00000000/' "$folder/right.txt" >"$folder/checksums.txt"
	if sh "$script" 2>/dev/null; then fail "a damaged download was installed"; fi
	[ ! -e "$app" ] || fail "a damaged download left files"
	mv "$folder/right.txt" "$folder/checksums.txt"

	sh "$script"
	start "$app"
	if [ "$kind" = deb ] && [ -e /sys/kernel/security/apparmor/profiles ] && grep -q "without a sandbox" "$log"; then
		fail "the AppArmor profile doesn't let the window have a sandbox"
	fi
	sh "$script" # an update, while Voocl runs
	check_stopped
	start "$app"
	sh "$script" --uninstall
	check_stopped
	[ ! -e "$app" ] && [ ! -e "$autostart" ] || fail "files are left"
done
echo "ok"

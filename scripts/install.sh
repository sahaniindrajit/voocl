#!/bin/sh
# Installs Voocl on Linux or macOS, or updates it:
#
#   curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh
#
# Debian, Ubuntu, Fedora and openSUSE get a package, which asks for your
# password. Other Linux systems get an AppImage in ~/.local/bin, without a
# password. Macs get Voocl.app in Applications.
#
# To remove Voocl, add "-s -- --uninstall" after "sh".
#
# Optional variables:
#   VOOCL_KIND=appimage     deb, rpm or appimage instead of what fits the system (Linux)
#   VOOCL_VERSION=0.1.0     that version instead of the latest
#   VOOCL_NO_START=1        doesn't start Voocl afterwards
#   VOOCL_DOWNLOAD_URL=...  another place with the release files (tests)
set -eu

id=io.github.sahaniindrajit.voocl
releases=https://github.com/sahaniindrajit/voocl/releases
app="$HOME/.local/bin/voocl"
data="${XDG_DATA_HOME:-$HOME/.local/share}"
config="${XDG_CONFIG_HOME:-$HOME/.config}"
mac_file=voocl-macos.zip

fail() {
	echo "$1" >&2
	exit 1
}

has() { command -v "$1" >/dev/null 2>&1; }

as_root() {
	if [ "$(id -u)" = 0 ]; then "$@"; elif has sudo; then sudo "$@"; else fail "Run this as root: $*"; fi
}

# download tries again when the connection fails: some networks lose the way to
# GitHub's file server now and then.
download() {
	if has curl; then curl -fsSL --connect-timeout 20 --retry 4 --retry-delay 2 -o "$2" "$1"; elif has wget; then wget -qO "$2" "$1"; else fail "Install curl first."; fi ||
		fail "Downloading $1 failed. Try again, or use another network: some block GitHub's file server."
}

check_system() {
	[ "$(uname -s) $(uname -m)" = "Linux x86_64" ] || fail "Voocl for Linux needs a 64-bit Intel or AMD processor."
	version=$(getconf GNU_LIBC_VERSION 2>/dev/null | cut -d' ' -f2)
	oldest=$(printf '%s\n' 2.38 "${version:-0}" | sort -V | head -n1)
	[ "$oldest" = 2.38 ] || fail "This system is too old. Voocl needs Ubuntu 24.04, Debian 13, Fedora 40 or something as new."
}

find_kind() {
	if has apt-get; then echo deb; elif has dnf || has zypper; then echo rpm; else echo appimage; fi
}

on_mac() { [ "$(uname -s)" = Darwin ]; }

# find_app prints the process IDs of Voocl. An AppImage has another process of
# that name, which provides the app's files for as long as it runs.
find_app() {
	for pid in $(pgrep -x -u "$(id -u)" voocl); do
		if on_mac; then
			case $(ps -o comm= -p "$pid") in */Voocl.app/Contents/MacOS/voocl) echo "$pid" ;; esac
		else
			case $(readlink "/proc/$pid/exe") in */usr/bin/voocl*) echo "$pid" ;; esac
		fi
	done
}

stop_app() {
	for _ in 1 2 3 4 5 6 7 8 9 10; do
		pids=$(find_app)
		[ -n "$pids" ] || return 0
		# shellcheck disable=SC2086 # there can be several
		kill $pids 2>/dev/null || true
		sleep 0.5
	done
}

# check_appimage looks for what the AppImage can't bring itself.
check_appimage() {
	has fusermount3 || has fusermount || fail "AppImages need FUSE. Install the package fuse3 and try again."
	libraries=$(PATH="$PATH:/sbin:/usr/sbin" ldconfig -p 2>/dev/null) || return 0
	case $libraries in
	*libGLESv2.so.2*) ;;
	*) fail "Voocl needs the library libGLESv2.so.2. Install the package libgles2, libglvnd-gles or libglvnd and try again." ;;
	esac
}

install_appimage() {
	mkdir -p "$(dirname "$app")" "$data/applications" "$data/icons/hicolor/256x256/apps"
	chmod +x "$1"
	mv -f "$1" "$app"
	for file in "$id.desktop" .DirIcon; do
		(cd "$temp" && "$app" --appimage-extract "$file" >/dev/null)
	done
	cp "$temp/squashfs-root/.DirIcon" "$data/icons/hicolor/256x256/apps/$id.png"
	sed "s|^Exec=.*|Exec=\"$app\"|" "$temp/squashfs-root/$id.desktop" >"$data/applications/$id.desktop"
}

# mac_app prints where Voocl.app is, or goes: Applications, or the one in the
# home folder for people who may not change Applications.
mac_app() {
	for folder in /Applications "$HOME/Applications"; do
		[ ! -d "$folder/Voocl.app" ] || {
			echo "$folder/Voocl.app"
			return
		}
	done
	if [ -w /Applications ]; then echo /Applications/Voocl.app; else echo "$HOME/Applications/Voocl.app"; fi
}

check_mac() {
	major=$(sw_vers -productVersion | cut -d. -f1)
	[ "$major" -ge 12 ] || fail "Voocl needs macOS 12 Monterey or newer."
}

# check_sum checks the files in a list in the format of sha256sum. macOS has
# a sha256sum of its own, with other options.
check_sum() {
	if on_mac || ! has sha256sum; then shasum -a 256 -c -s; else sha256sum -c --status; fi
}

# fetch downloads a file of the release into $temp and checks it.
fetch() {
	if [ -n "${VOOCL_DOWNLOAD_URL:-}" ]; then
		source=$VOOCL_DOWNLOAD_URL
	elif [ -n "${VOOCL_VERSION:-}" ]; then
		source=$releases/download/v${VOOCL_VERSION#v}
	else
		source=$releases/latest/download
	fi
	temp=$(mktemp -d)
	trap 'rm -rf "$temp"' EXIT
	chmod 755 "$temp" # apt reads the package as another user
	echo "Downloading Voocl ..."
	download "$source/checksums.txt" "$temp/checksums.txt"
	download "$source/$1" "$temp/$1"
	(cd "$temp" && grep -F "  $1" checksums.txt | check_sum) ||
		fail "$1 is damaged: its checksum is wrong. Nothing was installed, try again."
}

install_mac() {
	check_mac
	fetch "$mac_file"
	stop_app
	app=$(mac_app)
	updating=
	[ ! -d "$app" ] || updating=1
	mkdir -p "$(dirname "$app")"
	rm -rf "$app"
	ditto -x -k "$temp/$mac_file" "$(dirname "$app")"
	xattr -dr com.apple.quarantine "$app" 2>/dev/null || true
	if [ -n "$updating" ]; then
		# macOS doesn't apply the old Accessibility switch to a new version, but
		# keeps showing it on. Without it, macOS asks again.
		tccutil reset Accessibility "$id" >/dev/null 2>&1 || true
	fi
	[ -n "${VOOCL_NO_START:-}" ] || open "$app"
	echo "Voocl is installed in $(dirname "$app"). It's in the menu bar while it runs."
	[ -z "$updating" ] || echo "macOS asks for Accessibility again after an update: in Voocl's settings, click Open System Settings and switch on Voocl."
}

uninstall_mac() {
	stop_app
	rm -rf /Applications/Voocl.app "$HOME/Applications/Voocl.app" "$HOME/Library/LaunchAgents/$id.plist"
	tccutil reset Accessibility "$id" >/dev/null 2>&1 || true
	echo "Voocl is removed. Your settings, history and the speech model are still there. To delete them too:"
	echo "  rm -r \"$HOME/Library/Application Support/Voocl\""
}

install() {
	if on_mac; then
		install_mac
		return
	fi
	check_system
	kind=${VOOCL_KIND:-$(find_kind)}
	case $kind in
	deb | rpm) file=voocl-linux-amd64.$kind ;;
	appimage)
		check_appimage
		file=voocl-linux-amd64.AppImage
		;;
	*) fail "VOOCL_KIND is deb, rpm or appimage." ;;
	esac
	fetch "$file"

	stop_app
	case $kind in
	deb) as_root apt-get install -y --reinstall "$temp/$file" ;;
	rpm)
		if has dnf; then
			as_root dnf install -y "$temp/$file"
		else
			as_root zypper --non-interactive install --allow-unsigned-rpm "$temp/$file"
		fi
		;;
	appimage) install_appimage "$temp/$file" ;;
	esac

	if [ -z "${VOOCL_NO_START:-}" ] && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
		[ "$kind" = appimage ] || app=/usr/bin/voocl
		setsid "$app" >/dev/null 2>&1 </dev/null &
	fi
	echo "Voocl is installed. It's with your other apps, and next to the clock while it runs."
}

uninstall() {
	if on_mac; then
		uninstall_mac
		return
	fi
	stop_app
	if has dpkg && dpkg -s voocl >/dev/null 2>&1; then
		as_root apt-get purge -y voocl
	elif has rpm && rpm -q voocl >/dev/null 2>&1; then
		if has dnf; then as_root dnf remove -y voocl; else as_root zypper --non-interactive remove voocl; fi
	fi
	rm -f "$app" "$data/applications/$id.desktop" "$data/icons/hicolor/256x256/apps/$id.png" "$config/autostart/$id.desktop"
	echo "Voocl is removed. Your settings, history and the speech model are still there. To delete them too:"
	echo "  rm -r \"$config/Voocl\" \"$data/Voocl\""
}

# At the end, so that nothing happens if the download of this script stops
# halfway.
case ${1:-} in
"") install ;;
--uninstall) uninstall ;;
*) fail "Unknown option $1. The only one is --uninstall." ;;
esac

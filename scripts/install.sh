#!/bin/sh
# Installs Voocl on Linux, or updates it:
#
#   curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh
#
# Debian, Ubuntu, Fedora and openSUSE get a package, which asks for your
# password. Other systems get an AppImage in ~/.local/bin, without a password.
#
# To remove Voocl, add "-s -- --uninstall" after "sh".
#
# Optional variables:
#   VOOCL_KIND=appimage     deb, rpm or appimage instead of what fits the system
#   VOOCL_VERSION=0.1.0     that version instead of the latest
#   VOOCL_NO_START=1        doesn't start Voocl afterwards
#   VOOCL_DOWNLOAD_URL=...  another place with the release files (tests)
set -eu

id=io.github.sahaniindrajit.voocl
releases=https://github.com/sahaniindrajit/voocl/releases
app="$HOME/.local/bin/voocl"
data="${XDG_DATA_HOME:-$HOME/.local/share}"
config="${XDG_CONFIG_HOME:-$HOME/.config}"

fail() {
	echo "$1" >&2
	exit 1
}

has() { command -v "$1" >/dev/null 2>&1; }

as_root() {
	if [ "$(id -u)" = 0 ]; then "$@"; elif has sudo; then sudo "$@"; else fail "Run this as root: $*"; fi
}

download() {
	if has curl; then curl -fsSL -o "$2" "$1"; elif has wget; then wget -qO "$2" "$1"; else fail "Install curl first."; fi ||
		fail "Downloading $1 failed. Check your internet connection and try again."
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

# find_app prints the process IDs of Voocl. An AppImage has another process of
# that name, which provides the app's files for as long as it runs.
find_app() {
	for pid in $(pgrep -x -u "$(id -u)" voocl); do
		case $(readlink "/proc/$pid/exe") in */usr/bin/voocl*) echo "$pid" ;; esac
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

install() {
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
	download "$source/$file" "$temp/$file"
	(cd "$temp" && grep -F "  $file" checksums.txt | sha256sum -c --status) ||
		fail "$file is damaged: its checksum is wrong. Nothing was installed, try again."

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

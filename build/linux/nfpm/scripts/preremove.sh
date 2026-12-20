#!/bin/sh
if [ "$1" = remove ] && [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
	apparmor_parser --remove /etc/apparmor.d/voocl || true
fi

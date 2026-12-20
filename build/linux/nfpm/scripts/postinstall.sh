#!/bin/sh
# Lets Voocl's window use a sandbox from the first start. Systems without
# AppArmor don't need it.
if [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
	apparmor_parser --replace /etc/apparmor.d/voocl || true
fi

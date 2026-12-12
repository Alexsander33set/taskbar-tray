#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
testdir=$(mktemp -d)
trap 'rm -rf "$testdir"' EXIT
export LC_ALL="${TRAY_TEST_LOCALE:-en_US.UTF-8}" LANGUAGE="${TRAY_TEST_LANGUAGE:-en}"
export MESA_SHADER_CACHE_DISABLE=true
export TRAY_FIXTURE="$PWD/tests/indicator.py"
export XDG_STATE_HOME="$testdir/state" XDG_RUNTIME_DIR="$testdir/run" XDG_DATA_HOME="$testdir/data" XDG_CONFIG_HOME="$testdir/config" XDG_CACHE_HOME="$testdir/cache" GSETTINGS_BACKEND=keyfile
mkdir -m 700 "$XDG_RUNTIME_DIR"
extensions="$XDG_DATA_HOME/gnome-shell/extensions"
tray="$extensions/taskbar-tray@sander.local"
driver="$extensions/tray-test@local"
mkdir -p "$tray" "$driver"
gnome-extensions pack --extra-source=LICENSE --podir=po --out-dir="$testdir" .
python3 tests/package.py "$testdir/taskbar-tray@sander.local.shell-extension.zip"
unzip -q "$testdir/taskbar-tray@sander.local.shell-extension.zip" -d "$tray"
glib-compile-schemas "$tray/schemas"
cp tests/driver.js "$driver/extension.js"
echo '{"uuid":"tray-test@local","name":"Tray test","description":"Integration test","shell-version":["46"]}' > "$driver/metadata.json"
if [[ -n "${TRAY_TEST_CLIPBOARD_EXTENSION:-}" ]]; then
    ln -s "$TRAY_TEST_CLIPBOARD_EXTENSION" "$extensions/clipboard-indicator@tudmotu.com"
fi
dbus-run-session -- bash -eu <<'SESSION'
schema=org.gnome.shell.extensions.taskbar-tray
schema_dir="$XDG_DATA_HOME/gnome-shell/extensions/taskbar-tray@sander.local/schemas"
legacy='appindicator-:1.19@/org/ayatana/NotificationItem/steam'
gsettings --schemadir "$schema_dir" set "$schema" catalog "{'app:$legacy': 'Steam'}"
gsettings --schemadir "$schema_dir" set "$schema" placement "{'app:$legacy': true}"
gsettings --schemadir "$schema_dir" set "$schema" order "['$legacy']"
gsettings set org.gnome.shell enabled-extensions '["zorin-taskbar@zorinos.com","zorin-appindicator@zorinos.com","clipboard-indicator@tudmotu.com","taskbar-tray@sander.local","tray-test@local"]'
gnome-shell --wayland --headless --virtual-monitor 1024x768 --no-x11 --sm-disable >"$XDG_RUNTIME_DIR/shell.log" 2>&1 &
shell_pid=$!
trap 'kill "$shell_pid" 2>/dev/null || true; wait "$shell_pid" 2>/dev/null || true' EXIT
for i in {1..100}; do [[ -S "$XDG_RUNTIME_DIR/wayland-0" ]] && break; sleep .1; done
WAYLAND_DISPLAY=wayland-0 GDK_BACKEND=wayland /usr/bin/python3 tests/window.py &
WAYLAND_DISPLAY=wayland-0 GDK_BACKEND=wayland dbus-update-activation-environment WAYLAND_DISPLAY GDK_BACKEND
for i in {1..500}; do kill -0 "$shell_pid" 2>/dev/null || { tail -25 "$XDG_RUNTIME_DIR/shell.log"; exit 1; }; grep -Eq 'TRAY (PASS|FAIL)' "$XDG_RUNTIME_DIR/shell.log" && break; sleep .1; done
grep -E 'TRAY |JS ERROR' "$XDG_RUNTIME_DIR/shell.log"
grep -q 'TRAY PASS' "$XDG_RUNTIME_DIR/shell.log"
if grep -EA10 'TRAY FAIL|JS ERROR' "$XDG_RUNTIME_DIR/shell.log"; then exit 1; fi
SESSION

#!/bin/bash
# Installs Hermit (the fork of Happy Desktop) and the fork's Happy Agent daemon on this Mac.
#
#   bash scripts/install-hermit-local.sh                        # install
#   bash scripts/install-hermit-local.sh --stop-running-daemon  # also stop the running daemon first (see below)
#
# Build the two inputs first (docs/devices.md, "Build and install Hermit on a Mac"):
#   Hermit.app, with `pnpm desktop:mac:local` in this repository, and the daemon binary,
#   with `pnpm build:bun` in the agent repository checked out beside this one.
#
# What it does, in order:
#   1. Refuses to run unless every input exists and is the expected build.
#   2. Backs up ~/.happy/agent to ~/.happy/agent-backup-<date> (SQLite databases are
#      copied with sqlite3's online .backup, so a running daemon is fine).
#   3. Registers the daemon binary as ~/.happy/dist/version/<version>+local.N/happy-agent
#      and selects it in ~/.happy/dist/config.json, keeping every downloadedVersions entry.
#      The config as it was before the first Hermit install is kept in
#      ~/.happy/dist/config.json.before-hermit.
#   4. Copies Hermit.app to /Applications, replacing only an older Hermit.app (bot.hermit.desktop).
#
# It never uses sudo, never launches the app, and deletes nothing except an older
# /Applications/Hermit.app and its own temporary files. Running it twice is safe.
#
# By default the daemon that is running now keeps running: Hermit attaches to it when it
# opens. With --stop-running-daemon the script first asks it to stop with the daemon's own
# `stop` command (it drains running work first), so the next Hermit launch starts the
# registered binary instead.
#
# Every location can be overridden, also for a dry run:
#   HERMIT_APP_SOURCE, HERMIT_AGENT_CHECKOUT (default ../hermit-agent), HERMIT_AGENT_BINARY,
#   HERMIT_AGENT_VERSION (default: the version the binary reports),
#   HERMIT_HAPPY_HOME (default ~/.happy), HERMIT_APPLICATIONS_DIR (default /Applications)

set -euo pipefail
umask 077

REPOSITORY="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_SOURCE="${HERMIT_APP_SOURCE:-$REPOSITORY/packages/happy-desktop-electron/release/standard/mac-arm64/Hermit.app}"
AGENT_CHECKOUT="${HERMIT_AGENT_CHECKOUT:-$REPOSITORY/../hermit-agent}"
AGENT_BINARY="${HERMIT_AGENT_BINARY:-$AGENT_CHECKOUT/packages/happy-agent/dist/bin/happy-agent-darwin-arm64}"
AGENT_VERSION="${HERMIT_AGENT_VERSION:-}"
HAPPY_HOME="${HERMIT_HAPPY_HOME:-$HOME/.happy}"
APPLICATIONS="${HERMIT_APPLICATIONS_DIR:-/Applications}"
APP_ID="bot.hermit.desktop"
STOP_DAEMON=0

for argument in "$@"; do
    case "$argument" in
        --stop-running-daemon) STOP_DAEMON=1 ;;
        *) echo "Unknown option: $argument" >&2; exit 2 ;;
    esac
done

AGENT_DIR="$HAPPY_HOME/agent"
DIST_DIR="$HAPPY_HOME/dist"
VERSIONS_DIR="$DIST_DIR/version"
CONFIG="$DIST_DIR/config.json"
CONFIG_BEFORE="$DIST_DIR/config.json.before-hermit"
TARGET_APP="$APPLICATIONS/Hermit.app"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$HAPPY_HOME/agent-backup-$STAMP"
TEMPORARY=()

fail() { echo "install-hermit-local: $*" >&2; exit 1; }
step() { echo; echo "== $*"; }
did() { echo "   $*"; }
cleanup() {
    local path
    for path in ${TEMPORARY[@]+"${TEMPORARY[@]}"}; do rm -rf -- "$path"; done
}
trap cleanup EXIT

# ---------------------------------------------------------------- 1. refuse on missing inputs
step "Checking inputs"
[ "$(id -u)" -ne 0 ] || fail "do not run this as root or with sudo."
[ "$(uname -s)" = "Darwin" ] || fail "this installer is for macOS."
[ "$(uname -m)" = "arm64" ] || fail "Hermit.app and the daemon were built for Apple silicon (arm64)."
for tool in sqlite3 python3 ditto codesign /usr/libexec/PlistBuddy; do
    command -v "$tool" >/dev/null 2>&1 || fail "required tool missing: $tool"
done
python3 -c 'import json' 2>/dev/null || fail "python3 does not run."

[ -d "$APP_SOURCE/Contents" ] || fail "Hermit.app not found: $APP_SOURCE"
source_id="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP_SOURCE/Contents/Info.plist" 2>/dev/null || true)"
[ "$source_id" = "$APP_ID" ] || fail "$APP_SOURCE is not Hermit (bundle id '$source_id', expected $APP_ID)."
codesign --verify --deep --strict "$APP_SOURCE" 2>/dev/null || fail "$APP_SOURCE fails codesign --verify; rebuild it."
did "app:    $APP_SOURCE ($source_id)"

[ -f "$AGENT_BINARY" ] && [ -x "$AGENT_BINARY" ] || fail "daemon binary missing or not executable: $AGENT_BINARY"
reported="$("$AGENT_BINARY" --version 2>/dev/null || true)"
case "$reported" in
    "Happy Agent "*) ;;
    *) fail "the daemon binary does not report a Happy Agent version (it said '$reported')." ;;
esac
if [ -z "$AGENT_VERSION" ]; then
    AGENT_VERSION="${reported#Happy Agent }"
fi
[ "$reported" = "Happy Agent $AGENT_VERSION" ] ||
    fail "the daemon binary reports '$reported', expected 'Happy Agent $AGENT_VERSION'."
case "$AGENT_VERSION" in
    "" | *[!0-9A-Za-z.+-]*) fail "the daemon version '$AGENT_VERSION' is not a version this installer can register." ;;
    0.0.0*) fail "the daemon binary reports 0.0.0; build it with HAPPY_AGENT_RELEASE_VERSION set (see docs/devices.md)." ;;
esac
did "daemon: $AGENT_BINARY ($reported)"

[ -d "$AGENT_DIR" ] || fail "no daemon data at $AGENT_DIR; refusing to install over a home it cannot back up."
did "data:   $AGENT_DIR"

if [ -e "$TARGET_APP" ]; then
    existing_id="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$TARGET_APP/Contents/Info.plist" 2>/dev/null || true)"
    [ "$existing_id" = "$APP_ID" ] ||
        fail "$TARGET_APP exists but is not Hermit (bundle id '$existing_id'); leaving it alone."
    if pgrep -f "$TARGET_APP/Contents/MacOS/" >/dev/null 2>&1; then
        fail "Hermit is running from $TARGET_APP; quit it and run this again."
    fi
fi
[ -d "$APPLICATIONS" ] && [ -w "$APPLICATIONS" ] || fail "$APPLICATIONS is not writable without sudo."

# ---------------------------------------------------------------- optional: stop the daemon
if [ "$STOP_DAEMON" -eq 1 ]; then
    step "Stopping the running daemon"
    # The daemon's own stop command, against this data home. It drains running work first.
    HAPPY_HOME_DIR="$HAPPY_HOME" "$AGENT_BINARY" stop || fail "the daemon did not stop; nothing was changed."
    did "stopped the daemon at $AGENT_DIR"
fi

# ---------------------------------------------------------------- 2. back up the data
step "Backing up $AGENT_DIR"
[ ! -e "$BACKUP" ] || fail "$BACKUP already exists."
backup_partial="$BACKUP.partial"
TEMPORARY+=("$backup_partial")
mkdir -m 700 "$backup_partial"
(
    cd "$AGENT_DIR"
    # Directories first, then every regular file except live database files and sockets.
    find . -type d ! -name . -print0 | while IFS= read -r -d '' directory; do
        mkdir -p -m 700 "$backup_partial/$directory"
    done
    find . -type f ! -name '*.sqlite' ! -name '*.sqlite-wal' ! -name '*.sqlite-shm' \
        ! -name '*.sqlite-journal' -print0 | while IFS= read -r -d '' file; do
        cp -p "$file" "$backup_partial/$file"
    done
    # Each database through SQLite's online backup: a consistent copy even while it is written.
    find . -type f -name '*.sqlite' -print0 | while IFS= read -r -d '' database; do
        # Read-only, so closing this connection never checkpoints or changes the live database.
        # A WAL database whose daemon has stopped cleanly has no -shm file, and a read-only
        # connection cannot create one. With no -shm nothing has it open, so it is then copied
        # as immutable.
        if ! sqlite3 -readonly "$database" ".timeout 10000" ".backup '$backup_partial/$database'" 2>/dev/null; then
            [ ! -e "$database-shm" ] || fail "could not back up $database while it is in use."
            sqlite3 "file:$database?immutable=1" ".backup '$backup_partial/$database'"
        fi
        chmod 600 "$backup_partial/$database"
        check="$(sqlite3 "$backup_partial/$database" 'PRAGMA quick_check;')"
        [ "$check" = "ok" ] || { echo "backup of $database failed its integrity check: $check" >&2; exit 1; }
        echo "   database $database -> sqlite3 .backup (quick_check ok)"
    done
)
mv "$backup_partial" "$BACKUP"
did "backup: $BACKUP ($(du -sh "$BACKUP" | cut -f1))"

# ---------------------------------------------------------------- 3. register and select the daemon
step "Registering the daemon"
mkdir -p -m 700 "$VERSIONS_DIR"
local_version=""
highest=0
for directory in "$VERSIONS_DIR/$AGENT_VERSION+local."*; do
    [ -d "$directory" ] || continue
    suffix="${directory##*+local.}"
    case "$suffix" in '' | *[!0-9]*) continue ;; esac
    [ "$suffix" -gt "$highest" ] && highest="$suffix"
    if [ -z "$local_version" ] && cmp -s "$directory/happy-agent" "$AGENT_BINARY"; then
        local_version="$AGENT_VERSION+local.$suffix"
    fi
done
if [ -n "$local_version" ]; then
    did "already registered: $VERSIONS_DIR/$local_version (identical binary)"
else
    local_version="$AGENT_VERSION+local.$((highest + 1))"
    staging="$VERSIONS_DIR/.hermit-install-$$"
    TEMPORARY+=("$staging")
    mkdir -m 700 "$staging"
    cp "$AGENT_BINARY" "$staging/happy-agent"
    chmod 700 "$staging/happy-agent"
    mv "$staging" "$VERSIONS_DIR/$local_version"
    did "registered: $VERSIONS_DIR/$local_version/happy-agent"
fi

if [ ! -e "$CONFIG_BEFORE" ]; then
    if [ -f "$CONFIG" ]; then
        cp -p "$CONFIG" "$CONFIG_BEFORE"
        did "kept the original selection in $CONFIG_BEFORE"
    else
        printf 'none\n' >"$CONFIG_BEFORE"
        did "there was no $CONFIG before; recorded that in $CONFIG_BEFORE"
    fi
fi

previous_selection="$(python3 - "$CONFIG" "$local_version" <<'PYTHON'
import json, os, sys

path, selected = sys.argv[1], sys.argv[2]
try:
    with open(path, encoding="utf-8") as handle:
        config = json.load(handle)
except FileNotFoundError:
    config = {"downloadedVersions": [], "selectedVersion": None}
if not isinstance(config, dict) or set(config) - {"downloadedVersions", "selectedVersion"}:
    sys.exit(f"{path} has unexpected contents; refusing to edit it.")
downloaded = list(config.get("downloadedVersions") or [])
previous = config.get("selectedVersion")
if selected not in downloaded:
    downloaded.append(selected)
if len(downloaded) > 100:
    sys.exit(f"{path} lists more than 100 versions; refusing to edit it.")
temporary = f"{path}.hermit-{os.getpid()}.tmp"
with open(temporary, "w", encoding="utf-8") as handle:
    json.dump({"downloadedVersions": downloaded, "selectedVersion": selected}, handle, indent=2)
    handle.write("\n")
    handle.flush()
    os.fsync(handle.fileno())
os.chmod(temporary, 0o600)
os.replace(temporary, path)
print(previous or "none")
PYTHON
)"
did "selected $local_version in $CONFIG (was: $previous_selection)"
did "downloadedVersions now: $(python3 -c 'import json,sys; print(", ".join(json.load(open(sys.argv[1]))["downloadedVersions"]))' "$CONFIG")"

# ---------------------------------------------------------------- 4. install the app
step "Installing Hermit.app"
incoming="$APPLICATIONS/.Hermit.app.installing-$$"
outgoing="$APPLICATIONS/.Hermit.app.replaced-$$"
# Only the incoming copy is temporary: the outgoing one is the older app, removed only
# once the new one is in place.
TEMPORARY+=("$incoming")
ditto "$APP_SOURCE" "$incoming"
codesign --verify --deep --strict "$incoming" 2>/dev/null || fail "the copied app fails codesign --verify; $TARGET_APP was not changed."
if [ -e "$TARGET_APP" ]; then
    mv "$TARGET_APP" "$outgoing"
    mv "$incoming" "$TARGET_APP"
    rm -rf -- "$outgoing"
    did "replaced the older $TARGET_APP"
else
    mv "$incoming" "$TARGET_APP"
    did "installed $TARGET_APP"
fi
did "version $(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$TARGET_APP/Contents/Info.plist"), $(du -sh "$TARGET_APP" | cut -f1)"

# ---------------------------------------------------------------- report
original_selection="$(python3 -c '
import json, sys
try:
    print(json.load(open(sys.argv[1]))["selectedVersion"])
except Exception:
    print("none")' "$CONFIG_BEFORE")"

cat <<EOF

== Done. Hermit was not launched.

Installed:  $TARGET_APP
Daemon:     $VERSIONS_DIR/$local_version/happy-agent  (selected)
Backup:     $BACKUP
Original daemon selection (before Hermit): $original_selection   (kept in $CONFIG_BEFORE)

To undo:
  1. Quit Hermit, then delete the app:
       rm -rf "$TARGET_APP"
  2. Put back the daemon selection from before Hermit:
       cp "$CONFIG_BEFORE" "$CONFIG"      # skip if it says 'none'
     Hermit, like Happy, removes downloaded (non-local) daemon versions it no longer
     runs the first time it connects; if $VERSIONS_DIR/$original_selection is gone,
     keep $local_version selected or run the daemon from source as before.
  3. Optionally remove the registered daemon:
       rm -rf "$VERSIONS_DIR/$local_version"
  4. Only if the data itself must go back: stop the daemon, then replace
     $AGENT_DIR with a copy of $BACKUP.
EOF

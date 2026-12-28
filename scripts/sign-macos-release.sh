#!/usr/bin/env bash
# Signs the macOS packages of a draft release with the Developer ID certificate in the
# local keychain and has Apple notarize them. No secret is read, printed or stored here.
#
#   NOTARY_PROFILE=<notarytool keychain profile> scripts/sign-macos-release.sh <version> <in-dir> <out-dir>
set -euo pipefail

VERSION="${1:?version, for example 3.0.0}"
IN="$(cd "${2:?folder with the DMG files from the draft release}" && pwd)"
mkdir -p "${3:?output folder}"
OUT="$(cd "$3" && pwd)"
: "${NOTARY_PROFILE:?name of a profile saved with: xcrun notarytool store-credentials}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENTITLEMENTS="$ROOT/apps/launcher/src-tauri/entitlements.plist"
APP_NAME="HomeInventory Launcher.app"

IDENTITIES="$(security find-identity -v -p codesigning | awk '/Developer ID Application/ {print $2}')"
if [[ "$(grep -c . <<< "$IDENTITIES")" != 1 ]]; then
  echo "Expected exactly one Developer ID Application identity in the keychain." >&2
  exit 1
fi

notarize() {
  local result
  result="$(xcrun notarytool submit "$1" --keychain-profile "$NOTARY_PROFILE" --wait 2>&1)" || true
  if ! grep -q 'status: Accepted' <<< "$result"; then
    echo "Apple did not accept $(basename "$1"):" >&2
    echo "$result" >&2
    return 1
  fi
}

sign_arch() {
  local arch="$1" base="HomeInventory.Launcher_${VERSION}_darwin-$1" work mount app
  work="$(mktemp -d)"
  mount="$work/mount"
  mkdir "$mount"
  # shellcheck disable=SC2064
  trap "hdiutil detach '$mount' -quiet 2>/dev/null || true; rm -rf '$work'" EXIT

  hdiutil convert "$IN/$base.dmg" -format UDRW -o "$work/rw.dmg" -quiet
  hdiutil resize -size 200m "$work/rw.dmg"
  hdiutil attach "$work/rw.dmg" -readwrite -nobrowse -noautoopen -mountpoint "$mount" -quiet
  app="$work/$APP_NAME"
  ditto "$mount/$APP_NAME" "$app"
  [[ "$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")" == "$VERSION" ]]

  xattr -cr "$app"
  codesign --force --options runtime --timestamp --entitlements "$ENTITLEMENTS" --sign "$IDENTITIES" "$app"
  codesign --verify --deep --strict "$app"
  ditto -c -k --keepParent "$app" "$work/app.zip"
  notarize "$work/app.zip"
  xcrun stapler staple -q "$app"

  # The updater archive and the DMG carry the same signed and stapled app.
  COPYFILE_DISABLE=1 tar -czf "$OUT/$base.app.tar.gz" -C "$work" "$APP_NAME"
  rm -rf "${mount:?}/$APP_NAME"
  ditto "$app" "$mount/$APP_NAME"
  hdiutil detach "$mount" -quiet
  rm -f "$OUT/$base.dmg"
  hdiutil convert "$work/rw.dmg" -format UDZO -imagekey zlib-level=9 -o "$OUT/$base.dmg" -quiet
  codesign --force --timestamp --sign "$IDENTITIES" "$OUT/$base.dmg"
  notarize "$OUT/$base.dmg"
  xcrun stapler staple -q "$OUT/$base.dmg"

  # Check the finished files the way Gatekeeper does.
  hdiutil attach "$OUT/$base.dmg" -readonly -nobrowse -noautoopen -mountpoint "$mount" -quiet
  codesign --verify --deep --strict "$mount/$APP_NAME"
  xcrun stapler validate -q "$mount/$APP_NAME"
  spctl --assess --type execute "$mount/$APP_NAME"
  [[ -f "$mount/.DS_Store" && -d "$mount/.background" && -e "$mount/Applications" ]]
  hdiutil detach "$mount" -quiet
  spctl --assess --type open --context context:primary-signature "$OUT/$base.dmg"
  echo "$arch: signed, notarized and checked"
}

# Each package runs in its own subshell; Apple's review is the slow part.
PIDS=()
for arch in aarch64 x86_64; do
  ( sign_arch "$arch" ) & PIDS+=("$!")
done
STATUS=0
for pid in "${PIDS[@]}"; do wait "$pid" || STATUS=1; done
[[ "$STATUS" == 0 ]] || { echo "Signing failed. Nothing should be uploaded." >&2; exit 1; }
(cd "$OUT" && shasum -a 256 HomeInventory.Launcher_"${VERSION}"_darwin-*)

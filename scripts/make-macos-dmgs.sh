#!/bin/bash
# Ship one universal DMG with TinyASR and the Whisper engine. The model
# and Whisper-specific VAD live in the user cache and download on demand.
set -euo pipefail
app=${1:?Pass the unsigned Glass .app}
payload=${2:?Pass the compiled whisper.cpp directory}
output=${3:?Pass the DMG output directory}
name='Glass 2027 Razor.app'
[[ "$(basename "$app")" == "$name" && ! -e "$app/Contents/Resources/whisper" ]]
version=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Contents/Info.plist")
(cd "$app/Contents/Resources" && shasum -a 256 -c tinyasr/SHA256SUMS)
for cpu in arm64 x86_64; do
    lipo -verify_arch "$cpu" "$app/Contents/MacOS/Glass 2027 Razor"
    lipo -verify_arch "$cpu" "$payload/bin/whisper-cli"
done
mkdir -p "$output"
image="$output/Glass-2027-Razor-$version-universal.dmg"
[[ ! -e "$image" ]] || { echo "Image already exists: $image" >&2; exit 1; }
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
root="$stage/Glass"
mkdir "$root"
ditto "$app" "$root/$name"
engine="$root/$name/Contents/Resources/whisper"
mkdir -p "$engine/bin"
ditto "$payload/bin/whisper-cli" "$engine/bin/whisper-cli"
ditto "$payload/licenses" "$engine/licenses"
test -s "$engine/licenses/whisper.cpp.txt"
test -s "$engine/licenses/ggml.txt"
test ! -e "$engine/models"
codesign --force --deep --sign - "$root/$name"
codesign --verify --deep --strict --all-architectures "$root/$name"
ln -s /Applications "$root/Applications"
hdiutil create -quiet -fs HFS+ -format UDZO -volname "Glass $version" \
    -srcfolder "$root" "$stage/Glass.dmg"
hdiutil verify -quiet "$stage/Glass.dmg"
mv "$stage/Glass.dmg" "$image"
shasum -a 256 "$image"

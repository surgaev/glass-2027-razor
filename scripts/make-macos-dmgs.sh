#!/bin/bash
# Package the same unsigned universal Electron app with and without the offline payload.
set -euo pipefail
app=${1:?Pass the unsigned Glass .app}
payload=${2:?Pass the verified Whisper payload}
output=${3:?Pass the DMG output directory}
name='Glass 2027 Razor.app'
[[ "$(basename "$app")" == "$name" && ! -e "$app/Contents/Resources/whisper" ]]
version=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Contents/Info.plist")
for cpu in arm64 x86_64; do
    lipo -verify_arch "$cpu" "$app/Contents/MacOS/Glass 2027 Razor"
    lipo -verify_arch "$cpu" "$payload/bin/whisper-cli"
done
(cd "$payload/models" && shasum -a 256 -c <<'HASHES'
394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2  whisper-large-v3-turbo-q5_0.bin
2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987  ggml-silero-v6.2.0.bin
HASHES
)
mkdir -p "$output"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
for variant in Lite With-Whisper; do
    image="$output/Glass-2027-Razor-$version-$variant-universal.dmg"
    [[ ! -e "$image" ]] || { echo "Image already exists: $image" >&2; exit 1; }
    root="$stage/$variant"
    mkdir "$root"
    ditto "$app" "$root/$name"
    if [[ "$variant" == With-Whisper ]]; then
        ditto "$payload" "$root/$name/Contents/Resources/whisper"
    fi
    codesign --force --deep --sign - "$root/$name"
    codesign --verify --deep --strict --all-architectures "$root/$name"
    ln -s /Applications "$root/Applications"
    hdiutil create -quiet -fs HFS+ -format UDZO -volname "Glass $version $variant" \
        -srcfolder "$root" "$stage/$variant.dmg"
    hdiutil verify -quiet "$stage/$variant.dmg"
    mv "$stage/$variant.dmg" "$image"
    shasum -a 256 "$image"
done

#!/bin/bash
# Build the standalone, download-on-demand helper; no Electron or model payload.
set -euo pipefail
out=${1:?Pass the destination DMG path}
[[ ! -e "$out" ]] || { echo "Destination already exists" >&2; exit 1; }
repo=$(cd "$(dirname "$0")/.." && pwd)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
app="$stage/image/Glass Local AI Setup.app"
mkdir -p "$app/Contents/MacOS"
for cpu in arm64 x86_64; do
    xcrun swiftc -swift-version 5 -O -parse-as-library -target "$cpu-apple-macos14.0" \
        "$repo/tools/local-ai-setup/Ollama.swift" "$repo/tools/local-ai-setup/Setup.swift" -o "$stage/$cpu"
done
lipo -create "$stage/arm64" "$stage/x86_64" -output "$app/Contents/MacOS/GlassLocalAI"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>GlassLocalAI</string>
<key>CFBundleIdentifier</key><string>ru.surgaev.glass.local-ai-setup</string>
<key>CFBundleName</key><string>Glass Local AI Setup</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>CFBundleLocalizations</key><array><string>en</string><string>ru</string></array>
</dict></plist>
PLIST
codesign --force --options runtime --sign "${CODESIGN_IDENTITY:--}" "$app"
codesign --verify --strict --all-architectures "$app"
hdiutil create -quiet -fs HFS+ -format UDZO -volname 'Glass Local AI Setup' -srcfolder "$stage/image" "$stage/setup.dmg"
hdiutil verify -quiet "$stage/setup.dmg"
mv "$stage/setup.dmg" "$out"

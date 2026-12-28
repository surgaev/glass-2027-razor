#!/bin/bash
# Build the universal engine without model downloads. Pass a v1.9.6 whisper.cpp checkout and an empty output directory.
set -euo pipefail
src=$(cd "${1:?Pass the whisper.cpp checkout}" && pwd)
out=${2:?Pass the output directory}
cmake_bin=${CMAKE:-cmake}
expected=96ec4d9823e9d0211944172da35f9f29134af990
[[ "$(git -C "$src" rev-parse HEAD)" == "$expected" ]] || { echo "Expected whisper.cpp v1.9.6" >&2; exit 1; }
[[ -z "$(git -C "$src" status --porcelain --untracked-files=normal)" ]] || { echo "Use a clean source checkout" >&2; exit 1; }
mkdir -p "$out"
out=$(cd "$out" && pwd)
[[ -z "$(ls -A "$out")" ]] || { echo "Output directory must be empty" >&2; exit 1; }
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
mkdir -p "$out/bin" "$out/licenses"
for cpu in arm64 x86_64; do
    metal=OFF
    [[ "$cpu" == arm64 ]] && metal=ON
    "$cmake_bin" -S "$src" -B "$build/$cpu" -DCMAKE_BUILD_TYPE=Release \
        -DCMAKE_SYSTEM_NAME=Darwin -DCMAKE_SYSTEM_PROCESSOR="$cpu" -DCMAKE_OSX_ARCHITECTURES="$cpu" \
        -DCMAKE_OSX_DEPLOYMENT_TARGET=11.0 -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF \
        -DGGML_METAL="$metal" -DGGML_METAL_EMBED_LIBRARY="$metal" -DGGML_OPENMP=OFF \
        -DGGML_BLAS=OFF -DGGML_AVX2=OFF -DGGML_FMA=OFF -DGGML_F16C=OFF -DGGML_BMI2=OFF \
        -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF -DWHISPER_BUILD_EXAMPLES=ON
    "$cmake_bin" --build "$build/$cpu" --config Release --target whisper-cli --parallel 5
done
lipo -create "$build/arm64/bin/whisper-cli" "$build/x86_64/bin/whisper-cli" -output "$out/bin/whisper-cli"
codesign --force --sign - "$out/bin/whisper-cli"
cp "$src/LICENSE" "$out/licenses/whisper.cpp.txt"
cp "$(dirname "$0")"/whisper-notices/*.txt "$out/licenses/"

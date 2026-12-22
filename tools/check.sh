# Перевіряє задачі паралельно, по блоку на процес: bash tools/check.sh [04 05 ...]
V="${ArtifactsPath:-artifacts}/bin/Verify/release/Verify"; [ -x "$V.exe" ] && V="$V.exe"
T=$(mktemp -d); L="$@"; [ -z "$L" ] && L=$(ls tasks | cut -c1-2)
for f in $L; do "$V" tasks $f > "$T/$f" & done; wait; cat "$T"/* | grep -v "^  "; rm -r "$T"

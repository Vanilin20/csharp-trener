# Перевіряє задачі паралельно, по блоку на процес: bash tools/check.sh [04 05 ...]. Код виходу 1, якщо хоч десь є проблема.
V="${ArtifactsPath:-artifacts}/bin/Verify/release/Verify"; [ -x "$V.exe" ] && V="$V.exe"
T=$(mktemp -d); L="$@"; [ -z "$L" ] && L=$(ls tasks | sed 's/-.*//')
declare -A P; for f in $L; do "$V" tasks "$f-" > "$T/$f" & P[$f]=$!; done
bad=0; for f in $L; do wait "${P[$f]}" || bad=1; done
cat "$T"/* | grep -v "^  "; rm -r "$T"; exit $bad

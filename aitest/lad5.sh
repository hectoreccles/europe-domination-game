#!/bin/bash
# lad3.sh with the habit counters (diag5.js) and the Italians too:
#   lad5.sh OUT CFG [seeds per faction, even] [engine] [seedBase]
# Seven factions, each split over two workers, then the summary.
OUT=$1; CFG=$2; N=${3:-40}; ENG=${4:--}; SB=${5:-10000}; H=$((N / 2))
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
mkdir -p "$OUT"
for h in 0 1; do for f in english french hre byzantines polish spanish italians; do
  $J aitest/diag5.js -- $H 150 honest 1 "$CFG,seedBase=$((SB + h * H))" $ENG $f < /dev/null > "$OUT/$h.$f.txt" 2>&1 &
done; done
wait
/opt/homebrew/bin/node aitest/lsum3.js "$OUT" < /dev/null
/opt/homebrew/bin/node aitest/dsum.js "$OUT" < /dev/null

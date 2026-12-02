#!/bin/bash
# lad5.sh with the bot's mode and skill:  lad6.sh OUT CFG [seeds per faction, even] [engine] [seedBase] [mode] [skill]
OUT=$1; CFG=$2; N=${3:-40}; ENG=${4:--}; SB=${5:-10000}; MODE=${6:-honest}; SK=${7:-1}; H=$((N / 2))
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
mkdir -p "$OUT"
for h in 0 1; do for f in english french hre byzantines polish spanish italians; do
  $J aitest/diag5.js -- $H 150 $MODE $SK "$CFG,seedBase=$((SB + h * H))" $ENG $f < /dev/null > "$OUT/$h.$f.txt" 2>&1 &
done; done
wait
/opt/homebrew/bin/node aitest/lsum3.js "$OUT" < /dev/null
/opt/homebrew/bin/node aitest/dsum.js "$OUT" < /dev/null
for t in 40 80; do grep -h "^  turn $t " "$OUT"/*.txt | awk -v t=$t '{ split($7, a, "%"); s += a[1]; n++ } END { if (n) printf "  mean bot share at turn %d: %.1f%%\n", t, s / n }'; done

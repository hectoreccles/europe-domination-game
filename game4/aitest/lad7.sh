#!/bin/bash
# lad7.sh = lad6.sh with the driver from env DRV (diag5 or diag6); prints the TACTIC line too
OUT=$1; CFG=$2; N=${3:-40}; ENG=${4:--}; SB=${5:-10000}; MODE=${6:-honest}; SK=${7:-1}; H=$((N / 2))
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
mkdir -p "$OUT"
for h in 0 1; do for f in english french hre byzantines polish spanish italians; do
  $J aitest/${DRV:-diag5}.js -- $H 150 $MODE $SK "$CFG,seedBase=$((SB + h * H))" $ENG $f < /dev/null > "$OUT/$h.$f.txt" 2>&1 &
done; done
wait
/opt/homebrew/bin/node aitest/lsum3.js "$OUT" < /dev/null
/opt/homebrew/bin/node aitest/dsum.js "$OUT" < /dev/null
for t in 40 80; do grep -h "^  turn $t " "$OUT"/*.txt | awk -v t=$t '{ split($7, a, "%"); s += a[1]; n++ } END { if (n) printf "  mean bot share at turn %d: %.1f%%\n", t, s / n }'; done
grep -h "TACTIC" "$OUT"/*.txt | awk '{ a += $6; split($10, k, "%"); kg += k[1]; w += $15; n++ } END { if (n) printf "  tactic: attack turns %.1f a game, king %.0f%% of them, wars chosen %.1f\n", a / n, kg / n, w / n }'

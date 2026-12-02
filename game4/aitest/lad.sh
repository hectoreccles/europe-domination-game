#!/bin/bash
# The player bot against the computer courts: lad.sh OUT CFG [seeds] [engine] [seedBase]
# Six factions at skills 1 and 0.5, all in parallel, then the summary.
OUT=$1; CFG=$2; N=${3:-20}; ENG=${4:--}; SB=${5:-10000}
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
mkdir -p "$OUT"
for k in 1 0.5; do for f in english french hre byzantines polish spanish; do
  $J stages.js -- $N 150 honest $k "$CFG,seedBase=$SB" $ENG $f < /dev/null > "$OUT/$k.$f.txt" 2>&1 &
done; done
wait
/opt/homebrew/bin/node aitest/lsum.js "$OUT" < /dev/null

#!/bin/bash
# The strong player bot (skill 1) against the computer courts, scored by its share of Europe:
#   lad2.sh OUT CFG [seeds per faction, even] [engine] [seedBase]
# Six factions, each split over two workers, then the summary (score = mean share over turns 51-150).
OUT=$1; CFG=$2; N=${3:-40}; ENG=${4:--}; SB=${5:-10000}; H=$((N / 2))
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
mkdir -p "$OUT"
for h in 0 1; do for f in english french hre byzantines polish spanish; do
  $J aitest/stages2.js -- $H 150 honest 1 "$CFG,seedBase=$((SB + h * H))" $ENG $f < /dev/null > "$OUT/$h.$f.txt" 2>&1 &
done; done
wait
/opt/homebrew/bin/node aitest/lsum2.js "$OUT" < /dev/null

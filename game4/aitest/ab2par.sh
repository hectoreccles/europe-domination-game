#!/bin/bash
# ab2par.sh OUTFILE seeds-per-worker seedBase upgrades [cfg] [engine]: 14 workers of ab2.js, lines appended to OUTFILE
OUT=$1; N=$2; BASE=$3; UP=$4; CFGS=$5; ENG=${6:--}
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
TMP=$(dirname "$OUT")/.ab_$$; mkdir -p "$TMP"
for w in 0 1 2 3 4 5 6 7 8 9 10 11 12 13; do
  $J aitest/ab2.js -- $N $((BASE + w * 1000)) "$UP" "$CFGS" $ENG > "$TMP/w$w" 2>&1 &
done
wait
cat "$TMP"/w* >> "$OUT"

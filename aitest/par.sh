#!/bin/bash
# Runs obs.js on 14 workers: par.sh OUTDIR games-per-worker seedBase [cfg]
OUT=$1; N=$2; BASE=$3; CFGS=$4
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
mkdir -p "$OUT"
for w in 0 1 2 3 4 5 6 7 8 9 10 11 12 13; do
  $J aitest/obs.js -- $N 150 $((BASE + w * 1000)) "$CFGS" > "$OUT/w$w.json" 2>&1 &
done
wait

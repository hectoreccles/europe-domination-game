#!/bin/bash
# Mean bot share at turns 40 and 80 in each run directory given.
for d in "$@"; do
  printf '%s: ' "$(basename "$d")"
  grep -h '^  turn 40 \|^  turn 80 ' "$d"/*.txt | awk '{split($7,a,"%"); k=$2; s[k]+=a[1]; n[k]++} END {for (k in s) printf "t%s %.1f%%  ", k, s[k]/n[k]; print ""}'
done

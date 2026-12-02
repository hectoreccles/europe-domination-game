#!/bin/zsh
# Runs bot.js with each faction in its own process and merges the totals.
# par.sh <engine> <cfg> [seeds] [turns] [cheese] [skill] [factions]
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
ENG=$1; CFGS=$2; SEEDS=${3:-20}; TURNS=${4:-150}; CHEESE=${5:-1}; SKILL=${6:-1}
FACS=${7:-english,french,hre,byzantines,polish,spanish}
OUT=$(mktemp -d)
for f in ${(s:,:)FACS}; do $J bot.js -- $SEEDS $TURNS $CHEESE $f $SKILL $ENG "$CFGS" $BRAIN > $OUT/$f.txt & done
wait
cat $OUT/*.txt | grep -v '^ALL' | awk -v n=$SEEDS '{split($3,a,"/"); w+=a[1]; N+=a[2]; s+=$6*a[2]; al+=$8*a[2]; h+=$10*a[2]; if ($0 ~ /win turn/) {wt+=$13*a[1]}} {print} END {printf "ALL wins %d%%  avg size %.1f  alive %d%%  t100 %.1f  win turn %s\n", w/N*100, s/N, al/N, h/N, (w? int(wt/w):"-")}'
rm -rf $OUT

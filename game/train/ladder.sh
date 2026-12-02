#!/bin/bash
# Plays the strong (skill 1) and decent (skill 0.5) player bots as every faction on the given levels and
# reports their win rates, to place a level in the ladder.
#   bash ladder.sh OUTDIR SEEDS TURNS level:difficultyNumber ...     e.g. bash ladder.sh lad 30 125 hard:2 cunning:7 veryhard:3
cd "$(dirname "$0")/.."
OUT=train/$1; SEEDS=$2; TURNS=$3; shift 3
mkdir -p $OUT; rm -f $OUT/*.txt $OUT/jobs.list
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
for lv in "$@"; do name=${lv%%:*}; d=${lv##*:}
  for skill in 1 0.5; do
    for f in english french hre italians spanish danes polish byzantines turks egyptians almohads; do
      echo "$JSC stages.js -- $SEEDS $TURNS honest $skill difficulty=$d,seedBase=20000 engine.js $f > $OUT/${name}_${skill}_$f.txt" >> $OUT/jobs.list
    done
  done
done
tr '\n' '\0' < $OUT/jobs.list | xargs -0 -P 14 -n 1 bash -c
/opt/homebrew/bin/node train/ladder_sum.js $OUT

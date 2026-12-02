#!/bin/bash
# The night's pipeline: league run hard2 -> a brain per faction -> pick -> install into engine.js -> ladder test.
cd "$(dirname "$0")"
say() { echo "$(date -u +%H:%M:%S) $*" | tee -a overnight.log; }
until grep -qE "biggest changes|failed" runs/hard2/log.txt; do sleep 30; done
grep -q failed runs/hard2/log.txt && { say "hard2 failed"; exit 1; }
say "hard2 done; training each faction"
caffeinate -i bash factions.sh hard2 16
for f in english french hre italians spanish danes polish byzantines turks egyptians almohads; do grep -q "biggest changes" runs/f_$f/log.txt || say "f_$f did not finish"; done
say "factions done; picking"
/opt/homebrew/bin/node pick.js hard2 | tee -a overnight.log
/opt/homebrew/bin/node install.js brains_cunning.json | tee -a overnight.log
say "ladder test"
caffeinate -i bash ladder.sh ladder 30 125 hard:2 cunning:7 veryhard:3 extreme:4 > ladder.out 2>&1
cat ladder.out >> overnight.log
say "all done"

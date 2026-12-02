#!/bin/zsh
for d in 0 1; do for ch in 0 1; do
  echo "diff=$d cheese=$ch :: $(./par.sh engine.js "difficulty=$d,seedBase=8000" 40 150 $ch 1 | tail -1)"
done; done
echo "== ratings, Hard, honest bot, all factions"
./par.sh engine.js "difficulty=1,seedBase=8000" 20 150 0 1 english,french,hre,italians,spanish,danes,polish,byzantines,turks,egyptians,almohads
echo VALDONE

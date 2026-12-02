#!/bin/bash
# Trains each faction its own brain, starting from a shared run and playing against courts that use it.
#   bash factions.sh FROM [gens]      e.g. bash factions.sh hard2 16
# Runs the 11 searches side by side, two game workers each, into runs/f_<faction>.
cd "$(dirname "$0")"
FROM=$1; GENS=${2:-16}
cp runs/$FROM/brain.json brains_$FROM.json
for f in english french hre italians spanish danes polish byzantines turks egyptians almohads; do
  nohup /opt/homebrew/bin/node train.js f_$f factions=$f from=$FROM base=brains_$FROM.json opp=brains_$FROM.json oppShare=1 \
    seedsPer=10 pop=16 elite=4 sigma=0.06 gens=$GENS workers=2 validate=30 turns=100 engine="$PWD/engine_train.js" < /dev/null > runs_f_$f.out 2>&1 &
done
wait

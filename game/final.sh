#!/bin/zsh
export BRAIN=engine_v13.js
run() { r=$(./par.sh $1 "$2" 20 150 $3 1 | tail -1); echo "$1 $2 cheese=$3 :: $r"; }
run engine.js "difficulty=1,seedBase=10000" 0
run engine.js "difficulty=1,seedBase=10000" 1
run engine.js "difficulty=1,seedBase=9000,botRoll=1" 0
run engine.js "difficulty=0,seedBase=10000" 0
run engine.js "difficulty=0,seedBase=10000" 1
run engine_v13.js "difficulty=0,seedBase=10000,victoryRatio=1.5" 0
run engine_v13.js "difficulty=0,seedBase=10000,victoryRatio=1.5" 1
echo DONE

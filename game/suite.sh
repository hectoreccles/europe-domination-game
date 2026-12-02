#!/bin/zsh
# suite.sh <cfg>: honest bot and cheese bot at double income, Fair difficulty.
a=$(./par.sh engine.js "difficulty=0,$1" 20 150 0 1 | tail -1)
b=$(./par.sh engine.js "difficulty=0,$1" 20 150 1 1 | tail -1)
echo "$1"; echo "  honest: $a"; echo "  cheese: $b"

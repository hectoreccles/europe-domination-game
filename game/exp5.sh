#!/bin/zsh
export BRAIN=engine_v13.js
for x in "warEcon=1" "bareRecruit=1" "bareDip=2" "warEcon=1,bareRecruit=1,bareDip=2"; do
  for m in "0|" "1|" "0|,botRoll=1"; do
    c=${m%%|*}; extra=${m#*|}
    r=$(./par.sh engine.js "difficulty=1,seedBase=8000,$x$extra" 20 150 $c 1 | tail -1)
    echo "$x cheese=$c$extra :: $r"
  done
done
echo DONE

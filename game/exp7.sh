#!/bin/zsh
export BRAIN=engine_v13.js
for x in "x=0" "warEcon=1,counter=1,counterThresh=0,hopeless=99"; do
  for m in "0|,botRoll=1" "0|,seedBase=10000" "1|,seedBase=10000"; do
    c=${m%%|*}; extra=${m#*|}
    r=$(./par.sh engine.js "difficulty=1,seedBase=9000,$x$extra" 20 150 $c 1 | tail -1)
    echo "$x cheese=$c$extra :: $r"
  done
done
echo DONE

#!/bin/zsh
export BRAIN=engine_v13.js
for x in "seedBase=9000" "seedBase=9000,warEcon=1" "seedBase=8000,warEcon=1,warEconBoost=1.8" "seedBase=8000,warEcon=1,counter=1,counterThresh=0,hopeless=99"; do
  for m in "0|" "1|"; do
    c=${m%%|*}; extra=${m#*|}
    r=$(./par.sh engine.js "difficulty=1,$x$extra" 20 150 $c 1 | tail -1)
    echo "$x cheese=$c$extra :: $r"
  done
done
echo DONE

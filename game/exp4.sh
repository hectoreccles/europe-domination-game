#!/bin/zsh
export BRAIN=engine_v13.js
for x in "counter=1,counterThresh=0,hopeless=99" "counter=1,counterValue=1,hopeless=99" "counter=1,counterValue=1,counterThresh=0" "punish=1" "openWar=1"; do
  for m in "0|" "1|" "0|,botRoll=1"; do
    c=${m%%|*}; extra=${m#*|}
    r=$(./par.sh engine.js "difficulty=1,seedBase=8000,$x$extra" 20 150 $c 1 | tail -1)
    echo "$x cheese=$c$extra :: $r"
  done
done
echo DONE

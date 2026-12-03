#!/bin/bash
# dpar.sh OUT games-per-worker seedBase cfg [engine]: 14 workers of diag.js, then the sum
OUT=$1; N=$2; BASE=$3; CFGS=$4; ENG=${5:--}
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
mkdir -p "$OUT"
for w in 0 1 2 3 4 5 6 7 8 9 10 11 12 13; do $J aitest/diag.js -- $N 150 $((BASE + w * 100)) "$CFGS" $ENG < /dev/null > "$OUT/d$w.txt" 2>&1 & done
wait
/opt/homebrew/bin/node -e '
var fs=require("fs"),T={},d=process.argv[1];for(var w=0;w<14;w++){var o=JSON.parse(fs.readFileSync(d+"/d"+w+".txt","utf8"));for(var k in o){if(typeof o[k]==="object"){T[k]=T[k]||{};for(var r in o[k])T[k][r]=(T[k][r]||0)+o[k][r];}else T[k]=(T[k]||0)+o[k];}}
console.log("courts",T.courts,"| per court per game: cards",(T.cards/T.courts).toFixed(1),"leader battles lost",(T.lfights/T.courts).toFixed(2),"(attack",((T.roles.attack||0)/T.courts).toFixed(2),"defence",((T.roles.defence||0)/T.courts).toFixed(2)+")","falls",(T.lfall/T.courts).toFixed(2),"| destroyed",(100*T.dead/T.courts).toFixed(0)+"%");' "$OUT" < /dev/null

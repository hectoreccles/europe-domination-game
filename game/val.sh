#!/bin/zsh
P="balance=1,focus=1,arms=1,joint=1,balanceBreak=1,rally=1"
for d in 0 1; do for c in "x=0" "$P"; do for ch in 0 1; do
  echo "diff=$d cheese=$ch $c :: $(./par.sh engine.js "difficulty=$d,seedBase=8000,$c" 40 150 $ch 1 | tail -1)"
done; done; done
J=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
echo "aivai base: $($J aivai.js -- 16 150 x=0)"
echo "aivai new:  $($J aivai.js -- 16 150 $P)"
echo VALDONE

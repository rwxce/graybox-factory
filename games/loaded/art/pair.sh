#!/bin/zsh
# Body, then its heads from that body, one rival after another:  art/pair.sh pim odile anselm
here=${0:A:h}; export MODEL=gpt-6.3-astra
for r in $@; do $here/draw.sh $r-body 1 $here/raw/dolores-body-1.png; [[ -f $here/raw/$r-body-1.png ]] && $here/draw.sh $r-heads 1 $here/raw/$r-body-1.png $here/raw/dolores-heads-1.png; done

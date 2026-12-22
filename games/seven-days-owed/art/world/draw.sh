#!/bin/zsh
# draw.sh <prompt name> <take>: one Codex call, its pictures land in raw/<name>[.<part>]-<take>.png
here=${0:a:h}; n=$1; t=$2; d=$(mktemp -d /tmp/sdo-$n-XXXX)
cp $here/../../design/look/refs/$(head -1 $here/prompts/$n.txt).png $d/ref.png
tail -n +2 $here/prompts/$n.txt > $d/prompt.txt
m=(-m gpt-6.3-astra); [[ $n == logo || $n == icon ]] && m=()
cd $d; codex exec $m --skip-git-repo-check -s workspace-write -C "$PWD" -i ref.png - < prompt.txt > log.txt 2>&1
rm ref.png; for f in *.png(N); do p=${f:r}; [[ $p == $n ]] && o=$n-$t || o=$n.$p-$t; cp $f $here/raw/$o.png; done
echo "$n $t -> $(ls $d/*.png 2>/dev/null | xargs -n1 basename | tr '\n' ' ') $d"

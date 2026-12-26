#!/bin/zsh
# Draws one picture with Codex:  art/draw.sh <name> <take> [reference.png ...]   The prompt is prompts/<name>.txt, the result raw/<name>-<take>.png
here=${0:A:h}; name=$1; take=$2; shift 2
root=$(git -C $here rev-parse --show-toplevel)/.context/testing; mkdir -p $root; d=$(mktemp -d $root/loaded-$name-XXXXXX)
[[ -n $KEEP_FRAMES ]] || trap 'cd /; rm -rf $d' EXIT; trap 'exit 130' HUP INT TERM # its folder goes when it ends; KEEP_FRAMES=1 keeps it
cp $here/../design/look/refs/style.png $d/style-reference.png; args=(-i style-reference.png)
for r in $@; do cp $r $d/ref-${r:t}; args+=(-i ref-${r:t}); done
cd $d; from=$(date '+%m-%d %H:%M')
codex exec -c project_doc_max_bytes=0 ${MODEL:+-m} $MODEL --skip-git-repo-check -s workspace-write $args - < $here/prompts/$name.txt > log.txt 2>&1
if [[ -f $name.png ]]; then cp $name.png $here/raw/$name-$take.png; how=$(grep -ciE 'image_gen|generated_images|imagegen' log.txt); py=$(grep -ciE 'import PIL|from PIL|matplotlib|svgwrite' log.txt); echo "$from-$(date +%H:%M) $name take $take ok, image tool traces $how, drawing-code traces $py, $(sips -g pixelWidth -g pixelHeight $name.png | tail -2 | tr -d '\n')"; else echo "$name-$take FAILED"; grep -iE 'limit|quota|error' log.txt | tail -5; tail -5 log.txt | cut -c1-300; fi

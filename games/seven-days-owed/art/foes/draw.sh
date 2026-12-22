#!/bin/zsh
# draw.sh <id> <take> [reference]: one Codex call; the picture lands in raw/<id>-<take>.png. Then set the take in build.py.
# The second executioner is drawn over the first: draw.sh twins2 <take> raw/twins-1.png (full path)
H=${0:A:h}; id=$1; t=$2; ref=${3:-$(python3 -c "import re,sys;print(re.search(r\"^ '$id': \('(\w+)'\",open('$H/make_prompts.py').read(),re.M)[1])")}
[[ $ref == /* ]] || ref=$H/refs/$ref.png
d=$(mktemp -d /tmp/foe-$id-XXXX); cp $ref $d/ref.png; cd $d
codex exec -m gpt-6.3-astra --skip-git-repo-check -s workspace-write -C "$PWD" -i ref.png - < $H/prompts/$id.txt > log.txt 2>&1
[[ -f raw.png ]] && cp raw.png $H/raw/$id-$t.png
echo "$id $t $d"; ls -la $d; tail -3 log.txt

#!/bin/zsh
# Draws one picture with Codex: draw.sh <name> <take>. The raw picture lands in raw/<name>-<take>.png.
here=${0:A:h}; name=$1; take=$2
root=$(git -C $here rev-parse --show-toplevel)/.context/testing; mkdir -p $root; d=$(mktemp -d $root/hero-$name-XXXXXX)
[[ -n $KEEP_FRAMES ]] || trap 'cd /; rm -rf $d' EXIT; trap 'exit 130' HUP INT TERM # its folder goes when it ends; KEEP_FRAMES=1 keeps it
cd $d
args=()
for r in $(awk -F'\t' -v n=$name '$1==n{print $2}' $here/prompts/jobs.tsv); do
  cp $here/refs/$r.png ref-$r.png; args+=(-i ref-$r.png)
done
codex exec -c project_doc_max_bytes=0 -m gpt-6.3-astra --skip-git-repo-check -s workspace-write -C "$PWD" $args - < $here/prompts/$name.txt > log.txt 2>&1
[[ -f $name.png ]] && cp $name.png $here/raw/$name-$take.png && echo "$name-$take ok" || { echo "$name-$take FAILED"; tail -5 log.txt; }

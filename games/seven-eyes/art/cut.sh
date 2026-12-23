#!/bin/sh
# Every drawing, from art/raw to the game. Run from the game's folder.
k="python3 tools/key.py"; h=src/assets/heads; mkdir -p $h src/assets/clothes src/assets/props
TINT=.94,.93,1.2 $k art/raw/martina.png $h/martina.webp &
BOX=-79,20,940 $k art/raw/pol-nil.png $h/pol.webp 1024 0 0 0.5 1 &
BOX=-93,25,980 $k art/raw/pol-nil.png $h/nil.webp 1024 0.5 0 1 1 &
BOX=-58,15,900 $k art/raw/queralt-jan.png $h/queralt.webp 1024 0 0 0.5 1 &
BOX=-68,8,900 $k art/raw/queralt-jan.png $h/jan.webp 1024 0.5 0 1 1 &
BOX=-93,20,960 $k art/raw/bruna-biel.png $h/bruna.webp 1024 0 0 0.5 1 &
BOX=-94,20,960 $k art/raw/bruna-biel.png $h/biel.webp 1024 0.5 0 1 1 &
BOX=-69,25,960 $k art/raw/aina-remei.png $h/aina.webp 1024 0 0 0.485 1 &
BOX=-121,5,980 $k art/raw/aina-remei.png $h/remei.webp 1024 0.5 0 1 1 &
BOX=30,22,575 $k art/raw/grownups.png $h/page.webp 768 &
BOX=655,22,575 $k art/raw/grownups.png $h/dad.webp 768 &
BOX=20,625,605 $k art/raw/grownups.png $h/mum.webp 768 &
BOX=637,630,600 $k art/raw/grownups.png $h/nassos.webp 768 &
BOX=-116,50,820 $k art/raw/kings.png $h/melcior.webp 1024 0 0 0.35 1 &
BOX=-198,80,800 $k art/raw/kings.png $h/gaspar.webp 1024 0.37 0 0.63 1 &
BOX=-206,55,820 $k art/raw/kings.png $h/baltasar.webp 1024 0.68 0 1 1 &
mkdir -p src/assets/key; $k art/raw/fumera.png src/assets/key/fumera.webp 1254 &
p=src/assets/props; while read n x y; do BOX=$x,$y,384,333 $k art/raw/cat.png $p/gatcat@$n.webp 384 & done <<'CATS'
sit 13 19
walk1 385 17
walk2 765 17
reach 1118 24
rummage 8 394
scarf1 385 389
scarf2 759 389
leap 1139 384
glam 23 781
glam2 370 781
dorm 745 736
dormbufanda 1131 736
CATS
BOX=775,876,324,193 $k art/raw/cat.png $p/cat@sleep.webp 324 &
BOX=30,83,802,705 $k art/raw/tio.png $p/bruna-tio@davant.webp 802 &
BOX=930,62,802,705 $k art/raw/tio.png $p/bruna-tio@paret.webp 802 &
i=0; for n in cable knit pyjamas suit coat dress skirt gown arm-cable arm fore-cable fore hand thigh shin boot; do
  c=$((i % 4)); r=$((i / 4)); TRIM=1 TINT=1.13,1.13,1.13 CONTRAST=1.35 $k art/raw/clothes.png src/assets/clothes/$n.webp 320 $(echo "$c $r" | awk '{split("0 .252 .506 .75 1",y," "); print $1/4, y[$2+1], ($1+1)/4, y[$2+2]}') &
  i=$((i + 1)); done
q=src/assets/key; BOX=683,80,404 $k art/raw/hand.png $q/lid-open.webp 256 &
BOX=1113,80,404 $k art/raw/hand.png $q/lid-half.webp 256 &
BOX=683,525,404 $k art/raw/hand.png $q/lid-shut.webp 256 &
TRIM=1 BOX=1120,630,410,210 $k art/raw/hand.png $q/bechamel.webp 384 &
python3 tools/sleeve.py art/raw/hand.png /tmp/seven-eyes-sleeve.png && $k /tmp/seven-eyes-sleeve.png $q/hand.webp 900
TRIM=1 BOX=0,0,1024,512 $k art/raw/mouth.png $q/mouth-grumpy.webp 640 &
TRIM=1 BOX=0,512,1024,512 $k art/raw/mouth.png $q/mouth-soft.webp 640 &
# The wall goes on to both sides: a clean piece of it, and its mirror.
python3 - <<'P'
from PIL import Image, ImageOps
i = Image.open('art/raw/fumera.png').convert('RGB').crop((460, 1140, 760, 1254)); o = Image.new('RGB', (600, 114)); o.paste(i, (0, 0)); o.paste(ImageOps.mirror(i), (300, 0)); o.save('src/assets/key/wall.webp', quality=82)
P
wait

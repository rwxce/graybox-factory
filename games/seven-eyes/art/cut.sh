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
while read n b; do BOX=$b $k art/raw/props.png $p/$n.webp 400 & done <<'PROPS'
gatpastor@a 10,0,384,372
gatpastor@a-vola 387,0,384,372
gatpastor@b 763,0,384,372
gatpastor@b-vola 1142,0,384,372
gatpastor@a-dorm 0,385,384,372
gatbugadera 395,418,348,330
gatpalmera 786,393,310,358
gatportal@dret 1122,407,406,332
gatportal@caigut -7,795,406,332
bruna-besavia 1184,772,288,363
PROPS
BOX=0,0,768,768 $k art/raw/caganer.png $p/gatcaganer@pau.webp 400 &
BOX=768,0,768,768 $k art/raw/caganer.png $p/gatcaganer@mira.webp 400 &
# The wig stands over the top of a head: empty paper above it, so its middle is where the head's top goes.
python3 - <<'P'
from PIL import Image
i = Image.open('art/raw/props.png').convert('RGB')
for n, x in (('dues', 574), ('una', 961)): o = Image.new('RGB', (362, 537), i.getpixel((6, 6))); o.paste(i.crop((x - 178, 770, x + 178, 1130)), (3, 176)); o.save(f'/tmp/seven-eyes-wig-{n}.png')
# The plait that came off, lying down.
from PIL import ImageDraw
q = i.crop((634, 952, 712, 1126)); m = Image.new('L', (q.width * 4, q.height * 4), 0); d = ImageDraw.Draw(m)
for x, y, w, h in ((8, 9, 15, 30), (22, 2, 17, 34), (37, 10, 16, 30)): d.ellipse([k * 4 for k in (x, y, x + w, y + h)], fill=255)  # three strands that came undone
d.rectangle((0, 24 * 4, q.width * 4, q.height * 4), fill=255); m = m.resize(q.size, 1); b = Image.new('RGB', q.size, i.getpixel((6, 6))); b.paste(q, (0, 0), m); q = b.rotate(90, expand=True)
o = Image.new('RGB', (q.width + 8, q.height + 8), i.getpixel((6, 6))); o.paste(q, (4, 4)); o.save('/tmp/seven-eyes-trena.png')
P
TRIM=1 $k /tmp/seven-eyes-trena.png $p/bruna-trena.webp 300 &
for n in dues una; do $k /tmp/seven-eyes-wig-$n.png $p/bruna-trenes@$n.webp 537 & done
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

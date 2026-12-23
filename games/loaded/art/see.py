"""Draws the found eyes over the heads, and each body, on one page: python3 art/see.py out.png id ..."""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
D = Path(__file__).parent.parent / 'src/assets/rivals'; B = json.loads((D / 'rivals.json').read_text()); out, *ids = sys.argv[1:]
page = Image.new('RGB', (1536 + 768, 512 * len(ids)), '#1d1420')
for r, id in enumerate(ids):
    h = Image.open(D / f'{id}-heads.webp').resize((768 * 2, 1024)); d = ImageDraw.Draw(h)
    for i, e in enumerate(B[id]['eyes']):
        for x, y, w, t in e: X, Y = (i % 3) * 512, (i // 3) * 512; d.ellipse([X + (x - w) * 512, Y + (y - t) * 512, X + (x + w) * 512, Y + (y + t) * 512], outline='#ff00ff', width=5)
    h = h.resize((768, 512)); page.paste(h, (0, r * 512), h); b = Image.open(D / f'{id}.webp').resize((768, 512)); page.paste(b, (768, r * 512), b)
page.crop((0, 0, 1536, page.height)).save(out)
# and each one put together as the game does it: the six heads on the body
s = 60; rows = Image.new('RGB', (6 * 330, 460 * len(ids)), '#1d1420')
for r, id in enumerate(ids):
    a = B[id]; w, h = round(a['size'] * s), round(a['size'] / 1.5 * s); b = Image.open(D / f'{id}.webp').resize((w, h)); H = Image.open(D / f'{id}-heads.webp'); hs = round(a['head'] * s)
    for i in range(6):
        c = Image.new('RGBA', (330, 460), '#1d1420'); x, y = 165 - w // 2, 450 - h; c.alpha_composite(b.crop((max(0, -x), 0, max(0, -x) + 330, h)) if x < 0 else b, (max(0, x), y)); f = H.crop(((i % 3) * 512, (i // 3) * 512, (i % 3) * 512 + 512, (i // 3) * 512 + 512)).resize((hs, hs))
        hx, hy = round(x + a['neck'][0] * w - hs / 2), round(y + a['neck'][1] * h - hs); f = f.crop((max(0, -hx), max(0, -hy), hs, hs)); c.alpha_composite(f, (max(0, hx), max(0, hy))); rows.paste(c.convert('RGB'), (i * 330, r * 460))
rows.save(out.replace('.png', '-on.png'))

"""TINT=r,g,b multiplies the colours (0-2), to bring an orange drawing back to the palette.
Cuts a drawing out of its flat #00a0ff background.   python3 tools/key.py in.png out.webp [size] [left top right bottom, 0-1]
    BOX=x,y,side or x,y,w,h   a piece in pixels, which may stick out of the drawing      TRIM=1   cuts away what is empty"""
import os, sys, subprocess, tempfile
from PIL import Image
src, out = sys.argv[1:3]; size = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
im = Image.open(src).convert('RGB')
key = im.getpixel((6, 6))
if len(sys.argv) > 7:
    l, t, r, b = (float(v) for v in sys.argv[4:8]); w, h = im.size; im = im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))
if os.environ.get('BOX'):
    x, y, n, *m = (int(v) for v in os.environ['BOX'].split(',')); q = Image.new('RGB', (n, *(m or [n])), key); q.paste(im, (-x, -y)); im = q
tint = [float(v) for v in os.environ.get('TINT', '1,1,1').split(',')]
memo = {}
def cut(p):
    # how much of the pixel is background: blue beyond red, measured against the key itself
    r, g, b = p; bg = ((b - r) / (key[2] - key[0]) - .12) / .7; bg = 0 if bg < 0 else 1 if bg > 1 else bg; a = 1 - bg
    if bg < .01: return (r, g, b, 255)
    if a < .03: return (90, 60, 40, 0)
    c = [max(0, min(255, (v - k * bg) / a)) for v, k in zip(p, key)]; c[2] = min(c[2], max(c[0], c[1]) * .8)
    return (*map(int, c), int(a * 255))
hard = float(os.environ.get('CONTRAST', '1'))
done = cut
def cut(p):
    q = done(p); return (*(max(0, min(255, int((v * k - 128) * hard + 128))) for v, k in zip(q, tint)), q[3])
px = [memo[p] if p in memo else memo.setdefault(p, cut(p)) for p in im.getdata()]
res = Image.new('RGBA', im.size); res.putdata(px)
if os.environ.get('TRIM'): res = res.crop(res.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())
k = size / max(res.size); res = res.resize((round(res.width * k), round(res.height * k)), Image.LANCZOS)
with tempfile.NamedTemporaryFile(suffix='.png') as f:
    res.save(f.name); subprocess.run(['cwebp', '-quiet', '-q', '88', '-alpha_q', '95', f.name, '-o', out], check=True)
print(out, res.size, 'key', key)

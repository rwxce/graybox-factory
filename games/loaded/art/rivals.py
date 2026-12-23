"""Turns the raw drawings into what the game loads: python3 art/rivals.py [id ...]
Keys out the flat cyan, takes the painted head off the body (the game puts one of the six on), finds the white of the eyes, and writes webp and rivals.json."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
HERE = Path(__file__).parent; RAW = HERE / 'raw'; OUT = HERE.parent / 'src/assets/rivals'; OUT.mkdir(parents=True, exist_ok=True)
CONF = json.loads((HERE / 'rivals.json').read_text())  # per rival: takes, size, the ellipse of the painted head, neck, iris, eyes put right by hand
KEY = np.array([0, 194, 255], float)
def cut(im):
    a = np.asarray(im.convert('RGB')).astype(float); key = np.median(np.concatenate([a[:6].reshape(-1, 3), a[:, :6].reshape(-1, 3)]), 0)
    cyan = np.minimum(a[..., 1], a[..., 2]) - a[..., 0]; full = min(key[1], key[2]) - key[0]  # how much of the key colour is left in each pixel
    alpha = 1 - np.clip((cyan - 14) / (full * 0.62 - 14), 0, 1); near = np.linalg.norm(a - key, axis=2) < 60; alpha[near] = 0
    b = a.copy(); m = alpha > 0.02; b[m] = (a[m] - key * (1 - alpha[m])[:, None]) / alpha[m][:, None]
    spill = np.maximum(0, np.minimum(b[..., 1], b[..., 2]) - np.maximum(b[..., 0], 0) - 6); edge = nd.binary_dilation(alpha < 0.98, iterations=5); b[..., 1] -= spill * edge * 0.8; b[..., 2] -= spill * edge
    lab, n = nd.label(alpha > 0.3); 
    if n: big = np.bincount(lab.ravel())[1:]; keep = np.isin(lab, 1 + np.where(big > 900)[0]); alpha *= nd.binary_dilation(keep, iterations=3)
    return np.dstack([np.clip(b, 0, 255), alpha * 255]).astype(np.uint8)
def eyes(cell, hint):  # the two biggest white patches in the middle of the face
    if hint is not None: return hint
    a = cell.astype(float); hi = a[..., :3].max(2); lo = a[..., :3].min(2); n = cell.shape[0]; y, x = np.mgrid[:n, :n] / n
    w = (lo > 118) & ((hi - lo) / np.maximum(hi, 1) < 0.42) & (a[..., 3] > 250) & (y > 0.3) & (y < 0.66) & (x > 0.2) & (x < 0.8); w = nd.binary_closing(nd.binary_opening(w, iterations=1), iterations=3)
    lab, k = nd.label(w); out = []
    for i in range(1, k + 1):
        yy, xx = np.where(lab == i)
        if len(yy) > n * n * 0.0012: out.append((len(yy), [round(float(v), 4) for v in ((xx.min() + xx.max()) / 2 / n, (yy.min() + yy.max()) / 2 / n, (xx.max() - xx.min()) / 2 / n, (yy.max() - yy.min()) / 2 / n)]))
    out = [e for _, e in sorted(out, reverse=True)[:2]]; return sorted(out)
book = json.loads((OUT / 'rivals.json').read_text()) if (OUT / 'rivals.json').exists() else {}
for id in sys.argv[1:] or CONF:
    c = CONF[id]; body = cut(Image.open(RAW / f"{id}-body-{c['take'][0]}.png")); H, W = body.shape[:2]; cx, cy, rx, ry = c['skull']; y, x = np.mgrid[:H, :W]
    e = np.sqrt(((x / W - cx) / rx) ** 2 + ((y / H - cy) / ry) ** 2); inside = np.clip((1.0 - e) / 0.05, 0, 1); up = y / H < c['shoulder']
    body[..., 3] = (body[..., 3] * np.where(up, 1 - inside, 1)).astype(np.uint8)
    if c.get('hair'): x0, x1, y1 = c['hair']; body[..., 3][(x / W > x0) & (x / W < x1) & (y / H < y1)] = 0
    dark = inside * (~up); body[..., :3] = (body[..., :3] * (1 - dark[..., None]) + np.array(c.get('throat', [58, 28, 24])) * dark[..., None]).astype(np.uint8)
    low = np.where(body[..., 3].max(1) > 40)[0].max(); body = np.roll(body, H - 1 - low, 0); body[:H - 1 - low] = 0 if low < H - 1 else body[:0]
    Image.fromarray(body).save(OUT / f'{id}.webp', quality=86, method=6)
    heads = cut(Image.open(RAW / f"{id}-heads-{c['take'][1]}.png").resize((1536, 1024), Image.LANCZOS)); sheet = np.zeros_like(heads); found = []
    for i in range(6):
        r, k = divmod(i, 3); cell = heads[r * 512:r * 512 + 512, k * 512:k * 512 + 512].copy(); cell[[0, 1, 2, -1, -2, -3]] = 0; cell[:, [0, 1, 2, -1, -2, -3]] = 0
        ys, xs = np.where(cell[..., 3] > 60); bottom = ys.max(); neck = xs[ys > bottom - 40]; dx = round(256 - (np.median(neck) + (xs.min() + xs.max()) / 2) / 2); dy = 500 - bottom  # every neck on the same point
        dx += c.get('move', {}).get(str(i), [0, 0])[0]; dy += c.get('move', {}).get(str(i), [0, 0])[1]
        cell = nd.shift(cell, (dy, dx, 0), order=0); fade = np.clip((512 - 8 - np.arange(512)) / 26, 0, 1); cell[..., 3] = (cell[..., 3] * fade[:, None]).astype(np.uint8)
        sheet[r * 512:r * 512 + 512, k * 512:k * 512 + 512] = cell; found.append([] if i == 3 else eyes(cell, c.get('eyes', {}).get(str(i))))
    Image.fromarray(sheet).save(OUT / f'{id}-heads.webp', quality=88, method=6)
    book[id] = {'size': c['size'], 'neck': [c['neck'][0], c['neck'][1] + (H - 1 - low) / H], 'head': c['head'], 'eyes': found, 'iris': c['iris']}; print(id, 'moved down', H - 1 - low, 'eyes', [len(f) for f in found])
(OUT / 'rivals.json').write_text(json.dumps(book, separators=(',', ':')))

"""Raw Codex pictures -> src/assets/foes/*.png + sheets.json. Run: python3 build.py  (needs PIL, numpy)

raw/<id>-<take>.png is a 4-column picture on magenta: move 4 / attack 3 + hurt 1 / die 3 / rage 2 (great only).
Also writes check/contact.png, check/moves.png and check/grey.png to look at.
"""
import json
from pathlib import Path
import numpy as np
np.seterr(all='ignore')  # macOS numpy warns about harmless matrix products
from PIL import Image

H = Path(__file__).parent
OUT = H.parents[1] / 'src/assets/foes'
CHECK = H / 'check'

# light = brighter than drawn, flash = {(row, col): share of the flash kept}
# id: take, cell, wanted height of the standing pose (median of the move row) and options:
#   float = pixels above the ground for a flier, free = the same for one (row, col), nudge = {(row, col): dx}, by = 'w' to size by width
FOES = {
    'ghoul': (1, 64, 46, {}),
    'hound': (1, 64, 57, {'by': 'w', 'free': {(1, 1): 7}}),
    'crawler': (1, 64, 18, {'light': 1.35}),
    'bowbones': (1, 64, 46, {}),
    'bloat': (1, 64, 48, {'by': 'w', }),
    'wisp': (1, 64, 32, {'light': 1.25, 'float': 10, 'free': {(2, 1): 5, (2, 2): 1}}),
    'shieldbones': (1, 64, 48, {}),
    'stalker': (1, 64, 44, {'light': 1.4}),
    'cultist': (1, 64, 45, {'light': 1.3, 'flash': {(1, 1): .5}}),
    'knight': (1, 80, 58, {'light': 1.2}),
    'thrall': (1, 64, 44, {}),
    'miller': (2, 192, 140, {}),
    'drowned': (1, 192, 140, {}),
    'ossuary': (1, 192, 128, {}),
    'moth': (1, 192, 155, {'by': 'w', 'float': 14, 'free': {(2, 1): 7, (2, 2): 0}}),
    'twins': (1, 192, 125, {'variant': ('twins2', 1, 125, {})}),
    'hollowking': (1, 192, 150, {}),
    'stag': (1, 192, 135, {}),
}

RAMPS = {
    'night': '0a0711 14101f 1f1a2e',
    'dusk': '2f2a4a 433c60 5d5478 7d7494 a29ab0',
    'moss': '26352f 384d40 4f6b58 71896b 97a77f',
    'bone': '4a3d38 6b5a4b 8c785d a8926f c9b48a e0cfa6 f3e8cb',
    'blood': '2b161c 452229 633333 854c45 a5675a',
    'ash': '58545c 807a7c aaa39c cdc6b9',
    'ember': '8a3416 c9571f ff8a3d ffbd5e ffe6a0',
    'teal': '1f6f68 3bb39f 6ff2d6 c8fff0',
}
rgb = lambda s: [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in s.split()]
PAL = [(n, c) for n, s in RAMPS.items() for c in rgb(s)]
COL = np.array([c for _, c in PAL], np.uint8)
FAM = np.array([n for n, _ in PAL])
DARK = COL.sum(1) < 150
OUTLINE = 1  # fixed: index of #14101f in PAL


def lab(a):
    a = np.asarray(a, float) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    l = np.cbrt(a @ np.array([[.4122, .2119, .0883], [.5363, .6807, .2817], [.0514, .1074, .6300]]))
    return l @ np.array([[.2105, 1.9780, .0259], [.7936, -2.4286, .7828], [-.0041, .4506, -.8087]])


def label(mask):
    """4-connected components, two-pass union-find over horizontal runs."""
    out = np.zeros(mask.shape, int); par = [0]
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    prev = []
    for y, line in enumerate(mask):
        e = np.flatnonzero(np.diff(np.r_[0, line.astype(int), 0])); runs = []
        for a, b in zip(e[::2], e[1::2]):
            ids = [find(i) for c, d, i in prev if c < b and d > a]
            if ids:
                k = min(ids)
                for i in ids: par[i] = k
            else: k = len(par); par.append(k)
            out[y, a:b] = k; runs.append((a, b, k))
        prev = runs
    root = np.array([find(i) for i in range(len(par))])
    return root[out]


def read(path, teal, light):
    """Palette index per raw pixel, -1 where the magenta was."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    spill = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    bg = (spill > 95) | ((spill > 45) & (np.minimum(a[..., 0], a[..., 2]) > 150))   # magenta, and pale pink left between claws
    edge = np.pad(bg, 3); edge = np.any([np.roll(edge, (i, j), (0, 1)) for i in range(-3, 4) for j in range(-3, 4)], 0)[3:-3, 3:-3]
    fix = np.clip(spill - 14, 0, None) * (spill > 36) * edge   # half magenta edge pixels lose their pink; violet inside the body stays
    a = a.copy(); a[..., 0] -= fix; a[..., 2] -= fix
    a = np.where(a.sum(2, keepdims=True) > 110, a * light, a).clip(0, 255).astype(int)   # outlines stay dark
    use = np.flatnonzero(FAM != ('ember' if teal else 'teal'))
    pal = lab(COL[use]); flat, inv = np.unique(a.reshape(-1, 3).clip(0, 255) // 4 * 4 + 2, axis=0, return_inverse=True)
    def pick(c):
        d = ((lab(c)[:, None] - pal) ** 2).sum(2)
        dull = (c[:, 0] - c[:, 2] < 118 * light) | (c[:, 0] < 150 * light)   # brown horn and leather must not turn to ember
        d[np.ix_(dull, FAM[use] == 'ember')] = 9
        return d.argmin(1)
    near = np.concatenate([pick(p) for p in np.array_split(flat, len(flat) // 4000 + 1)])
    idx = use[near][inv.reshape(-1)].reshape(bg.shape)
    idx[bg] = -1
    return idx


def frames(idx, rows, want):
    """One index picture per wanted (row, col); whole pieces go to the cell that holds their middle, so nothing is cut."""
    h, w = idx.shape; lab_ = label(idx >= 0); n = lab_.max() + 1
    ys, xs = np.nonzero(lab_); ids = lab_[ys, xs]; cnt = np.bincount(ids, minlength=n).clip(1)
    cy = np.bincount(ids, ys, n) / cnt; cx = np.bincount(ids, xs, n) / cnt
    own = (np.minimum(cy * rows // h, rows - 1) * 4 + np.minimum(cx * 4 // w, 3)).astype(int); own[cnt < 12] = -1; own[0] = -1
    grid = own[lab_]; out = {}; low = {}
    for r, c in want:
        m = grid == r * 4 + c
        if not m.any(): raise SystemExit(f'empty cell {r},{c}')
        yy, xx = np.nonzero(m); box = np.s_[yy.min():yy.max() + 1, xx.min():xx.max() + 1]
        out[r, c] = np.where(m, idx, -1)[box]; low[r, c] = yy.max() - r * h / rows
    return out, low


def cuts(f, p, axis):
    """Cut lines about p apart, bent to run along the drawn pixel edges when the drawn pixels are big enough to see."""
    n = f.shape[axis]; k = max(1, round(n / p))
    if p < 3: return np.linspace(0, n, k + 1)
    c = np.where(f[..., None] < 0, 255, COL[f]).astype(float)
    g = np.r_[0, np.abs(np.diff(c, axis=axis)).sum(2).sum(1 - axis), 0]
    lo, hi = max(1, int(p * .72)), int(np.ceil(p * 1.28))
    best = np.full(n + 1, -1e18); best[0] = 0; back = np.zeros(n + 1, int); bend = g.mean() * 1.5
    for x in range(1, n + 1):
        for s in range(lo, min(hi, x) + 1):
            v = best[x - s] + g[x] - bend * (s - p) ** 2
            if v > best[x]: best[x], back[x] = v, x - s
    x, r = n, [n]
    while x > 0: x = back[x]; r.append(x)
    return np.array(r[::-1], float)


def shrink(f, p):
    """Each target pixel takes the colour most of its raw pixels have; sparks of light in the eyes weigh more."""
    ys, xs = cuts(f, p, 0), cuts(f, p, 1); n = len(PAL)
    weight = np.where(FAM == 'ember', 2.2, np.where(FAM == 'teal', 1.6, np.where(DARK, .9, 1.0)))
    out = np.full((len(ys) - 1, len(xs) - 1), -1)
    # two samples per raw pixel, so cells with broken edges still weigh right
    for i in range(len(ys) - 1):
        yy = np.arange(ys[i] + .25, ys[i + 1], .5).astype(int)
        for j in range(len(xs) - 1):
            v = f[np.ix_(yy, np.arange(xs[j] + .25, xs[j + 1], .5).astype(int))].ravel()
            solid = v[v >= 0]
            if len(solid) * 2 < len(v): continue
            b = np.bincount(solid, minlength=n) * weight
            fam = {k: b[FAM == k].sum() for k in RAMPS}          # vote by family first, or dithering loses to one flat colour
            k = max(fam, key=fam.get); out[i, j] = np.where(FAM == k, b, -1).argmax()
    return out


def tidy(f):
    """Drops crumbs, then closes the dark outline where the reduction broke it."""
    f = np.pad(f, 1, constant_values=-1); l = label(f >= 0); size = np.bincount(l.ravel()); size[0] = 0
    hot = np.isin(FAM, ['ember', 'teal'])
    f[(size[l] < 3) & (f >= 0)] = -1
    lit = (f >= 0) & ~DARK[f] & ~hot[f]
    near = np.zeros_like(lit)
    near[1:] |= lit[:-1]; near[:-1] |= lit[1:]; near[:, 1:] |= lit[:, :-1]; near[:, :-1] |= lit[:, 1:]
    f[near & (f < 0)] = OUTLINE
    yy, xx = np.nonzero(f >= 0)
    return f[yy.min():yy.max() + 1, xx.min():xx.max() + 1]


def middle(f): return np.nonzero(f >= 0)[1].mean()


def follow(f, ref, ax):
    """The x of f that lies on ref's anchor ax when the upper bodies overlap best (same feet line)."""
    a, b = (COL[g].sum(2) * (g >= 0) for g in (ref, f)); h = min(len(a), len(b)); top = int(h * .6)
    a, b = (np.pad(g[len(g) - h:][:top], ((0, 0), (90, 90))).astype(float) for g in (a, b)); W = max(a.shape[1], b.shape[1])
    a, b = (np.pad(g, ((0, 0), (0, W - g.shape[1]))) for g in (a, b))
    guess = middle(f) - ax
    s = max(range(int(guess) - 9, int(guess) + 10), key=lambda s: (np.roll(b, -s, 1) * a).sum())
    return ax + s


def build(id, take, cell, size, opt, great):
    rows = 4 if great else 3
    want = [(0, c) for c in range(4)] + [(1, c) for c in range(4)] + [(2, c) for c in range(3)] + ([(3, 0), (3, 1)] if great else [])
    raw, low = frames(read(H / f'raw/{id}-{take}.png', id == 'thrall', opt.get('light', 1)), rows, want)
    p = np.median([raw[0, c].shape[opt.get('by') == 'w'] for c in range(4)]) / size
    foot = (cell // 2, cell - (6 if cell < 100 else 12))
    for k, keep in opt.get('flash', {}).items():   # a flash wider than the cell loses its outer rays
        f = raw[k]; yy, xx = np.nonzero((FAM[f] == 'ember') & (f >= 0) & (np.arange(f.shape[1]) > f.shape[1] * .7)); cy, cx = yy.mean(), xx.mean()
        Y, X = np.indices(f.shape); far = (np.hypot(Y - cy, X - cx) > keep * np.hypot(yy - cy, xx - cx).max()) & (X > cx); f[far] = -1
        raw[k] = f[:, :np.nonzero((f >= 0).any(0))[0].max() + 1]
    fr = {}
    for k, f in raw.items():   # a lunge, a fall or a raised weapon a little larger than the cell is drawn slightly smaller
        for fit in (1, .98, .96, .94, .92, .9, .88, .86):
            fr[k] = tidy(shrink(f, p / fit))
            if fr[k].shape[1] <= cell - 2 and fr[k].shape[0] <= foot[1] - opt.get('float', 0): break
        if fit < 1: print(f'  {id} {k} drawn at {fit}')
    sheet = np.full((rows * cell, 4 * cell), -1); a0 = middle(fr[0, 0]); biggest = [0, 0]
    for (r, c), f in fr.items():
        same = (r == 0 and c) or (r, c) == (1, 2)
        ax = follow(f, fr[0, 0], a0) if same else follow(f, fr[3, 0], middle(fr[3, 0])) if (r, c) == (3, 1) else middle(f)
        h, w = f.shape; biggest = [max(biggest[0], w), max(biggest[1], h)]
        up = opt.get('float', 0)
        if up and r < 2: up += round((max(low[0, k] for k in range(4)) - low[r, c]) / p)   # fliers keep the height they were drawn at
        x = round(foot[0] - ax) + opt.get('nudge', {}).get((r, c), 0); y = foot[1] + 1 - h - opt.get('free', {}).get((r, c), up)
        if w > cell - 2 or y < 1: raise SystemExit(f'{id} {r},{c} is {w}x{h}: does not fit {cell}')
        x = min(max(x, 1), cell - 1 - w)
        at = sheet[r * cell + y:r * cell + y + h, c * cell + x:c * cell + x + w]; at[f >= 0] = f[f >= 0]
    rgba = np.zeros((*sheet.shape, 4), np.uint8); on = sheet >= 0; rgba[on, :3] = COL[sheet[on]]; rgba[on, 3] = 255
    print(f'{id:11} raw pixel {p:.2f}  cell {cell}  largest {biggest[0]}x{biggest[1]}  move heights {[fr[0, c].shape[0] for c in range(4)]}')
    return rgba, foot


def anims(great, first=0, tag=''):
    a = {'move': (0, 0, 4, 6 if great else 8), 'attack': (1, 0, 3, 6), 'hurt': (1, 3, 1, 8), 'die': (2, 0, 3, 5 if great else 8)}
    if great: a['rage'] = (3, 0, 2, 5)
    return {k + tag: {'row': r + first, 'from': f, 'n': n, 'fps': s} for k, (r, f, n, s) in a.items()}


def main():
    OUT.mkdir(parents=True, exist_ok=True); CHECK.mkdir(exist_ok=True); sheets = {}; pics = {}
    for id, (take, cell, size, opt) in FOES.items():
        great = cell > 100; im, foot = build(id, take, cell, size, opt, great); an = anims(great)
        if 'variant' in opt:
            v = opt['variant']; two, _ = build(v[0], v[1], cell, v[2], v[3], great)
            im = np.concatenate([im, two]); an |= anims(great, 4, '2')
        Image.fromarray(im).save(OUT / f'{id}.png', optimize=True); pics[id] = im
        sheets[id] = {'file': f'{id}.png', 'cell': [cell, cell], 'foot': list(foot), 'anims': an}
    (OUT / 'sheets.json').write_text('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sheets.items()) + '\n}\n')
    check(sheets, pics)


def check(sheets, pics):
    """Validates the written files and draws the pictures to look at."""
    used = set()
    for id, s in sheets.items():
        im = np.asarray(Image.open(OUT / s['file'])); w, h = s['cell']; a = im[..., 3]
        assert im.shape[0] % h == 0 and im.shape[1] % w == 0 and set(np.unique(a)) <= {0, 255}, id
        c = im[a > 0][:, :3].astype(int); assert not ((np.minimum(c[:, 0], c[:, 2]) - c[:, 1]) > 60).any(), id
        used |= set(map(tuple, np.unique(c, axis=0)))
        for n, an in s['anims'].items():
            for k in range(an['n']):
                f = a[an['row'] * h:(an['row'] + 1) * h, (an['from'] + k) * w:(an['from'] + k + 1) * w]
                assert f.any() and not (f[0].any() or f[-1].any() or f[:, 0].any() or f[:, -1].any()), (id, n, k)
    assert used <= set(map(tuple, COL)); print(len(sheets), 'sheets valid,', len(used), 'colours')
    moss = (47, 64, 54); small = [k for k, s in sheets.items() if s['cell'][0] < 100]; big = [k for k in sheets if k not in small]

    def strip(id, names):
        id, two = id.rstrip('+'), '2' if id.endswith('+') else ''; names = [n + two for n in names]; s = sheets[id]; w, h = s['cell']; return np.concatenate([pics[id][s['anims'][n]['row'] * h:(s['anims'][n]['row'] + 1) * h, (s['anims'][n]['from'] + k) * w:(s['anims'][n]['from'] + k + 1) * w] for n in names if n in s['anims'] for k in range(s['anims'][n]['n'])], 1)

    def page(strips, name, grey=False, cols=1):
        gap = 4; W = max(s.shape[1] for s in strips); lines = [strips[i:i + cols] for i in range(0, len(strips), cols)]
        im = Image.new('RGB', (W * cols, sum(max(s.shape[0] for s in l) + gap for l in lines)), moss); y = 0
        for l in lines:
            for i, s in enumerate(l): p = Image.fromarray(s); im.paste(p, (i * W, y), p)
            y += max(s.shape[0] for s in l) + gap
        im = im.resize((im.width * 3, im.height * 3), 0); (im.convert('L') if grey else im).save(CHECK / f'{name}.png')
    every = ['move', 'attack', 'hurt', 'die', 'rage']
    big.insert(big.index('twins') + 1, 'twins+')   # the second brother
    if small: page([strip(k, every) for k in small], 'contact-common')
    for i in range(0, len(big), 2): page([strip(k, e) for k in big[i:i + 2] for e in (['move', 'hurt', 'rage'], ['attack', 'die'])], f'contact-great-{i // 2 + 1}')
    page([strip(k, ['move']) for k in small + big], 'moves')
    page([strip(k, ['move'])[:, :sheets[k.rstrip('+')]['cell'][0]] for k in small + big], 'grey', True, 6)
    whole = [Image.open(p) for p in sorted(CHECK.glob('contact-*-*.png')) + [CHECK / 'contact-common.png'] if p.exists()]
    im = Image.new('RGB', (max(w.width for w in whole), sum(w.height for w in whole)), moss); y = 0
    for w in whole[-1:] + whole[:-1]: im.paste(w, (0, y)); y += w.height
    im.save(CHECK / 'contact.png')


if __name__ == '__main__': main()

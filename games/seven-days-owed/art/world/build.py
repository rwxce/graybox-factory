#!/usr/bin/env python3
"""raw/*.png -> src/assets/world/*.png + sheets.json, public/icon.png, mock/*.png.  Run: python3 art/world/build.py"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.cluster.vq import kmeans2

HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.dirname(os.path.dirname(HERE))
RAW, MOCK = HERE + '/raw/', HERE + '/mock/'; OUT = GAME + '/src/assets/world/'
BIOMES = 'village graveyard marsh wood crypt moor court'.split()
LOOK = ['14101f', '2f2a4a', '4f6b58', 'c9b48a', 'ff8a3d', '6ff2d6']
GLOW = ['0f2230', '123a40', '17565a', '238577', '3fbfa5']   # steps of teal for light in the dark; too few pixels to be found by counting
rgb = lambda h: [int(h[i:i + 2], 16) for i in (0, 2, 4)]
luma = lambda a: a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114
problems = []
TINT = {'moor': (1., 1.1, .8), 'crypt': (.86, .98, 1.1), 'graveyard': (.97, 1.05, .95)}   # keeps the violet places apart

# Take used of each raw picture; change the number to pick another one.
TAKE = {'logo': 2, 'pickups': 2, 'icons': 2}
def raw(n):
    f = f'{RAW}{n}-{TAKE.get(n, 1)}.png'
    return np.asarray(Image.open(f).convert('RGB')).astype(float) if os.path.exists(f) else None

def reduce(a, w, h):
    """One colour per art pixel: the medoid of the middle of its block, so no blended edge colours."""
    H, W = a.shape[:2]
    if (W, H) == (w, h): return a.copy()
    out = np.zeros((h, w, 3)); py, px = H / h, W / w
    for y in range(h):
        for x in range(w):
            c = a[int((y + .22) * py):max(int((y + .78) * py), int((y + .22) * py) + 1), int((x + .22) * px):max(int((x + .78) * px), int((x + .22) * px) + 1)].reshape(-1, 3)
            out[y, x] = c[np.abs(c - np.median(c, 0)).sum(1).argmin()]
    return out

def key(a):
    """Magenta away. Alpha is 0 or 1; an edge pixel with a pink tinge becomes outline."""
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    alpha = m < 75
    edge = alpha & nd.binary_dilation(~alpha, np.ones((3, 3)))
    a = a.copy(); a[edge & (m > 34)] = rgb('14101f'); a[~alpha] = 0
    lab, n = nd.label(alpha, np.ones((3, 3)))   # single stray pixels
    if n:
        size = nd.sum(alpha, lab, range(1, n + 1))
        for i, s in enumerate(size):
            if s < 3: alpha[lab == i + 1] = False
    return np.dstack([a * alpha[..., None], alpha * 255.])

def grade(a, mean, contrast, sat=1.):
    """Moves a floor or wall to its place in the value plan; warm bright specks never look like danger."""
    g = luma(a)[..., None]; a = g + (a - g) * sat
    warm = np.clip((a[..., :1] - a[..., 2:] - 30) / 40, 0, 1); a = a * (1 - .6 * warm) + g * .6 * warm
    m = a.reshape(-1, 3).mean(0); a = m + (a - m) * contrast
    return np.clip(a * mean / luma(a).mean(), 0, 255)

def cut(cost, closed=False):
    """Cheapest top-to-bottom path through cost (rows, cols); closed = ends where it starts."""
    def run(c):
        d = c.copy(); n = d.shape[1]
        for y in range(1, len(d)):
            p = np.pad(d[y - 1], 1, constant_values=1e9); d[y] += np.min([p[:n], p[1:n + 1], p[2:]], 0)
        x = int(d[-1].argmin()); tot = d[-1, x]; path = [x]
        for y in range(len(d) - 2, -1, -1):
            lo = max(0, x - 1); x = lo + int(d[y, lo:x + 2].argmin()); path.append(x)
        return tot, path[::-1]
    if not closed: return run(cost)[1]
    best = (1e18, None)
    for s in range(cost.shape[1]):
        c = cost.copy(); keep = c[0, s]; c[0] = 1e8; c[0, s] = keep
        c[-1, [i for i in range(c.shape[1]) if abs(i - s) > 1]] = 1e8
        best = min(best, run(c), key=lambda t: t[0])
    return best[1]

def wrap_x(a, band):
    """Makes the left and right side meet: rolls the seam to the middle and covers it with a strip that has none."""
    h, w = a.shape[:2]; r = np.roll(a, w // 2, 1); c = w // 2; x0, x1 = c - band, c + band
    d = ((r[:, x0:x1] - a[:, x0:x1]) ** 2).sum(2) + 1
    left, right = cut(d[:, :band - 2], True), cut(d[:, band + 2:], True)
    for y in range(h): r[y, x0 + left[y]:c + 2 + right[y]] = a[y, x0 + left[y]:c + 2 + right[y]]
    return np.roll(r, -(w // 2), 1)
seamless = lambda a, band=20: wrap_x(wrap_x(a, band).swapaxes(0, 1), band).swapaxes(0, 1)

def seam(a, axis):
    """Jump across the edge against the strongest line between neighbours inside; up to 1 it is part of the pattern."""
    a = a if axis == 1 else a.swapaxes(0, 1)
    inside = np.abs(np.diff(a, axis=1)).sum(2).mean(0)
    return np.abs(a[:, 0] - a[:, -1]).sum(1).mean() / max(inside.max(), 1)

# ---------- floors and walls ----------
FLOOR = {  # mean and contrast of ground, then path, then wall front
    'village': (56, .85, 74, .6, 74), 'graveyard': (50, .8, 66, .65, 66), 'marsh': (42, .95, 54, .75, 58),
    'wood': (47, .8, 60, .6, 62), 'crypt': (50, .8, 68, .8, 62), 'moor': (54, .55, 72, .8, 66), 'court': (43, .85, 62, .7, 60)}
def textures(b):
    three = ['crypt', 'moor', 'court']
    if b in three and raw('floors3') is not None and raw('biome-' + b + '.ground') is None:
        i = three.index(b); f, wl = raw('floors3'), raw('walls3')
        q = f.shape[0] // 2; g, p = (reduce(f[r * q:(r + 1) * q, i * q:(i + 1) * q], 128, 128) for r in (0, 1))
        top, front = reduce(wl[:q, i * q:(i + 1) * q], 128, 128), reduce(wl[q:, i * q:(i + 1) * q], 128, 128)[:32]
        g, p, top = (np.pad(t[2:-2, 2:-2], ((2, 2), (2, 2), (0, 0)), 'edge') for t in (g, p, top))   # darker rim between the pictures
    else:
        g, p, wl = (reduce(raw(f'biome-{b}.{k}'), 128, 128) for k in ('ground', 'path', 'wall'))
        if raw('ground-' + b) is not None: g = reduce(raw('ground-' + b), 128, 128)
        top, front = np.vstack([wl[1:63], wl[1:63], wl[1:5]]), wl[64:96]
    m = FLOOR[b]; tint = np.array(TINT.get(b, (1, 1, 1))); g, p = g * tint, p * tint
    return dict(ground=seamless(grade(g, m[0], m[1])), path=seamless(grade(p, m[2], m[3], .8)),
                walltop=seamless(grade(top, 27, .7, .8)), wallfront=wrap_x(grade(front, m[4], .95), 14))

def frame(base, other, band):
    """other inside, base around it, joined along the cheapest line: variants that all fit each other."""
    n = len(base); d = ((base - other) ** 2).sum(2) + 1; keep = np.ones((n, n), bool)
    for rot in range(4):
        path = cut(np.rot90(d, rot)[:, 1:band]); k = np.zeros((n, n), bool)
        for y in range(n): k[y, 1 + path[y]:] = True
        keep &= np.rot90(k, -rot)
    return np.where(keep[..., None], other, base)
def patches(t, n=16):
    big = np.pad(t, ((0, n), (0, n), (0, 0)), 'wrap')
    return [big[y:y + n, x:x + n] for y in range(0, 128, 8) for x in range(0, 128, 8)]
def tile_row(t):
    out = []
    for name, n in (('ground', 6), ('path', 2), ('walltop', 4)):
        ps = patches(t[name]); mean = t[name].reshape(-1, 3).mean(0)
        busy = [p.std((0, 1)).sum() + np.abs(p.mean((0, 1)) - mean).sum() for p in ps]; order = np.argsort(busy)
        base = min((seamless(ps[i], 5) for i in order[:12]), key=lambda s: seam(s, 0) + seam(s, 1)); out.append(base)
        for k in range(1, n): out.append(frame(base, ps[order[int(len(ps) * (.35 + .6 * k / n))]], 6))
    f = t['wallfront']; big = np.hstack([f, f])   # the 32 pixels that repeat best
    x = min(range(0, 128, 1), key=lambda x: np.abs(big[:, x] - big[:, x + 32]).sum() + np.abs(big[:, x + 31] - big[:, (x - 1) % 128]).sum())
    s = big[:, x:x + 32]; s = wrap_x(s, 6) if seam(s, 1) > .6 else s
    return out + [s[:16, :16], s[:16, 16:], s[16:, :16], s[16:, 16:]]

def path_edges():
    """16 masks, white where the path shows. Column = 1 path above + 2 right + 4 below + 8 left."""
    rs = np.random.RandomState(5); depth = [np.clip(np.round(np.convolve(rs.randn(24), np.ones(3) / 3, 'same')[4:20] * 2.2 + 3), 1, 6) for _ in range(4)]
    out = np.zeros((16, 256, 4)); i = np.arange(16)
    for n in range(16):
        m = np.ones((16, 16), bool); y, x = np.mgrid[:16, :16]
        for side, d in enumerate((y, 15 - x, 15 - y, x)):
            if not n >> side & 1:
                wob = depth[side].copy(); wob[[0, -1]] = 3    # the same at both ends, so neighbours meet
                m &= d >= (wob[x] if side % 2 == 0 else wob[y])
        for a, b, cy, cx in ((0, 1, 0, 15), (1, 2, 15, 15), (2, 3, 15, 0), (3, 0, 0, 0)):
            if not n >> a & 1 and not n >> b & 1: m &= abs(y - cy) + abs(x - cx) >= 10
        out[:, n * 16:n * 16 + 16] = np.where(m[..., None], 255, 0)
    return out

# ---------- sprites ----------
def cells(n, names, cols, w, h, lines=None):   # lines: where the rows really end, if not on the grid
    a = raw(n)
    if a is None: return {}
    rows = -(-len(names) // cols); a = key(reduce(a, cols * w, rows * h)); out = {}
    lab, k = nd.label(nd.binary_dilation(a[..., 3] > 0, np.ones((3, 3))), np.ones((3, 3))); lab = lab * (a[..., 3] > 0)   # a piece goes to the cell its middle is in
    for i, c in enumerate(nd.center_of_mass(a[..., 3] > 0, lab, range(1, k + 1))):
        j = (int(c[0] // h) if not lines else sum(c[0] > l for l in lines)) * cols + int(c[1] // w)
        if j < len(names): out.setdefault(names[j], np.zeros(a.shape[:2], bool)); out[names[j]] |= lab == i + 1
    res = {}
    for name in names:
        if name not in out: problems.append(f'{n}: no {name}'); continue
        ys, xs = np.where(out[name]); box = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        res[name] = np.where(out[name][..., None], a, 0)[box]
    return res
PROPS = [('trees', 'tree tree2 tree3 deadtree deadtree2 pine pine2 stump'.split(), 4, 96, 128),
         ('stones', 'rock rock2 rock3 grave grave2 grave3 cross cross2 statue pillar pillar2 bones'.split(), 4, 64, 72),
         ('built', 'ruin ruin2 ruin3 well house cart'.split(), 3, 128, 112),
         ('small', 'brazier lamp candle mushroom barrel fence fence2 banner reed reed2 bush bush2'.split(), 4, 64, 72, [88, 155])]
SOLID = dict(tree=9, tree2=9, tree3=7, deadtree=9, deadtree2=9, pine=9, pine2=8, stump=8, rock=12, rock2=11, rock3=9, grave=9, grave2=9, grave3=9,
             cross=9, cross2=9, statue=12, pillar=10, pillar2=10, ruin=24, ruin2=14, ruin3=18, well=13, house=30, cart=15, brazier=7, lamp=6, barrel=7, fence=12, fence2=12, banner=5)
LIGHT = dict(brazier=80, lamp=70, candle=34, mushroom=26)
THINGS = 'chest chest.open exit exit.open smith captive captive.free shrine'.split()
TSOLID = {'chest': 9, 'chest.open': 9, 'exit': 0, 'exit.open': 0, 'smith': 26, 'captive': 8, 'captive.free': 0, 'shrine': 12}
TLIGHT = {'chest.open': 30, 'exit.open': 80, 'smith': 80, 'shrine': 60}
PICK = 'gold ore heart weapon relic0 relic1 relic2 relic3'.split()
ICONS = 'wilds cave smith rescue shrine lair hourglass candle candle.lit'.split()

def shift(sprite, sel, k):
    s = sprite[..., :3]; s[sel] = np.clip(luma(s)[sel][:, None] * np.array(k), 0, 255)
def ember_off(s):   # cattail heads and coins must not look like danger
    a = s[..., :3]; return (a[..., 0] > a[..., 2] + 45) & (a[..., 0] > a[..., 1] * 1.25)
def foot(s):
    al = s[..., 3] > 0; xs = np.where(al[-6:].any(0))[0]; return [int(round((xs.min() + xs.max()) / 2)), len(s) - 3]
def pack(sprites, width=512):
    x = y = rowh = 0; at = {}
    for n in sorted(sprites, key=lambda n: -len(sprites[n])):
        h, w = sprites[n].shape[:2]
        if x + w > width: x, y, rowh = 0, y + rowh + 1, 0
        at[n] = (x, y); x += w + 1; rowh = max(rowh, h)
    sheet = np.zeros((y + rowh, width, 4))
    for n, (x, y) in at.items(): h, w = sprites[n].shape[:2]; sheet[y:y + h, x:x + w] = sprites[n]
    return sheet, at
def grid(sprites, names, cell, cols, bottom=0):
    rows = -(-len(names) // cols); s = np.zeros((rows * cell, cols * cell, 4))
    for i, n in enumerate(names):
        p = sprites[n]; h, w = p.shape[:2]
        if h > cell or w > cell: problems.append(f'{n} {w}x{h} is bigger than {cell}'); p = p[-cell:, :cell]; h, w = p.shape[:2]
        y = (i // cols + 1) * cell - h - (bottom or (cell - h) // 2); x = i % cols * cell + (cell - w) // 2
        s[max(y, i // cols * cell):y + h, x:x + w] = p[-min(h, y + h - i // cols * cell):]
    return s

# ---------- palette ----------
def make_palette(images, k=104):
    """Shared by everything: the look's six colours and the steps the pictures use, every sheet weighing the same."""
    rs = np.random.RandomState(7); pool = []
    for im in images:
        p = im[im[..., 3] > 0][:, :3] if im.shape[2] == 4 else im.reshape(-1, 3); pool.append(p[rs.randint(0, len(p), 2500)])
    pool = np.vstack(pool); start = [pool[0]]
    d = ((pool - start[0]) ** 2).sum(1)
    for _ in range(k - 1): start.append(pool[rs.choice(len(pool), p=d / d.sum())]); d = np.minimum(d, ((pool - start[-1]) ** 2).sum(1))
    c, _ = kmeans2(pool, np.array(start), 25, minit='matrix', seed=7)
    return np.unique(np.vstack([np.array([rgb(h) for h in LOOK + GLOW]), np.round(c)]), axis=0)
def snap(im, pal):
    p = im[..., :3].reshape(-1, 3); q = np.vstack([pal[((c[:, None] - pal) ** 2 * [2, 4, 3]).sum(2).argmin(1)] for c in np.array_split(p, len(p) // 4000 + 1)]).reshape(im[..., :3].shape)
    return np.dstack([q * (im[..., 3:] > 0), im[..., 3]]) if im.shape[2] == 4 else q
save = lambda a, f: Image.fromarray(np.round(a).astype('uint8')).save(f, optimize=True)

def main():
    for d in (OUT, MOCK, GAME + '/public'): os.makedirs(d, exist_ok=True)
    T = {b: textures(b) for b in BIOMES}
    P = {}
    for spec in PROPS: P.update(cells(*spec))
    for n in ('reed', 'reed2'): shift(P[n], ember_off(P[n]), (1.15, .95, .8))
    for n in ('banner', 'house', 'well'):
        a = P[n][..., :3]; red = np.clip((a[..., :1] - a[..., 1:2] - 40) / 60, 0, 1); a[...] = a * (1 - .4 * red) + luma(a)[..., None] * .85 * .4 * red
    C = cells('things', THINGS, 4, 96, 96); K = cells('pickups', PICK, 4, 24, 24); I = cells('icons', ICONS, 3, 24, 24)
    shift(K['gold'], K['gold'][..., 3] > 0, (1.22, 1.02, .55))   # yellow, not ember
    base = K['relic0']; gem = (base[..., 2] > base[..., 0] + 15) & (base[..., 1] > base[..., 0] + 10); gy, gx = np.argwhere(gem).mean(0).round().astype(int)
    for i, r in enumerate((0, 1, 3, 2)):        # one amulet, a growing star: the drawn frames differ too little
        s = base.copy()
        s[gem, :3] = np.clip(base[gem, :3] * (1 + .22 * r) + [0, 10 * r, 8 * r], 0, 255)
        for d in range(-r, r + 1):
            for y, x in ((gy + d, gx), (gy, gx + d)):
                if r and 0 <= y < s.shape[0] and 0 <= x < s.shape[1]: s[y, x] = [*(rgb('e8fff4') if abs(d) < max(r - 1, 1) else rgb('6ff2d6')), 255]
        K[f'relic{i}'] = s
    title = reduce(raw('title'), 480, 270); title[:115][luma(title[:115]) < 22] = rgb('100a1e')
    logo = key(reduce(raw('logo'), 300, 100)); ys, xs = np.where(logo[..., 3] > 0); logo = logo[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

    tiles = np.vstack([np.hstack(tile_row(T[b])) for b in BIOMES])
    props, pat = pack(P); things, tat = pack(C, 256)
    pal = make_palette([T[b][k] for b in BIOMES for k in T[b]] + [props, props, props, things, things, title, title, logo] + list(K.values())[:5] + list(I.values()))
    S = {}
    def put(name, im, **e):
        im = snap(im, pal); file = name.replace('.', '-') + '.png'; save(im, OUT + file); S[name] = dict(file=file, **e); return im
    index = lambda sp, at, solid, light: {n: dict(x=at[n][0], y=at[n][1], w=sp[n].shape[1], h=sp[n].shape[0], foot=foot(sp[n]), solid=solid.get(n, 0), light=light.get(n, 0)) for n in sp}
    put('tiles', tiles, cell=[16, 16], rows=BIOMES, cols=dict(ground=[0, 5], path=[6, 7], walltop=[8, 11], wallfront=[12, 15]))
    for b in BIOMES:
        for k, v in T[b].items():
            v = put(f'{k}.{b}', v, cell=[v.shape[1], v.shape[0]])
            for ax in ((1,) if k == 'wallfront' else (0, 1)):
                if seam(v, ax) > 1.2: problems.append(f'seam {k}.{b} axis {ax}: {seam(v, ax):.2f}')
    edges = path_edges(); save(edges, OUT + 'edges.png'); S['edges'] = dict(file='edges.png', cell=[16, 16], bits=['up', 'right', 'down', 'left'])
    pi, ti = index(P, pat, SOLID, LIGHT), index(C, tat, TSOLID, TLIGHT)
    put('props', props, index=pi); put('things', things, index=ti)
    names = PICK; put('pickups', grid(K, names, 24, 8, 3), cell=[24, 24], foot=[12, 20], index={n: [i, 0] for i, n in enumerate(names[:4] + ['relic'])},
        anims={**{n: dict(row=0, **{'from': i}, n=1, fps=1) for i, n in enumerate(names[:4])}, 'relic': dict(row=0, **{'from': 4}, n=4, fps=6)})
    put('icons', grid(I, ICONS, 24, 9), cell=[24, 24], index={n: [i, 0] for i, n in enumerate(ICONS)})
    put('title', title, cell=[480, 270], flames=FLAMES, hourglass=HOURGLASS)
    put('logo', logo, cell=[logo.shape[1], logo.shape[0]])
    json.dump(S, open(OUT + 'sheets.json', 'w'), indent=1)

    ic = raw('icon'); n = 110; small = reduce(ic, n, n)[1:103, 4:106]      # drawn at 110 art pixels; 102 x 5 + a rim = 512
    small = small.repeat(5, 0).repeat(5, 1); save(np.pad(small, ((1, 1), (1, 1), (0, 0)), 'edge'), GAME + '/public/icon.png')
    check(S); mocks(S)
    print(len(S), 'sheets,', len(pal), 'colours'); print('\n'.join(problems) or 'no problems'); return 1 if problems else 0

# Read off the picture: where each flame stands (tip of the wick) and the hourglass (centre, size).
FLAMES = [[171, 194], [181, 193], [191, 191], [201, 190], [210, 189], [219, 188], [228, 187]]
HOURGLASS = dict(x=198, y=162, w=14, h=22)

def check(S):
    for n, e in S.items():
        a = np.asarray(Image.open(OUT + e['file']).convert('RGBA')).astype(int); al = a[..., 3]
        if not np.isin(al, (0, 255)).all(): problems.append(f'{n}: half transparent pixels')
        if ((np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 60) & (al > 0)).any(): problems.append(f'{n}: magenta left')
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        if n == 'tiles' or '.' in n:
            if (((r > 170) & (b < 110)) | ((g > r + 50) & (b > r + 40))).any(): problems.append(f'{n}: ember or teal on the ground')
    need = 'tree tree2 deadtree pine rock rock2 grave grave2 cross brazier fence barrel cart ruin ruin2 pillar reed stump bones candle banner statue mushroom bush lamp well house'.split()
    problems.extend(f'props: {n} missing' for n in need if n not in S['props']['index'])
    problems.extend(f'things: {n} missing' for n in THINGS if n not in S['things']['index'])

# ---------- mock scenes ----------
CAST = {'village': 'house well cart fence fence fence2 barrel barrel lamp tree tree2 bush bush2 brazier rock3 banner', 'graveyard': 'grave grave2 grave3 grave cross cross2 deadtree deadtree2 statue fence2 candle bush2 ruin3 bones lamp grave2',
        'marsh': 'reed reed2 reed reed deadtree deadtree2 stump rock2 mushroom bones reed2 bush cross2 rock3 reed mushroom', 'wood': 'tree tree2 tree3 pine pine2 pine stump mushroom mushroom bush bush2 rock tree3 rock3 pine2 deadtree',
        'crypt': 'pillar pillar pillar2 candle candle bones bones statue brazier banner barrel ruin3 cross grave3 candle pillar', 'moor': 'rock rock2 rock3 deadtree pine2 bush2 ruin ruin2 bones stump rock bush cross grave2 rock2 lamp',
        'court': 'pillar pillar pillar pillar2 statue statue banner banner brazier brazier candle candle bones ruin2 candle bones'}
def mocks(S):
    im = lambda n: Image.open(OUT + S[n]['file']).convert('RGBA'); props, things, tiles, edges = im('props'), im('things'), im('tiles'), im('edges')
    hero = Image.open(GAME + '/art/trial-warrior.png').convert('RGBA').crop((0, 0, 80, 80)); hero = Image.fromarray(key(np.asarray(hero.convert('RGB')).astype(float)).astype('uint8'))
    for b in BIOMES:
        rs = np.random.RandomState(3); s = Image.new('RGBA', (480, 270)); tex = {k: im(f'{k}.{b}') for k in ('ground', 'path', 'walltop', 'wallfront')}
        solid = lambda x, y: y < 2 or x < 1 or (x > 25 and y < 6) or (x < 5 and y > 14)
        path = lambda x, y: abs(y - 10 - 1.6 * np.sin(x / 4)) < 1.6
        for y in range(17):
            for x in range(30):
                k = 'path' if path(x, y) and not solid(x, y) else 'ground'; at = (x * 16 % 128, y * 16 % 128)
                if solid(x, y): k = 'walltop'
                elif solid(x, y - 1): k, at = 'wallfront', (at[0], 0)
                elif solid(x, y - 2): k, at = 'wallfront', (at[0], 16)
                part = lambda k: tex[k].crop((*at, at[0] + 16, at[1] + 16)); mask = None
                if k == 'path':
                    s.paste(part('ground'), (x * 16, y * 16)); n = sum(1 << i for i, (u, v) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))) if path(x + u, y + v))
                    mask = edges.crop((n * 16, 0, n * 16 + 16, 16))
                s.paste(part(k), (x * 16, y * 16), mask)
        things_ = []
        def put(sheet, e, x, y): things_.append((y, sheet.crop((e['x'], e['y'], e['x'] + e['w'], e['y'] + e['h'])), x - e['foot'][0], y - e['foot'][1], x, max(e['solid'], 6) if e is not S['things']['index']['exit.open'] else 1))
        used = [(240, 172, 60), (330, 168, 30), (440, 190, 60)]
        for n in CAST[b].split():
            e = S['props']['index'][n]
            for _ in range(300):
                x, y = rs.randint(e['w'] // 2 + 12, 470 - e['w'] // 2), rs.randint(70, 262)
                if path(x // 16, y // 16) or (abs(x - 240) < e['w'] / 2 + 14 and 172 < y < 180 + e['h']) or any(solid((x + d) // 16, (y - u) // 16) for d in (-14, 14) for u in (0, 34)): continue
                if all(abs(x - u) > (e['w'] + w) * .42 or abs(y - v) > 34 for u, v, w in used): used.append((x, y, e['w'])); put(props, e, x, y); break
        put(things, S['things']['index']['exit.open'], 440, 190); put(things, S['things']['index']['chest'], 330, 168)
        things_.append((172, hero, 200, 112, 240, 9))
        a = np.asarray(s).astype(float)      # with the ground shadow the view should draw
        yy, xx = np.mgrid[:270, :480]
        for t in things_: a[((xx - t[4]) / (t[5] * 1.35)) ** 2 + ((yy - t[0]) / (t[5] * .5)) ** 2 < 1, :3] *= .62
        s = Image.fromarray(a.astype('uint8'))
        for t in sorted(things_, key=lambda t: t[0]): s.alpha_composite(t[1], (max(t[2], 0), max(t[3], 0)))
        s.convert('RGB').save(f'{MOCK}{b}.png')
        # the 16-pixel tiles alone, for whoever uses only those
        row = BIOMES.index(b); m = Image.new('RGB', (480, 270))
        for y in range(17):
            for x in range(30):
                c = 8 + rs.randint(4) if y < 3 else 12 + x % 2 + 2 * (y - 3) if y < 5 else 6 + rs.randint(2) if 9 <= y < 12 else (0 if rs.rand() < .75 else 1 + rs.randint(5))
                m.paste(tiles.crop((c * 16, row * 16, c * 16 + 16, row * 16 + 16)).convert('RGB'), (x * 16, y * 16))
        m.save(f'{MOCK}tiles-{b}.png')
if __name__ == '__main__': sys.exit(main())

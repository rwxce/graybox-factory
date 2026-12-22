"""Builds src/assets/heroes/ from raw/. Run: python3 art/heroes/build.py [folder for the check pictures]
Missing pictures get stand-ins; put raw/<name>-<take>.png there (see draw.sh) and run again."""
import json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from prompts import ICONS

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1]
RAW, OUT = HERE / 'raw', GAME / 'src/assets/heroes'
PAL = {k: tuple(int(v[i:i + 2], 16) for i in (0, 2, 4)) for k, v in dict(
    night='14101f', dusk='2f2a4a', violet='5b5478', lilac='8a82a8', shade='8a7468', bone='c9b48a', light='ffedc7',
    wine='6b3a3f', moss='4f6b58', teal='6ff2d6', deep='1f8f84', white='d6fff4').items()}
COL = np.array(list(PAL.values()), int)
WEAPONS = 'sword greatsword axes hammer firestaff frostwand stormorb tome longbow crossbow daggers traplauncher scythe lantern bell blooddagger'.split()
GRIP = dict(sword=[8, 24], greatsword=[8, 24], axes=[10, 24], hammer=[8, 24], firestaff=[14, 24], frostwand=[8, 24], stormorb=[10, 31], tome=[14, 28],
            longbow=[26, 24], crossbow=[13, 28], daggers=[8, 24], traplauncher=[13, 29], scythe=[12, 28], lantern=[8, 14], bell=[7, 24], blooddagger=[10, 24])
HEROES = ['warrior', 'mage', 'archer', 'necromancer']
FOOT = (40, 64)
# The newest take wins, except for these cells: (picture, column) -> take
CELL_TAKE = {('w-greatsword', 3): 1}

def newest(name):
    takes = [int(m[1]) for f in RAW.glob(f'{name}-*.png') if (m := re.fullmatch(re.escape(name) + r'-(\d+)', f.stem))]
    return max(takes, default=None)

def snap(rgb):
    """Every pixel to the nearest palette colour, weighted for the eye."""
    d = (rgb[..., None, :].astype(int) - COL) ** 2 @ np.array([3, 4, 2])
    return COL[d.argmin(-1)].astype(np.uint8)

def clean(im, w, h):
    """RGB picture on magenta -> exact w x h RGBA, each pixel fully there or fully not."""
    a = np.array(im.convert('RGB')).astype(int)
    key = np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 50  # magenta and its pinkish fringe
    rgb = snap(a)
    H, W = key.shape
    out = np.zeros((h, w, 4), np.uint8)
    if (W, H) == (w, h):
        out[..., :3], out[..., 3] = rgb, ~key * 255
    else:  # upscaled: the most common colour in the middle of each big pixel
        for y in range(h):
            for x in range(w):
                y0, y1, x0, x1 = (int((v + o) * s) for v, o, s in ((y, .2, H / h), (y, .8, H / h), (x, .2, W / w), (x, .8, W / w)))
                box = np.s_[y0:max(y1, y0 + 1), x0:max(x1, x0 + 1)]
                if key[box].mean() < .5:
                    c, n = np.unique(rgb[box][~key[box]].reshape(-1, 3), axis=0, return_counts=True)
                    out[y, x] = (*c[n.argmax()], 255)
    out[out[..., 3] == 0] = 0
    return out

def picture(name, w, h, take=None):
    take = take or newest(name)
    return clean(Image.open(RAW / f'{name}-{take}.png'), w, h) if take else None

def save(name, a): Image.fromarray(a).save(OUT / f'{name}.png', optimize=True)

def place(cell, w, h, dx, dy):
    out = np.zeros((h, w, 4), np.uint8)
    ys, xs = np.nonzero(cell[..., 3])
    assert (ys + dy).min() >= 0 and (ys + dy).max() < h and (xs + dx).min() >= 0 and (xs + dx).max() < w, 'drawing leaves its cell'
    out[ys + dy, xs + dx] = cell[ys, xs]
    return out

def head_x(c):
    ys = np.nonzero(c[..., 3].any(1))[0]
    xs = np.nonzero(c[ys[0] + 2:ys[0] + 16, :, 3])[1]
    return float(xs.min() + xs.max()) / 2

def hero(name):
    src = picture(name, 480, 320)
    out = np.zeros_like(src)
    heights = []
    for r in range(4):
        cells = [src[r * 80:r * 80 + 80, c * 80:c * 80 + 80] for c in range(6)]
        for c, cell in enumerate(cells):
            ys = np.nonzero(cell[..., 3].any(1))[0]
            heights.append(int(ys[-1] - ys[0] + 1))
            dx = 0
            if r in (2, 3):  # front and back: the head stays over the foot pixel
                dx = round(FOOT[0] - .5 - head_x(cell))
            out[r * 80:r * 80 + 80, c * 80:c * 80 + 80] = place(cell, 80, 80, dx, FOOT[1] - 1 - ys[-1])
    print(f'{name:12} height {min(heights)}-{max(heights)}', 'head x by row', [[head_x(out[r*80:r*80+80, c*80:c*80+80]) for c in range(6)] for r in range(4)])
    save(name, out)

def strip(name):
    out = picture(name, 240, 48)
    for (n, c), take in CELL_TAKE.items():
        if n == name: out[:, c * 48:c * 48 + 48] = picture(name, 240, 48, take)[:, c * 48:c * 48 + 48]
    return out

# --- stand-ins -------------------------------------------------------------
def canvas(n):
    im = Image.new('RGBA', (n, n)); return im, ImageDraw.Draw(im)

def outline(a):
    s = a[..., 3] > 0
    p = np.pad(s, 1)
    near = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    a = a.copy(); a[near & ~s] = (*PAL['night'], 255)
    return a

def biggest(mask):
    """The largest connected piece of a mask."""
    left, best = mask.copy(), set()
    while left.any():
        todo = [tuple(np.argwhere(left)[0])]; left[todo[0]] = False; piece = set(todo)
        while todo:
            y, x = todo.pop()
            for q in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= q[0] < mask.shape[0] and 0 <= q[1] < mask.shape[1] and left[q]: left[q] = False; piece.add(q); todo.append(q)
        if len(piece) > len(best): best = piece
    out = np.zeros_like(mask); out[tuple(np.array(list(best)).T)] = True
    return out

def chain_icon():
    im, d = canvas(24)
    for i, (x, y) in enumerate(((2, 13), (7, 8), (12, 3))):
        d.ellipse((x, y, x + 9, y + 7), outline=PAL['bone' if i != 1 else 'light'], width=2)
    d.line((19, 14, 19, 20), PAL['teal']); d.line((16, 17, 22, 17), PAL['teal']); d.point((19, 17), PAL['white'])
    return outline(np.array(im))

def bust(name):
    """Class portrait from the front run frame, head and chest, each pixel doubled."""
    a = np.array(Image.open(OUT / f'{name}.png'))[160:240, :80]
    top = np.nonzero(a[..., 3].any(1))[0][0]
    return np.kron(a[top - 2:top + 30, 24:56], np.ones((2, 2, 1), np.uint8))

def death():
    """Death from the title picture, whose pixels are about 4 wide."""
    a = np.array(Image.open(GAME / 'design/look/refs/title.png').convert('RGB').crop((360, 306, 616, 562))).astype(int)
    small = np.median(a.reshape(64, 4, 64, 4, 3).transpose(0, 2, 1, 3, 4)[:, :, 1:3, 1:3].reshape(64, 64, 4, 3), axis=2)
    lit = small.sum(-1) > 150
    lit[32:42, :7] = False; lit[24:, :3] = False  # the chair
    shape = biggest(lit)
    for y in range(64):  # what lies between two lit pixels is robe or the face
        xs = np.nonzero(shape[y])[0]
        if len(xs): shape[y, xs[0]:xs[-1] + 1] = True
    shape[:3] = False
    small[small.sum(-1) > 480] = PAL['light']
    out = np.zeros((64, 64, 4), np.uint8)
    out[shape] = np.dstack([snap(small), np.full((64, 64), 255, np.uint8)])[shape]
    return outline(out)

def smith():
    im, d = canvas(64); P = PAL
    d.polygon([(6, 63), (9, 48), (20, 41), (44, 41), (55, 48), (58, 63)], P['violet'])
    d.polygon([(9, 48), (20, 41), (24, 41), (15, 63), (6, 63)], P['lilac'])
    d.polygon([(20, 63), (22, 46), (44, 46), (46, 63)], P['wine'])
    d.ellipse((17, 7, 47, 41), P['shade']); d.ellipse((18, 7, 43, 34), P['bone']); d.ellipse((22, 8, 36, 18), P['light'])
    d.rectangle((15, 21, 18, 28), P['shade'])
    d.polygon([(17, 27), (47, 27), (48, 40), (41, 53), (33, 58), (24, 52), (17, 42)], P['lilac'])
    d.polygon([(20, 31), (32, 31), (30, 54), (24, 50), (19, 40)], P['light'])
    d.line((33, 34, 32, 54), P['violet']); d.line((40, 33, 37, 51), P['violet'])
    d.polygon([(33, 21), (39, 21), (42, 30), (33, 31)], P['bone']); d.line((34, 30, 41, 30), P['shade'])
    d.rectangle((28, 36, 40, 37), P['night'])
    d.line((17, 14, 46, 22), P['night'], 2); d.ellipse((39, 18, 46, 25), P['night'])
    d.rectangle((26, 18, 33, 19), P['violet']); d.rectangle((28, 22, 32, 24), P['light']); d.rectangle((30, 22, 32, 24), P['night'])
    d.rectangle((22, 26, 26, 27), P['shade'])
    return outline(np.array(im))

def captive():
    im, d = canvas(64); P = PAL
    d.polygon([(15, 28), (17, 12), (28, 5), (42, 7), (50, 18), (49, 36), (52, 50), (12, 50)], P['dusk'])
    d.polygon([(17, 14), (28, 6), (36, 7), (25, 16), (20, 34), (16, 44)], P['violet'])
    d.polygon([(10, 63), (14, 51), (26, 46), (42, 46), (51, 51), (54, 63)], P['moss'])
    d.polygon([(28, 38), (38, 38), (40, 50), (33, 54), (26, 49)], P['shade'])
    d.polygon([(24, 18), (44, 18), (45, 32), (38, 42), (31, 41), (24, 33)], P['bone'])
    d.polygon([(26, 21), (36, 20), (35, 38), (31, 39), (26, 32)], P['light'])
    d.polygon([(22, 23), (27, 12), (40, 10), (47, 20), (41, 17), (36, 21), (33, 16), (28, 22)], P['dusk'])
    for x in (30, 39): d.rectangle((x, 25, x + 3, 28), P['white']); d.rectangle((x + 1, 25, x + 3, 28), P['night']); d.line((x, 23, x + 3, 22), P['dusk'])
    d.line((37, 28, 38, 32), P['shade']); d.line((34, 36, 38, 36), P['wine'])
    for y in (54, 59):
        d.line((11, y, 53, y), P['shade'], 3)
        for x in range(12, 53, 4): d.line((x, y + 1, x + 2, y - 1), P['light'])
    return outline(np.array(im))

# --- sheets ----------------------------------------------------------------
def icons():
    cells, missing = {}, []
    for sheet, (cols, rows, items) in ICONS.items():
        a = picture('i-' + sheet, cols * 24, rows * 24)
        for i, (n, _) in enumerate(items): cells[n] = a[i // cols * 24:i // cols * 24 + 24, i % cols * 24:i % cols * 24 + 24]
    cells['chain'] = picture('i-chain', 24, 24)
    if cells['chain'] is None: cells['chain'] = chain_icon(); missing.append('i-chain')
    out, index = np.zeros((24 * -(-len(cells) // 10), 240, 4), np.uint8), {}
    for i, (n, c) in enumerate(cells.items()):
        x, y = i % 10, i // 10
        out[y * 24:y * 24 + 24, x * 24:x * 24 + 24] = c; index[n] = [x, y]
    save('icons', out)
    return index, missing

def portraits():
    cells, missing = [], []
    for name, who, stand in (('p-classes', HEROES, [lambda n=n: bust(n) for n in HEROES]), ('p-death', ['death'], [death]), ('p-living', ['smith', 'captive'], [smith, captive])):
        a = picture(name, 64 * len(who), 64)
        if a is None: missing.append(name); cells += [f() for f in stand]
        else: cells += [a[:, i * 64:i * 64 + 64] for i in range(len(who))]
    save('portraits', np.hstack(cells))
    return {n: [i, 0] for i, n in enumerate(HEROES + ['death', 'smith', 'captive'])}, missing

def check(sheets):
    for n, s in sheets.items():
        a = np.array(Image.open(OUT / s['file'])); w, h = s['cell']
        assert a.shape[1] % w == 0 and a.shape[0] % h == 0, n
        assert set(np.unique(a[..., 3])) <= {0, 255}, f'{n}: half transparent'
        assert {tuple(int(v) for v in c) for c in np.unique(a[a[..., 3] > 0][:, :3], axis=0)} <= set(PAL.values()), f'{n}: colour outside the palette'
        used = [(r, c) for r in range(a.shape[0] // h) for c in range(a.shape[1] // w) if a[r * h:r * h + h, c * w:c * w + w, 3].any()]
        for an in s.get('anims', {}).values(): assert all((an['row'], an['from'] + i) in used for i in range(an['n'])), n
        for i, (c, r) in s.get('index', {}).items(): assert (r, c) in used, i
    ids = re.findall(r'^\|[^|]*\|([^|]*)\|$', (GAME / 'CONTRACT.md').read_text().split('## How things')[0], re.M)
    want = {w for l in ids[2:15] + [ids[-1]] for w in l.split()}
    have = set(sheets['icons']['index'])
    assert want <= have, f'icons missing: {want - have}'
    assert list(sheets['weapons']['grip']) == WEAPONS
    print('checked:', len(have), 'icons,', len(want), 'ids in the contract')

def contact(folder):
    folder.mkdir(parents=True, exist_ok=True)
    moss = (38, 52, 44, 255)
    def big(im, k):
        b = Image.new('RGBA', im.size, moss); b.alpha_composite(im); return b.resize((im.width * k, im.height * k), 0).convert('RGB')
    im = {n: Image.open(OUT / f'{n}.png') for n in HEROES + ['weapons', 'shields', 'icons', 'portraits']}
    left = [big(im[n], 4) for n in HEROES]; right = [big(im[n], 4) for n in ('weapons', 'shields', 'icons', 'portraits')]
    sheet = Image.new('RGB', (left[0].width + max(r.width for r in right), max(sum(i.height for i in c) for c in (left, right))), moss[:3])
    for x, col in ((0, left), (left[0].width, right)):
        y = 0
        for i in col: sheet.paste(i, (x, y)); y += i.height
    sheet.save(folder / 'contact.png')
    frames = []
    for f in range(12):
        g = Image.new('RGBA', (320, 320), moss)
        for c, n in enumerate(HEROES):
            for r in range(4):
                k = f % 6 if r else f // 3
                g.alpha_composite(im[n].crop((k * 80, r * 80, k * 80 + 80, r * 80 + 80)), (c * 80, r * 80))
        frames.append(g.convert('RGB').resize((960, 960), 0))
    frames[0].save(folder / 'runs.gif', save_all=True, append_images=frames[1:], duration=90, loop=0)
    # game size: each hero holding its weapons, as the view will put them together
    g = Image.new('RGBA', (16 * 60, 5 * 64), moss)
    for i, n in enumerate(WEAPONS):
        for f in range(5):
            x, y = i * 60 + 18, f * 64 + 60
            g.alpha_composite(im[HEROES[i // 4]].crop((0, 0, 80, 80)).crop((16, 8, 80, 80)), (x - 24 if x >= 24 else 0, y - 56 if y >= 56 else 0))
            gx, gy = GRIP[n]
            g.alpha_composite(im['weapons'].crop((f * 48, i * 48, f * 48 + 48, i * 48 + 48)), (max(0, x + 8 - gx), max(0, y - 18 - gy)))
    big(g, 2).save(folder / 'held.png')

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    a = {'idle': dict(row=0, **{'from': 0}, n=4, fps=5), 'hurt': dict(row=0, **{'from': 4}, n=2, fps=10), 'run': dict(row=1, **{'from': 0}, n=6, fps=12),
         'down': dict(row=2, **{'from': 0}, n=6, fps=12), 'up': dict(row=3, **{'from': 0}, n=6, fps=12)}
    sheets = {}
    for n in HEROES: hero(n); sheets[n] = dict(file=f'{n}.png', cell=[80, 80], foot=list(FOOT), anims=a)
    save('weapons', np.vstack([strip('w-' + n) for n in WEAPONS]))
    sheets['weapons'] = dict(file='weapons.png', cell=[48, 48], grip=GRIP, rows=WEAPONS)
    save('shields', strip('w-shield'))
    sheets['shields'] = dict(file='shields.png', cell=[48, 48], grip={'shield': [24, 24]})
    index, m1 = icons(); sheets['icons'] = dict(file='icons.png', cell=[24, 24], index=index)
    index, m2 = portraits(); sheets['portraits'] = dict(file='portraits.png', cell=[64, 64], index=index)
    (OUT / 'sheets.json').write_text('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sheets.items()) + '\n}\n')
    check(sheets)
    print('stand-ins for:', ' '.join(m1 + m2) or 'nothing')
    contact(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'check')

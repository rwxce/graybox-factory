# The Drowned, from nothing: mesh, skeleton and clips.
#   Blender --background --python-exit-code 1 --python models/drowned.build.py -- src/assets/models/drowned.glb
#   `npm run models drowned` does it, packs it and makes drowned-lite.glb from it, for phones.
# Blender axes: x = his left, -y = in front of him, z up. He faces +z in the game.
# Coral is grown (a branching walk), melted together in a distance field and thinned; cloth is thin sheets with pleats and torn ends;
# every clip is a few held poses solved with two-bone IK, and the skirt and cape follow on springs.
import bpy, bmesh, sys, math, time
import numpy as np
from mathutils import Matrix

OUT = sys.argv[sys.argv.index("--") + 1]
T0 = time.time()
FPS = 24
V = lambda *a: np.array(a, float)
rad = math.radians
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def srgb(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return c
def noise(p, f, seed=0):
    """Smooth and cheap: sines in random directions, about -1..1."""
    r = np.random.default_rng(seed); p = np.asarray(p, float); out = 0
    for i in range(6): d = unit(r.normal(size=3)) * f * r.uniform(.6, 1.5); out = out + np.sin(p @ d + r.uniform(0, 6.28))
    return out / 3

# ---------------------------------------------------------------- the skeleton at rest
S7 = math.sqrt(.5)
ARM, FORE, GRIP = .30, .28, .085
SH = V(.202, .005, 1.555); HIPJ, KNEE, ANK = V(.095, 0, 1.03), V(.10, -.012, .555), V(.10, .02, .095)
BONES = {}  # name: (parent, head, tail)
def bone(n, parent, h, t): BONES[n] = (parent, np.asarray(h, float), np.asarray(t, float))
bone("Hips", None, (0, 0, 1.06), (0, 0, 1.16)); bone("Spine", "Hips", (0, 0, 1.16), (0, 0, 1.32)); bone("Chest", "Spine", (0, 0, 1.32), (0, 0, 1.56))
bone("Neck", "Chest", (0, .015, 1.58), (0, .005, 1.68)); bone("Head", "Neck", (0, .005, 1.69), (0, .005, 1.95))
MIR = lambda p, s: np.asarray(p) * V(s, 1, 1)
ADIR = V(S7, 0, -S7)
for k, s in (("L", 1), ("R", -1)):
    e = SH + ADIR * ARM; w = e + ADIR * FORE
    bone("Clav" + k, "Chest", MIR((.035, 0, 1.54), s), MIR(SH, s)); bone("UpArm" + k, "Clav" + k, MIR(SH, s), MIR(e, s)); bone("Fore" + k, "UpArm" + k, MIR(e, s), MIR(w, s))
    bone("Hand" + k, "Fore" + k, MIR(w, s), MIR(w + ADIR * .09, s)); bone("Pauld" + k, "Clav" + k, MIR(SH, s), MIR(SH + V(.04, 0, .09), s))
    bone("Thigh" + k, "Hips", MIR(HIPJ, s), MIR(KNEE, s)); bone("Shin" + k, "Thigh" + k, MIR(KNEE, s), MIR(ANK, s)); bone("Foot" + k, "Shin" + k, MIR(ANK, s), MIR(ANK + V(0, -.15, -.06), s))
WR = {k: BONES["Hand" + k][1] for k in "LR"}
def hand_basis(s): a = V(s * S7, 0, -S7); p = V(-s * S7, 0, -S7); t = V(0, -1, 0); return a, p, t  # along the fingers, out of the palm, thumb side
def hand_pt(s, a, p, t): A, P, T = hand_basis(s); w = WR["L" if s > 0 else "R"]; return w + np.multiply.outer(np.asarray(a, float), A) + np.multiply.outer(np.asarray(p, float), P) + np.multiply.outer(np.asarray(t, float), T)
def haft(s): a, p, t = hand_basis(s); return unit(t * .88 + a * .47)  # the grip lies across the palm
GP = (.080, .034, 0.)
GRIPL, GRIPR = hand_pt(1, *GP), hand_pt(-1, *GP)
bone("FingL", "HandL", hand_pt(1, .088, -.002, 0), hand_pt(1, .125, .012, 0)); bone("FingL2", "FingL", hand_pt(1, .125, .012, 0), hand_pt(1, .150, .035, 0)); bone("ThumbL", "HandL", hand_pt(1, .03, .012, .03), hand_pt(1, .07, .025, .05))
bone("Blade", "HandR", GRIPR, GRIPR + haft(-1) * .3)
bone("Break1a", "PauldL", (.20, -.10, 1.62), (.20, -.10, 1.72)); bone("Break1b", "PauldL", (.29, 0, 1.62), (.29, 0, 1.72))
bone("Break2a", "Chest", (.04, -.13, 1.40), (.04, -.13, 1.50)); bone("Break2b", "Head", (-.05, -.08, 1.90), (-.05, -.08, 2.0))

def skirt_r(z):  # half width, half depth of the skirt at a height
    zs = [.05, .15, .60, .92, 1.05, 1.17, 1.3]; return np.interp(z, zs, [.375, .355, .275, .205, .185, .150, .150]), np.interp(z, zs, [.330, .310, .235, .165, .145, .112, .112])
def skirt_pt(th, z, off=0): rx, ry = skirt_r(z); return np.stack([(rx + off) * np.sin(th), .012 - (ry + off) * np.cos(th), np.broadcast_to(z, np.shape(th)) * 1.0], -1)
NS = 8; SZ = (1.10, .66, .17)
for k in range(NS):
    th = k * 2 * math.pi / NS; p = [skirt_pt(th, z) for z in SZ]
    bone(f"Skirt{k}a", "Hips", p[0], p[1]); bone(f"Skirt{k}b", f"Skirt{k}a", p[1], p[2])
CX = (-.17, 0, .17); CZ = (1.55, 1.22, .88, .54, .19)
def cape_y(z): return np.interp(z, [.1, .5, .9, 1.2, 1.4, 1.55, 1.62], [.40, .345, .270, .215, .185, .130, .085])
for i, x in enumerate(CX):
    for j in range(4):
        f = 1 + .55 * (1.55 - CZ[j]); g = 1 + .55 * (1.55 - CZ[j + 1])
        bone(f"Cape{i}{'abcd'[j]}", "Chest" if j == 0 else f"Cape{i}{'abcd'[j-1]}", (x * f, cape_y(CZ[j]), CZ[j]), (x * g, cape_y(CZ[j + 1]), CZ[j + 1]))
assert len(BONES) <= 60, len(BONES)

# ---------------------------------------------------------------- skin weights, by where a piece sits
def w_torso(p):
    x, z = np.abs(p[:, 0]), p[:, 2]; a, b, c = ss(1.10, 1.22, z), ss(1.26, 1.40, z), ss(1.60, 1.70, z)
    cl = ss(.09, .20, x) * ss(1.40, 1.52, z) * .75; L = p[:, 0] > 0
    top = b * (1 - c) * (1 - cl)
    return {"Hips": 1 - a, "Spine": a * (1 - b), "Chest": top, "Neck": b * c * (1 - cl), "ClavL": b * cl * L, "ClavR": b * cl * ~L}
def w_skirt(p, th=None):
    if th is None: th = np.arctan2(p[:, 0], -(p[:, 1] - .012))
    z = p[:, 2]; f = (th / (2 * math.pi) * NS) % NS; i = np.floor(f).astype(int) % NS; f = ss(0, 1, f - np.floor(f)); h = ss(1.03, 1.15, z); b = ss(.74, .56, z); out = {"Hips": h}
    for k in range(NS):
        c = np.where(i == k, 1 - f, 0) + np.where((i + 1) % NS == k, f, 0); out[f"Skirt{k}a"] = c * (1 - h) * (1 - b); out[f"Skirt{k}b"] = c * (1 - h) * b
    return out
def w_cape(p, x0):
    z = p[:, 2]; u = np.clip((x0 + .17) / .17, 0, 2); i = np.minimum(np.floor(u).astype(int), 1); f = u - i; h = ss(1.44, 1.56, z); out = {"Chest": h}
    lv = [1 - ss(CZ[1] + .06, CZ[1] - .06, z)]; prev = 1 - lv[0]
    for j in (2, 3): n = ss(CZ[j] + .06, CZ[j] - .06, z); lv.append(prev * (1 - n)); prev = prev * n
    lv.append(prev)
    for k in range(3):
        c = np.where(i == k, 1 - f, 0) + np.where(i + 1 == k, f, 0)
        for j in range(4): out[f"Cape{k}{'abcd'[j]}"] = c * (1 - h) * lv[j]
    return out
def w_arm(p, k):  # by distance along the arm
    s = 1 if k == "L" else -1; t = (p - MIR(SH, s)) @ MIR(ADIR, s); a, b, c = ss(-.05, .06, t), ss(ARM - .05, ARM + .05, t), ss(ARM + FORE - .03, ARM + FORE + .02, t)
    return {"Clav" + k: 1 - a, "UpArm" + k: a * (1 - b), "Fore" + k: a * b * (1 - c), "Hand" + k: a * b * c}
def w_leg(p, k):
    z = p[:, 2]; a, b, c = ss(1.10, .98, z), ss(.61, .50, z), ss(.13, .08, z); return {"Hips": 1 - a, "Thigh" + k: a * (1 - b), "Shin" + k: a * b * (1 - c), "Foot" + k: a * b * c}
def rigid(b): return lambda p: {b: np.ones(len(p))}

# ---------------------------------------------------------------- pieces and meshes
class Shape:
    """One object in the making: points, faces, colours, weights; normals only where a piece brings its own."""
    def __init__(s, name): s.name, s.P, s.F, s.C, s.W, s.N, s.M, s.O, s.n = name, [], [], [], [], [], [], [], 0
    def add(s, P, F, color, weight, mat=0, normals=None, out=None):
        P = np.asarray(P, float).reshape(-1, 3); c = color(P) if callable(color) else np.tile(color if not isinstance(color, str) else srgb(color), (len(P), 1))
        w = weight(P) if callable(weight) else weight; w = {b: np.asarray(x, float) for b, x in w.items() if np.max(x) > 1e-4}
        names = list(w); A = np.stack([w[b] for b in names], 1)
        if A.shape[1] > 4: cut = np.sort(A, 1)[:, -4][:, None]; A = np.where(A >= cut, A, 0)
        A = np.where(A < .01, 0, A); A = A / A.sum(1, keepdims=True)
        s.W.append((s.n, names, A)); s.P.append(P); s.C.append(np.clip(c, 0, 1)); s.F += [tuple(int(i) + s.n for i in f) for f in F]; s.M += [mat] * len(F)
        s.O.append(out if out is not None else normals if normals is not None else np.zeros((len(P), 3))); s.N.append(normals if normals is not None else np.zeros((len(P), 3))); s.n += len(P)

def grid_normals(P, wrap):
    du = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if wrap else np.gradient(P, axis=0); dv = np.gradient(P, axis=1); return unit(np.cross(du, dv))
def sheet(P, thick, mask=None, wrap=False, out=None):
    """A cloth or plate from a grid of points: two skins and a rim, with the masked-out squares left open."""
    n, m = P.shape[:2]; cu = n if wrap else n - 1; N = grid_normals(P, wrap)
    if out is not None: N = N * np.sign(np.sum(N * out(P), -1).mean() + 1e-9)
    mask = np.ones((cu, m - 1), bool) if mask is None else mask; A, B = P + N * thick * .5, P - N * thick * .5; F = []; o = n * m; ix = lambda i, j: (i % n) * m + j
    seen = {}
    for i in range(cu):
        for j in range(m - 1):
            if not mask[i, j]: continue
            q = [ix(i, j), ix(i + 1, j), ix(i + 1, j + 1), ix(i, j + 1)]; F.append(q); F.append([x + o for x in reversed(q)])
            for a, b in zip(q, q[1:] + q[:1]):
                if (b, a) in seen: del seen[(b, a)]
                else: seen[(a, b)] = 1
    F += [(b, a, a + o, b + o) for a, b in seen]
    return np.concatenate([A.reshape(-1, 3), B.reshape(-1, 3)]), F
def loft(rings, cap=True):
    R = np.asarray(rings, float); m, n = R.shape[:2]; F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]; P = R.reshape(-1, 3)
    if cap:
        for r, rev in ((0, 1), (m - 1, 0)): c = len(P); P = np.vstack([P, R[r].mean(0)]); F += [((r * n + (j + 1) % n, r * n + j, c) if rev else (r * n + j, r * n + (j + 1) % n, c)) for j in range(n)]
    return P, F
def tube(path, radii, n=8, flat=1., up=V(0, 0, 1), cap=True, wob=None):
    """A limb round a path. radii: one a point, or (wide, deep)."""
    path = np.asarray(path, float); d = unit(np.gradient(path, axis=0)); rings = []; a = np.arange(n) * 2 * math.pi / n
    for i, (p, t) in enumerate(zip(path, d)):
        x = unit(np.cross(up, t)) if abs(up @ t) < .97 else unit(np.cross(V(0, 1, 0), t)); y = np.cross(t, x); r = radii[i]; rx, ry = (r if np.ndim(r) else (r, r * flat)); k = wob(i, a) if wob else 0
        rings.append(p + np.outer(np.cos(a) * (rx + k), x) + np.outer(np.sin(a) * (ry + k), y))
    return loft(rings, cap)

# ---------------------------------------------------------------- coral: a distance field that melts branches together
class Coral:
    def __init__(s, lo, hi, h=.0055, melt=.006): s.lo, s.h, s.k = np.asarray(lo, float), h, 1 / melt; s.dim = np.ceil((np.asarray(hi) - s.lo) / h).astype(int) + 1; s.S = np.zeros(s.dim, np.float32); s.H = np.full(s.dim, 1., np.float32); s.cut = None
    def box(s, lo, hi):
        a = np.maximum(np.floor((lo - s.lo) / s.h).astype(int), 0); b = np.minimum(np.ceil((hi - s.lo) / s.h).astype(int) + 1, s.dim)
        if np.any(b <= a): return None, None
        g = np.stack(np.meshgrid(*[s.lo[i] + np.arange(a[i], b[i]) * s.h for i in range(3)], indexing="ij"), -1); return tuple(slice(x, y) for x, y in zip(a, b)), g
    def put(s, lo, hi, fn):
        sl, g = s.box(np.asarray(lo, float), np.asarray(hi, float))
        if sl: d = fn(g); s.S[sl] += np.exp(np.clip(-d * s.k, -30, 30)); s.H[sl] = np.minimum(s.H[sl], d)
    def limb(s, a, b, ra, rb, n=None, flat=1.):
        a, b = np.asarray(a, float), np.asarray(b, float); pad = max(ra, rb) + 5 / s.k; ab = b - a; L = ab @ ab + 1e-12
        def d(g):
            q = g - a; t = np.clip(q @ ab / L, 0, 1); v = q - t[..., None] * ab
            if n is not None: v = v + (v @ n)[..., None] * n * (flat - 1)
            return np.linalg.norm(v, axis=-1) - (ra + (rb - ra) * t)
        s.put(np.minimum(a, b) - pad, np.maximum(a, b) + pad, d)
    def ball(s, c, r): s.limb(c, np.asarray(c) + V(0, 0, 1e-4), r, r)
    def carve(s, fn):  # fn(points) > 0 is taken away
        _, g = s.box(s.lo, s.lo + s.dim * s.h); c = fn(g).astype(np.float32); s.cut = c if s.cut is None else np.maximum(s.cut, c)
    def mesh(s, tris):
        d = np.maximum(-np.log(s.S + 1e-12) / s.k, s.H - .0030)  # joints are filled in, limbs are never fatter than 3 mm
        ax = [s.lo[i] + np.arange(s.dim[i]) * s.h for i in range(3)]; d = d + .0011 * (np.sin(ax[0] * 330 + 1)[:, None, None] * np.sin(ax[1] * 290)[None, :, None] + np.sin(ax[2] * 310 + 2)[None, None, :] * np.sin(ax[0] * 210 + ax[0])[:, None, None])
        if s.cut is not None: d = np.maximum(d, s.cut)
        d[[0, -1]] = d[:, [0, -1]] = 1; d[:, :, [0, -1]] = 1; d = np.minimum(d, 4 * s.h)
        inside = d < 0; X = [x - 1 for x in d.shape]; tot = np.zeros((*X, 3)); cnt = np.zeros(X)
        for ax in range(3):  # where each edge of the grid is crossed
            o1, o2 = [i for i in range(3) if i != ax]; a = np.take(d, range(d.shape[ax] - 1), ax); b = np.take(d, range(1, d.shape[ax]), ax); cr = (a < 0) != (b < 0); t = np.where(cr, a / np.where(cr, a - b, 1), 0)
            for u in (0, 1):
                for v in (0, 1):
                    sl = [slice(None)] * 3; sl[o1] = slice(u, u + X[o1]); sl[o2] = slice(v, v + X[o2]); c = cr[tuple(sl)]; cnt += c; tot[..., ax] += t[tuple(sl)] * c; tot[..., o1] += u * c; tot[..., o2] += v * c
        live = cnt > 0; idx = -np.ones(X, int); idx[live] = np.arange(live.sum()); cell = np.argwhere(live); P = s.lo + (cell + tot[live] / cnt[live][:, None]) * s.h; F = []
        for ax in range(3):
            o1, o2 = (ax + 1) % 3, (ax + 2) % 3; a = np.take(inside, range(d.shape[ax] - 1), ax); b = np.take(inside, range(1, d.shape[ax]), ax)
            for sign in (0, 1):
                e = np.argwhere((a & ~b) if sign else (~a & b)); e = e[(e[:, o1] > 0) & (e[:, o2] > 0) & (e[:, o1] < d.shape[o1] - 1) & (e[:, o2] < d.shape[o2] - 1)]; q = []
                for u, v in ((1, 1), (0, 1), (0, 0), (1, 0)): c = e.copy(); c[:, o1] -= u; c[:, o2] -= v; q.append(idx[c[:, 0], c[:, 1], c[:, 2]])
                q = np.stack(q, 1); F.append(q if sign else q[:, ::-1])
        F = np.concatenate(F); m = bpy.data.meshes.new("t"); m.from_pydata(P, [], F.tolist()); ob = bpy.data.objects.new("t", m); bpy.context.collection.objects.link(ob)
        r = tris / (2 * len(F))
        if r < 1: mod = ob.modifiers.new("d", "DECIMATE"); mod.ratio = r; mod.use_collapse_triangulate = True
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q = np.empty(len(e.vertices) * 3); e.vertices.foreach_get("co", Q); Q = Q.reshape(-1, 3); G = [tuple(p.vertices) for p in e.polygons]
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(m)
        # normals straight from the field, so the two tones stay clean on few triangles
        def at(q): f = np.clip((q - s.lo) / s.h, 0, np.array(d.shape) - 1.001); i = f.astype(int); f = f - i; return sum(d[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * np.abs(1 - a - f[:, 0]) * np.abs(1 - b - f[:, 1]) * np.abs(1 - c - f[:, 2]) for a in (0, 1) for b in (0, 1) for c in (0, 1))
        e = s.h * 1.2; N = unit(np.stack([at(Q + V(*(np.eye(3)[i] * e))) - at(Q - V(*(np.eye(3)[i] * e))) for i in range(3)], -1)); return Q, G, N

def grow(rng, p, d, length, r, depth, proj=None, normal=None, spread=.62, twig=.6, taper=.8, steps=3, up=0., first=True, keep=.8, wild=.22):
    """Real branching: a walk that bends, forks, and ends in a knob. proj keeps it on a surface. Returns limbs (a, b, ra, rb, n, level)."""
    out = []; p = np.asarray(p, float); d = unit(d); L = length / steps
    def nrm(q): return normal(q) if normal else unit(np.cross(d, V(.3, 1, .2)))
    for i in range(steps):
        n = nrm(p); side = unit(np.cross(n, d)); d = unit(d + side * rng.normal(0, wild) + n * (rng.normal(0, .1) if proj is None else 0) + V(0, 0, up)); q = p + d * L
        if proj is not None: q = proj(q); d = unit(q - p)
        r2 = r * (taper ** (1 / steps)); out.append((p, q, r, r2, n, depth)); p, r = q, r2
        if i < steps - 1 and rng.random() < twig and depth > 0:
            s = rng.choice((-1, 1)); out += grow(rng, p, d + side * s * rng.uniform(.8, 1.3), length * rng.uniform(.35, .55), r * .72, min(depth - 1, 1), proj, normal, spread, twig * .5, taper, 2, up, False, keep, wild)
    if depth > 0:
        n = nrm(p); side = unit(np.cross(n, d))
        for s in (-1, 1): out += grow(rng, p, d + side * s * spread * rng.uniform(.6, 1.3), length * rng.uniform(keep - .15, keep + .05), r * .84, depth - 1, proj, normal, spread, twig, taper, steps, up, False, keep, wild)
    else: out.append((p, p + d * r * .4, r * 1.45, r * 1.5, None, -1))
    return out
def web(rng, limbs, near, chance=.7, r=.8):
    """Branches that touch grow together: that is where the holes come from."""
    ends = [(l[1], l[3], l[4], i) for i, l in enumerate(limbs) if l[5] >= 0]; out = []
    for i in range(len(ends)):
        for j in range(i + 3, len(ends)):
            g = np.linalg.norm(ends[i][0] - ends[j][0])
            if .35 * near < g < near and rng.random() < chance: k = min(ends[i][1], ends[j][1]) * r; out.append((ends[i][0], ends[j][0], k, k, ends[i][2], 9))
    return limbs + out
def lattice(rng, S, width, length, n=5, r=.0085, step=.024, bridge=.42, taper=.55, twig=.5, waist=0., top=True):
    """A plate that is all holes: strands that wander down side by side, joined here and there, and drip at the end.
    S(u, v) gives a point and its normal; u across and v along, in metres."""
    out = []; m = int(length / step); L = [max(3, int(m * (1 - (rng.uniform(0, .38) if i % 2 else rng.uniform(0, .14)) - .25 * abs(i / (n - 1) * 2 - 1) ** 2))) for i in range(n)]; ph = rng.uniform(0, 6.28, n)
    J1, J2, J3 = rng.uniform(-1, 1, (n, m + 2)), rng.uniform(-1, 1, (n, m + 2)), rng.uniform(.78, 1.42, (n, m + 2))
    def at(i, j): v = j * step + J1[i, j] * step * .34; k = 1 - waist * math.sin(math.pi * min(1, v / length)); q, nn_ = S(((i / (n - 1) - .5) * width + width / (n - 1) * (.26 * math.sin(j * .9 + ph[i]) + .24 * J2[i, j])) * k, v + .25 * step * math.sin(ph[i] + j * 2.1)); return q, nn_
    G = [[at(i, j) for j in range(L[i] + 1)] for i in range(n)]; R_ = lambda i, j: r * lerp(1.15, taper, (j / L[i]) ** 2) * J3[i, j]
    for i in range(n):
        for j in range(L[i]): out.append((G[i][j][0], G[i][j + 1][0], R_(i, j), R_(i, j + 1), G[i][j][1], 1))
        a, b = G[i][-2][0], G[i][-1][0]; out.append((b, b + (b - a) * .25, r * taper * 1.25, r * taper * 1.3, None, -1))
        if i < n - 1:
            last = -2
            for j in range(min(L[i], L[i + 1])):
                if (top and j == 0) or (j - last >= 2 and rng.random() < bridge): last = j; q = int(np.clip(j + rng.integers(-1, 2), 0, L[i + 1])); out.append((G[i][j][0], G[i + 1][q][0], R_(i, j) * .95, R_(i + 1, q) * .95, G[i][j][1], 1))
        if i in (0, n - 1):
            sg = -1 if i == 0 else 1
            for j in range(1, L[i] - 1):
                if rng.random() < twig: a, na = G[i][j]; u_ = unit(G[n - 1][min(j, L[n - 1])][0] - G[0][min(j, L[0])][0]) * sg; d = unit(G[i][j + 1][0] - a); b = a + (u_ * .9 + d * rng.uniform(-.6, .5)) * step * rng.uniform(.8, 1.2) + na * .004; out += [(a, b, r * .8, r * .62, na, 0), (b, b + (u_ * .5 + d * rng.choice((-.9, .9))) * step * .55, r * .62, r * .55, na, 0), (b, b + unit(b - a) * .002, r * .72, r * .75, None, -1)]
    return out
CORAL, CORAL_LOW, CORAL_TIP = srgb("#d6cab1"), srgb("#a8987f"), srgb("#e8dfc9")
def coral_color(limbs, seed=0, base=CORAL, low=CORAL_LOW, tip=CORAL_TIP):
    tips = np.array([l[1] for l in limbs if l[5] == -1] or [V(9, 9, 9)]); feet = np.array([l[1] for l in limbs if l[5] == 7] or [V(9, 9, 9)])
    def c(P):
        d = np.min(np.linalg.norm(P[:, None] - tips[None], axis=-1), 1); k = base * (1 + .06 * noise(P, 60, seed)[:, None]); k = lerp(k, tip, ss(.05, .0, d)[:, None]); k = lerp(k, PLATE * .92, ss(.016, .002, np.min(np.linalg.norm(P[:, None] - feet[None], axis=-1), 1))[:, None] * .85)
        pits = ss(.30, .55, noise(P, 230, seed + 1)) * .80 + ss(.4, 1, noise(P, 60, seed + 2)) * .35; return lerp(k, low, np.clip(pits, 0, .8)[:, None])
    return c
PLATE, PLATE_LOW, PLATE_EDGE = srgb("#6f6558"), srgb("#3f3935"), srgb("#a89a82")
def plate_color(seed, limbs=(), edge=None, tone=1.):
    """Old bone gone grey: worn light on the lip, dark and wet round every root."""
    at = np.array([l[0] for l in limbs if l[5] == 7] or [V(9, 9, 9)])
    def c(P):
        k = PLATE * (1 + .07 * noise(P * V(1, 1, 2.5), 30, seed))[:, None]; k = lerp(k, PLATE_LOW, (ss(.35, .75, noise(P, 70, seed + 1)) * .55)[:, None])
        if edge is not None: k = lerp(k, PLATE_EDGE, edge[:, None] * .8); k = lerp(k, PLATE_LOW, np.clip(-edge, 0, 1)[:, None] * .75)
        return tone * lerp(k, PLATE_LOW * .9, ss(.034, .014, np.min(np.linalg.norm(P[:, None] - at[None], axis=-1), 1))[:, None] * .7)
    return c
def lame(shape, S, u0, u1, v0, v1, seed, weight, limbs=(), lift=.012, nu=12, nv=4, ragged=.016, round_=.30, thick=.007, fix=lambda q: q, base=0., tone=1.):
    """One plate of a row. It leans out at its lower lip, so the next one goes in under it; the lip is broken and worn."""
    g = np.random.default_rng(seed); u = np.linspace(u0, u1, nu); x = np.abs(np.linspace(-1, 1, nu)); jag = np.where(np.arange(nu) % 2, g.uniform(-.2, .5, nu), g.uniform(.2, 1.15, nu)) * ragged; bite = g.integers(2, nu - 2); jag[bite] += ragged * 1.1; G = np.zeros((nu, nv, 3)); E = np.zeros((nu, nv))
    for i in range(nu):
        hi, lo = v0 + (v1 - v0) * round_ * .35 * x[i] ** 3, v1 - (v1 - v0) * round_ * x[i] ** 3 - jag[i]
        for j in range(nv): t = (0, .45, .86, 1)[j] if nv == 4 else j / (nv - 1); q, n = S(u[i], lerp(hi, lo, t)); G[i, j] = q + n * (base + lift * t ** 1.3 - .004 * x[i] ** 4); E[i, j] = 1 if t == 1 or i in (0, nu - 1) else (-1 if t == 0 else (.25 if t > .8 else 0))
    P, F = sheet(fix(G), thick); o = nu * nv; F = [f for f in F if not (min(f) >= o and max(i % nv for i in f) < nv - 1) and max(i % nv for i in f) > 0 and not (min(f) < o <= max(f) and max(i % nv for i in f) < nv - 1)]  # nobody sees the back of a plate, only its lip
    N_ = np.array([[S(a, v0)[1] for _ in range(nv)] for a in u]); N_ = unit(fix(N_)).reshape(-1, 3); shape.add(P, F, plate_color(seed, limbs, np.tile(E.ravel(), 2), tone), weight, out=np.concatenate([N_, -N_]))
def roots(g, p, n, r, k=4, reach=3.4):
    """Where coral leaves the plate: it spreads flat and sinks in."""
    n = unit(n); x = unit(np.cross(n, V(.3, .2, 1))); y = np.cross(n, x); a0 = g.uniform(0, 6.28); out = []
    for i in range(k): a = a0 + i * 6.283 / k + g.uniform(-.3, .3); L = r * reach * g.uniform(.7, 1.25); t = x * math.cos(a) + y * math.sin(a); m = p + t * L * .5 + n * r * .05; out += [(p + n * r * .25, m, r * 1.0, r * .62, None, 1), (m, p + t * L - n * r * .55, r * .62, r * .34, None, 7)]
    return [(p - n * r * .2, p + n * .001, r * 1.25, r * 1.2, None, 7)] + out
def colony(g, S, spots, f, nn, rise=.010, buds=()):
    """Coral on plates: spots are (u, v, du, dv, length, radius, forks). It roots, creeps along the surface, and its ends stand up free."""
    out = []; e = .004
    for u, v, du, dv, L, r, dep in spots:
        p, n = S(u, v); d = unit((S(u + e, v)[0] - p) * du + (S(u, v + e)[0] - p) * dv); start = np.array(p); proj = lambda q, start=start: f(q) + nn(q) * rise * ss(.0, L * 1.5, np.linalg.norm(q - start))
        out += roots(g, p + n * .004, n, r) + grow(g, p + n * .004, d + n * .35, L, r, dep, proj, nn, .66, .12, .86, 2, keep=.70, wild=.18)
    for u, v, r in buds: p, n = S(u, v); t = unit(n + g.normal(0, .35, 3)); out += [(p - n * .002, p + t * r * 1.5, r * 1.15, r * .8, None, 7), (p + t * r * 1.5, p + t * r * 1.9, r * .95, r * .8, None, -1)]
    return out
def rods(shape, limbs, weight, seed=0, n=4, color=None):
    """The same limbs as plain tapered rods with round normals: thin branches stay clean where a melted field would need ten times the triangles."""
    a = np.arange(n) * 2 * math.pi / n; col = color or coral_color(limbs, seed); PP, FF, NN = [], [], []; o = 0
    for p, q, ra, rb, _, lv in limbs:
        d = unit(q - p); L = np.linalg.norm(q - p); x = unit(np.cross(d, V(.31, .2, .93) if abs(d[2]) < .9 else V(1, .1, 0))); R_ = np.outer(np.cos(a), x) + np.outer(np.sin(a), np.cross(d, x))
        if lv == -1: rings = [(p - d * rb * .5, rb * .95, 0), (p + d * rb * .7, rb * .62, .9)]
        elif L < .003: continue
        else: rings = [(p - d * ra * .35, ra * 1.05, 0), (q + d * rb * .2, rb, 0)]
        for c, r, k in rings: PP.append(c + R_ * r); NN.append(unit(R_ + d * k))
        m = len(rings); FF += [(o + i * n + j, o + i * n + (j + 1) % n, o + (i + 1) * n + (j + 1) % n, o + (i + 1) * n + j) for i in range(m - 1) for j in range(n)]
        if lv == -1: FF.append(tuple(o + (m - 1) * n + j for j in range(n)))
        o += m * n
    shape.add(np.concatenate(PP), FF, col, weight, 0, np.concatenate(NN))
def edge_buds(g, u0, u1, v, k, r): return [(g.uniform(u0, u1), v + g.uniform(-.010, .004), r * g.uniform(.6, 1.2)) for _ in range(k)]
DENSE = .33
def cast(shape, limbs, tris, weight, seed=0, h=.0055, melt=.006, flat=1., extra=None, color=None, carve=None):
    lo = np.min([np.minimum(l[0], l[1]) - max(l[2], l[3]) for l in limbs], 0) - .03; hi = np.max([np.maximum(l[0], l[1]) + max(l[2], l[3]) for l in limbs], 0) + .03; f = Coral(lo, hi, h, melt)
    for a, b, ra, rb, n, _ in limbs: f.limb(a, b, ra, rb, n if flat != 1 else None, flat)
    if extra: extra(f)
    if carve: f.carve(carve)
    P, F, N = f.mesh(tris * DENSE); shape.add(P, F, color or coral_color(limbs, seed), weight, 0, N)

# ================================================================ BODY
COAT, COAT_IN, CAPE, TUNIC, SLEEVE, LEATHER, BAND, GLOVE = "#41383b", "#232229", "#2d2e38", "#3a3439", "#322f37", "#5a4438", "#463b38", "#6a5049"
body = Shape("Body"); rng = np.random.default_rng(11)
def cloth(hexa, seed=0, amount=.12):  # stains and a wet, darker hem
    c = srgb(hexa)
    def f(P): k = 1 + amount * noise(P * V(1, 1, .35), 16, seed); k = k * lerp(.62, 1, ss(.12, .55, P[:, 2])) if amount else k; return c * k[:, None]
    return f
def ridge(x): return 1 - 2 * np.abs(((x / math.pi) % 1) * 2 - 1)  # a fold with an edge the ink can find

# tunic: narrow waist, drapes that run from the right ribs to the left shoulder
zs = np.linspace(1.10, 1.60, 19); th = np.arange(48) * 2 * math.pi / 48; rings = []
for z in zs:
    rx = np.interp(z, [1.10, 1.17, 1.24, 1.36, 1.46, 1.53, 1.575, 1.60], [.158, .138, .143, .172, .190, .192, .155, .09]); ry = np.interp(z, [1.10, 1.17, 1.24, 1.36, 1.46, 1.53, 1.60], [.115, .102, .108, .128, .130, .115, .075]); front = np.cos(th)
    drape = ridge(2.6 * th + 17 * (z - 1.2) + .9 * np.sin(2 * th + 9 * z)) * .0085 * ss(1.14, 1.24, z) + ridge(9 * th + 2.5 * np.sin(20 * z + th)) * .0045 * (ss(1.28, 1.18, z) + .25)
    r = 1.0; rings.append(np.stack([(rx + drape) * np.sign(np.sin(th)) * np.abs(np.sin(th)) ** .9, .008 - (ry + drape) * np.sign(front) * np.abs(front) ** .9, np.full_like(th, z)], -1))
P, F = loft(rings); body.add(P, F, cloth(TUNIC, 1), w_torso)
# belt: two straps, one slung lower
for z0, tilt, hgt, off in ((1.175, .012, .024, .014), (1.135, -.045, .017, .020)):
    n = 40; a = np.arange(n) * 2 * math.pi / n; prof = [(-1, 0), (-.8, 1), (.8, 1), (1, 0)]; g = []
    for u, o in prof: rx, ry = skirt_r(z0); g.append(np.stack([(rx + off - .006 + .008 * o) * np.sin(a), .010 - (ry + off - .006 + .008 * o) * np.cos(a), z0 + u * hgt + tilt * np.sin(a) + .004 * np.sin(5 * a)], -1))
    P, F = sheet(np.stack(g, 1), .008, wrap=True); body.add(P, F, cloth(LEATHER, 3, .1), lambda p: {"Hips": np.ones(len(p))})
# cowl: rolls of cloth that sag in front, a fallen hood behind
n, m = 36, 17; a = np.arange(n) * 2 * math.pi / n; G = np.zeros((n, m, 3))
for j in range(m):
    s = j / (m - 1); r = np.interp(s, [0, .16, .3, .65, 1], [.080, .104, .120, .148, .180]); z = np.interp(s, [0, .16, .3, .65, 1], [1.625, 1.672, 1.655, 1.605, 1.555]); f = np.maximum(np.cos(a), 0) ** 1.4; b = np.maximum(-np.cos(a), 0) ** 1.5
    fold = ridge(s * 10.5 + .75 * np.sin(a * 2 + .6) + .45 * np.sin(3 * a + 1)) * .011 * ss(0, .2, s); rr = r + fold + b * .035 * math.sin(math.pi * min(1, s * 1.3))
    G[:, j] = np.stack([rr * 1.06 * np.sin(a), .012 - rr * np.cos(a) * lerp(.95, .74, s), z - f * (.030 + .055 * s) + b * .045 * math.sin(math.pi * s) + fold * .5], -1)
P, F = sheet(G, .007, wrap=True); body.add(P, F, cloth("#3a353c", 5), lambda p: (lambda c, cl, L: {"Neck": c, "Chest": (1 - c) * (1 - cl), "ClavL": (1 - c) * cl * L, "ClavR": (1 - c) * cl * ~L})(ss(1.61, 1.70, p[:, 2]) * .6, ss(.10, .20, np.abs(p[:, 0])) * .5, p[:, 0] > 0))

def teeth(rng, n, deep):  # how much of its length each column loses: long and short points
    t = np.array([rng.uniform(.0, .12) if (i % 2) else rng.uniform(.08, .34) for i in range(n)]) * deep; i = rng.integers(0, n, max(1, n // 5)); t[i] += rng.uniform(.1, .28, len(i)) * deep; return np.clip(t, 0, .8)
def holes(rng, n, m, k, low=.55):
    M = np.ones((n - 1, m - 1), bool)
    for _ in range(k): i, j = rng.integers(1, n - 2), rng.integers(int(m * low), m - 2); M[i, j] = False
    return M
# skirt: an inner layer, then panels over one another. Open over the left shin, where the coral shows
def panel(th0, th1, ztop, zhem, off, color, seed, nu=10, nv=9, deep=1., amp=1., tp=.12):
    r = np.random.default_rng(seed); u = np.linspace(0, 1, nu); a = lerp(th0, th1, u + np.pad(r.uniform(-.42, .42, nu - 2) / nu, 1)); L = (ztop - zhem) * (1 - teeth(r, nu, deep)); ple = np.array([(1 if i % 2 else -1) * r.choice((.15, .35, .6, 1.7)) for i in range(nu)]); G = np.zeros((nu, nv, 3)); A = np.zeros((nu, nv))
    for j in range(nv):
        v = j / (nv - 1); z = ztop - L * v; A[:, j] = (th0 + th1) / 2 + (a - (th0 + th1) / 2) * (1 - tp * v ** 1.8) + .05 * np.sin(v * 3 + seed) * v; G[:, j] = skirt_pt(A[:, j], z, off * lerp(.6, 1, v) + ple * amp * lerp(.004, .020, v ** .8))
    P, F = sheet(G, .006); t2 = np.concatenate([A.ravel()] * 2); body.add(P, F, cloth(color, seed), lambda p: w_skirt(p, t2))
D = math.pi / 180
for i, (t0, t1, hem) in enumerate(((-150, -60, .30), (-68, 14, .34), (52, 128, .36), (120, 215, .30))): panel(t0 * D, t1 * D, 1.15, hem, -.022, COAT_IN, 40 + i, 11, 8)
for i, (t0, t1, hem, off, c) in enumerate(((-28, 16, .10, .010, COAT), (-66, -20, .16, .000, COAT), (-108, -58, .07, .012, COAT), (-150, -100, .14, .002, COAT_IN), (46, 84, .13, .012, COAT), (76, 122, .07, .002, COAT), (112, 156, .15, .012, COAT_IN), (148, 212, .10, .004, COAT_IN), (10, 34, .52, .004, COAT), (30, 52, .60, .012, COAT))): panel(t0 * D, t1 * D, 1.165, hem, off, c, 60 + i, 9 if t1 - t0 > 30 else 6, 9, 1.6, 1., .22 if t1 - t0 > 30 else .6)
g = np.random.default_rng(77)
for i in range(26):  # tatters that hang loose from the hem
    a0 = g.uniform(-2.9, 2.9); 
    if .15 < a0 < .95: continue
    z0, L_ = g.uniform(.42, .60), g.uniform(.22, .40); w_ = g.uniform(.018, .034); G = np.zeros((3, 6, 3)); A_ = np.zeros((3, 6))
    for j in range(6): v = j / 5; A_[:, j] = a0 + V(-1, .1, 1) * w_ / .3 * (1 - v ** 1.6 * .93) + .10 * math.sin(v * 4 + i) * v; G[:, j] = skirt_pt(A_[:, j], z0 - L_ * v, -.020 + .040 * min(1, v * 2.2) + V(0, .009, 0) + .012 * math.sin(v * 5 + i))
    P, F = sheet(G, .005); t2 = np.tile(A_.ravel(), 2); body.add(P, F, cloth(COAT if i % 3 else COAT_IN, i), lambda p: w_skirt(p, t2))
# cape: strips from the shoulders to the shins
for i, (x0, x1, hem, off) in enumerate(((-.205, -.115, .26, .012), (-.135, -.05, .10, .0), (-.07, .02, .17, .014), (.0, .085, .07, .002), (.065, .15, .20, .015), (.125, .21, .11, .002))):
    r = np.random.default_rng(90 + i); nu, nv = 10, 11; x = np.linspace(x0, x1, nu); L = (1.585 - hem) * (1 - teeth(r, nu, .75)); ple = np.array([(1 if k % 2 else -1) * r.uniform(.4, 1.1) for k in range(nu)]); G = np.zeros((nu, nv, 3))
    for j in range(nv): v = j / (nv - 1); z = 1.585 - L * v; w = 1 + .55 * (1.55 - z); G[:, j] = np.stack([x * w + (x0 + x1) * .12 * v * v, cape_y(z) + off - np.abs(x) * 1.0 * ss(.4, 0, v) * .25 - (np.abs(x) / .2) ** 2 * .05 * (1 - .5 * v) + ple * lerp(.004, .017, v), z], -1)
    x2 = np.tile(np.repeat(x, nv), 2); P, F = sheet(G, .006, holes(r, nu, nv, 3, .6)); body.add(P, F, cloth(CAPE, 90 + i), lambda p: w_cape(p, x2))
# mantle: torn points over each upper arm
for k, s in (("L", 1), ("R", -1)):
    for lay, (vmax, off, seed, c) in enumerate(((.335, .0, 7, CAPE), (.255, .013, 9, TUNIC))):
        r = np.random.default_rng(seed + (s > 0)); nu, nv = 17, 7; ph = np.linspace(-2.05, 2.05, nu); L = vmax * (1 - teeth(r, nu, 1.15)); ple = np.array([(1 if q % 2 else -1) * r.uniform(.4, 1.1) for q in range(nu)]); G = np.zeros((nu, nv, 3)); up = V(S7, 0, S7); fw = V(0, -1, 0)
        for j in range(nv):
            v = j / (nv - 1); t = -.12 + (L + .12) * v; rr = np.interp(t, [-.12, -.04, .05, .2, .34], [.040, .080, .096, .102, .110]) + off + ple * lerp(.002, .011, v); drop = ss(.12, -.10, t)[:, None]; q = SH + np.outer(t, ADIR) + np.outer(np.cos(ph) * rr, up) + np.outer(np.sin(ph) * rr * .98, fw); G[:, j] = q + drop * V(-.02, 0, -.045)
        P, F = sheet(G * V(s, 1, 1), .006, holes(r, nu, nv, 1)); body.add(P, F, cloth(c, seed), lambda p: w_arm(p, k))
# sleeves, bands round the forearms
    path = [SH + ADIR * t for t in np.linspace(-.06, .36, 15)]; rad_ = np.interp(np.linspace(-.06, .36, 15), [-.06, 0, .1, .25, .31, .36], [.050, .070, .064, .056, .054, .040]); fold = lambda i, a: ridge(a * 2 + i * 1.15 + np.sin(a + i * .4)) * .006
    P, F = tube(np.array(path) * V(s, 1, 1), rad_, 18, up=V(0, 1, 0), wob=fold); body.add(P, F, cloth(SLEEVE, 13), lambda p: w_arm(p, k))
    t = np.repeat(np.linspace(.305, .575, 10), 2)[:-1] + np.tile([0, .024], 10)[:-1]; rr = np.interp(t, [.30, .37, .46, .58], [.047, .049, .041, .031]) + np.tile([.0045, -.001], 10)[:-1]; q = [SH + ADIR * x for x in t]
    P, F = tube(np.array(q) * V(s, 1, 1), rr, 9, up=V(0, 1, 0), wob=lambda i, a: .0015 * np.sin(a * 2 + i)); body.add(P, F, cloth(BAND, 17, .16), lambda p: w_arm(p, k))
# hands
    glove = cloth(GLOVE, 21, .1); H = lambda a, p, t: hand_pt(s, a, p, t); hb = "Hand" + k; sec = []
    for a_, wt, tp, c0 in ((-.022, .026, .022, 0), (.0, .025, .021, 0), (.025, .034, .020, .002), (.055, .041, .018, .002), (.082, .042, .015, .000), (.096, .038, .010, .002)): q = np.arange(12) * 2 * math.pi / 12; cs, sn = np.cos(q), np.sin(q); sec.append(H(np.full(12, a_) - .010 * (cs < -.5) * (a_ > .07), c0 + tp * np.sign(sn) * np.abs(sn) ** .75, wt * np.sign(cs) * np.abs(cs) ** .75))
    P, F = loft(sec); body.add(P, F, glove, rigid(hb))
    P, F = tube([H(-.030, 0, 0), H(-.018, 0, 0), H(-.004, 0, 0), H(.008, 0, 0)], [(.031, .034), (.034, .037), (.032, .035), (.027, .030)], 12, up=V(0, 1, 0)); body.add(P, F, cloth(LEATHER, 22, .1), rigid(hb))
    for i, tt in enumerate((.032, .0112, -.0105, -.031)):
        ln = (1, 1.07, 1.0, .84)[i]; fr = (.0112, .0115, .0110, .0098)[i]
        if k == "R": pts = [(.080, -.005), (.100, -.004), (.121, .014), (.123, .034), (.108, .056), (.088, .060), (.078, .054)]; sk = .010; ws = rigid(hb)
        else: pts = [(.080, -.003), (.100, -.002), (.125, .010), (.139, .022), (.150, .038), (.156, .054), (.157, .063)]; sk = 0; ws = lambda p: (lambda x: {hb: 1 - ss(.085, .100, x), "FingL": ss(.085, .100, x) * (1 - ss(.118, .132, x)), "FingL2": ss(.118, .132, x)})((p - WR["L"]) @ hand_basis(1)[0])
        pts = np.array([H(.088 + (a_ - .088) * ln + sk * (.5 - i / 3) * 0, p_, tt * (1 - .10 * q / 6)) for q, (a_, p_) in enumerate(pts)]); P, F = tube(pts, np.array([.9, 1.14, .98, 1.1, .95, .88, .55]) * fr, 6, up=hand_basis(s)[2]); body.add(P, F, glove, ws)
    if k == "R": pts, ws = [(.018, .008, .026), (.040, .022, .044), (.066, .044, .044), (.088, .063, .030), (.100, .067, .012), (.103, .066, .003)], rigid(hb)
    else: pts, ws = [(.018, .008, .026), (.040, .018, .046), (.066, .026, .058), (.088, .034, .060), (.104, .040, .057), (.112, .043, .054)], lambda p: (lambda x: {hb: 1 - x, "ThumbL": x})(ss(.026, .05, (p - WR["L"]) @ hand_basis(1)[0]))
    P, F = tube(np.array([H(*q) for q in pts]), [.015, .0165, .0135, .0135, .011, .006], 8, up=hand_basis(s)[1]); body.add(P, F, glove, ws)
# legs: trousers, bands, boots
    lp = lambda z: MIR(np.array([np.interp(z, [.095, .555, 1.03], [ANK[i], KNEE[i], HIPJ[i]]) for i in range(3)]), s)
    zz = np.linspace(1.10, .46, 14); P, F = tube([lp(z) for z in zz], np.interp(zz, [.46, .55, .75, 1.0], [.056, .064, .080, .098]), 14, up=V(0, -1, 0), wob=lambda i, a: ridge(a * 2 + i * 1.3) * .006); body.add(P, F, cloth(COAT_IN, 31), lambda p: w_leg(p, k))
    zz = np.repeat(np.linspace(.50, .13, 10), 2)[:-1] - np.tile([0, .034], 10)[:-1]; rr = np.interp(zz, [.10, .2, .36, .5], [.044, .046, .060, .056]) + np.tile([.005, -.001], 10)[:-1]; P, F = tube([lp(z) + V(0, .012 * ss(.15, .33, z) * ss(.5, .36, z), 0) for z in zz], rr, 8, up=V(0, -1, 0)); body.add(P, F, cloth(BAND, 33, .16), lambda p: w_leg(p, k))
    sec = []
    for y, hw, top, x in ((.085, .026, .062, 0), (.070, .036, .100, 0), (.030, .042, .135, 0), (-.015, .043, .125, 0), (-.060, .046, .088, .002), (-.110, .051, .064, .004), (-.150, .044, .050, .004), (-.182, .024, .034, .002)): q = np.arange(12) * 2 * math.pi / 12; sn = np.sin(q); sec.append(np.stack([MIR(ANK, s)[0] + s * x + hw * np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .8, np.full(12, y), np.where(sn > 0, .028 + (top - .028) * np.abs(sn) ** .8, .028 - .028 * np.abs(sn) ** .45)], -1))
    P, F = loft(sec); body.add(P, F, cloth(LEATHER, 35, .1), lambda p: w_leg(np.where(np.array([0, 0, 1]) * (p[:, 1:2] < -.03), .05, p), k))

# helmet: dome, brow, slit that joins a slot down the nose, cheek plates, pointed chin
HS = .88; HC = V(0, .0, 1.798); T0S, T1S = .135, 1.10; right = [T0S * .0, T0S, T0S + .05, .27, .42, .58, .75, .92, T1S, T1S + .10, 1.19, 1.24, 1.5, 1.8, 2.1, 2.4, 2.75]; cols = np.array([-math.pi] + [-x for x in right[::-1]][:-1] + right)
brow = lambda a: -.006 + .026 * ss(0, 1.1, np.abs(a)); cheek = lambda a: -.066 + .072 * ss(.06, 1.12, np.abs(a)); bot = lambda a: np.interp(np.abs(a), [0, .10, .45, 1.1, 1.6, 2.3, 3.15], [-.182, -.176, -.150, -.112, -.098, -.118, -.135])
def helm_pt(a, z, out=0):
    zt, zb = .143, -.18; e = np.where(z > 0, np.sqrt(np.clip(1 - (np.abs(z) / zt) ** 2.25, 0, 1)), 1 - .20 * ss(0, -.17, z)); A = np.abs(a); keel = np.exp(-(A / .30) ** 2)
    rx = .1085 * e + out; ry = (.128 - .010 * (A > 1.57)) * e + out + keel * np.where(z < .10, .012 * ss(.10, -.03, z), 0) + keel * .010 * ss(-.05, -.17, z)
    return np.stack([rx * np.sin(a), .002 - ry * np.cos(a), z * np.ones_like(a)], -1) * HS + HC
rows_top = [.143, .1405, .134, .121, .102, .078, .052]; n = len(cols); G = []; kind = []
for i, a in enumerate(cols):
    b, c, d = brow(a), cheek(a), bot(a); plate = T0S - .01 < abs(a) < 1.21; R = [(z, 0) for z in rows_top] + [(lerp(.052, b + .020, .6), 0), (b + .020, 0), (b + .0175, .007 * (abs(a) < 1.21)), (b, .008 * (abs(a) < 1.21)), (c, .004 * plate)] + [(lerp(c, d, t), .004 * plate) for t in (.12, .35, .6, .82, 1)]
    G.append(np.array([helm_pt(np.array(a), z, o) for z, o in R]))
G = np.array(G); M = np.ones((n, G.shape[1] - 1), bool); mid = lambda i: abs((cols[i] + (cols[i + 1] if i + 1 < n else math.pi)) / 2)
for i in range(n - 1):
    if mid(i) < T1S: M[i, 10] = False
    if mid(i) < T0S: M[i, 11:] = False
helmc = lambda P: lerp(srgb("#b4aa98") * (1 + .05 * noise(P, 40, 2))[:, None], srgb("#6f6a62"), (np.clip(ss(.25, .6, noise(P, 55, 4)) * .55 + ss(.03, .0, np.abs(P[:, 2] - HC[2] + .163)) * .3, 0, .8))[:, None])
P, F = sheet(G, .012, M, wrap=True); body.add(P, F, helmc, rigid("Head"), 1)
def blob(c, r, n=12, m=8): a = np.arange(n) * 2 * math.pi / n; return loft([np.asarray(c) + np.stack([r[0] * math.sin(t) * np.cos(a), r[1] * math.sin(t) * np.sin(a), np.full(n, -r[2] * math.cos(t))], -1) for t in np.linspace(.12, math.pi - .12, m)])
P, F = blob(HC + V(0, .006, -.02), (.076, .084, .104)); body.add(P, F, "#04070b", rigid("Head"))
P, F = blob(V(0, .012, 1.64), (.058, .062, .10)); body.add(P, F, "#0a0d12", rigid("Neck"))
for s in (-1, 1):
    a = s * .36; c = helm_pt(np.array(a), -.024) * 1.0; c = HC + (c - HC) * V(.86, .86, 1); q = np.arange(10) * 2 * math.pi / 10; tx = V(math.cos(a), math.sin(a), .12 * s); tx = unit(tx); fr = unit(V(math.sin(a), -math.cos(a), 0)); ring = lambda k, o: c + fr * o + np.outer(np.cos(q) * .0098 * k, tx) + np.outer(np.sin(q) * .0034 * k, V(0, 0, 1))
    P, F = loft([ring(.6, -.004), ring(1, 0), ring(.5, .003)]); body.add(P, F, "#ffffff", rigid("Head"), 2)

# ================================================================ SWORD: long, straight, pitted
sword = Shape("Sword"); r = np.random.default_rng(5); hx = haft(-1); wide = unit(hand_basis(-1)[0] - (hand_basis(-1)[0] @ hx) * hx); flatn = np.cross(hx, wide); at = lambda l, w, t: GRIPR + np.multiply.outer(np.asarray(l, float), hx) + np.multiply.outer(np.asarray(w, float), wide) + np.multiply.outer(np.asarray(t, float), flatn)
BL0, BL1 = .085, 1.20; ls = np.concatenate([np.sort(np.concatenate([np.linspace(BL0, 1.13, 46), r.uniform(.2, 1.1, 14)])), [1.155, 1.18, BL1]]); rings = []
for l in ls:
    w = np.interp(l, [BL0, .2, 1.10, 1.14, BL1], [.041, .038, .031, .026, .001]); na, nb = [r.uniform(0, 1) ** 4 * .016 if .15 < l < 1.1 else 0 for _ in range(2)]; t = np.interp(l, [BL0, 1.1, BL1], [.0085, .0055, .0008]); wv = np.array([w - na, w * .55, w * .22, -w * .22, -w * .55, -w + nb]); tv = np.array([0, .8, .55, .55, .8, 0]) * t
    rings.append(at(np.full(10, l), np.concatenate([wv, wv[1:5][::-1]]), np.concatenate([tv, -tv[1:5][::-1]])))
steel = lambda P: lerp(srgb("#c6b594") * (1 + .07 * noise(P, 60, 3))[:, None], srgb("#5d4436"), np.clip(ss(.15, .45, noise(P, 95, 8)) * .8 + ss(.4, .7, noise(P, 28, 9)) * .4, 0, .85)[:, None])
P, F = loft(rings); sword.add(P, F, steel, rigid("Blade"))
gx = np.linspace(-1, 1, 11); P, F = tube(at(.078 + .034 * np.abs(gx) ** 2.2, gx * .118, 0 * gx), [.017, .021, .015, .0115, .013, .019, .013, .0115, .015, .021, .017], 8, up=flatn, flat=.8); sword.add(P, F, steel, rigid("Blade"))
gl = np.linspace(-.175, .07, 22); P, F = tube(at(gl, 0 * gl, 0 * gl), .0145 + .0022 * (np.arange(22) % 2), 10, up=flatn); sword.add(P, F, "#4a372d", rigid("Blade"))
P, F = tube(at(np.array([-.218, -.212, -.198, -.184, -.174]), np.zeros(5), np.zeros(5)), [.006, .019, .025, .019, .012], 10, up=flatn); sword.add(P, F, steel, rigid("Blade"))
def barnacle(shape, c, n, r_, hgt, weight, color, seed=0, sides=7):
    """A little volcano with a hole, never a ball."""
    q = np.random.default_rng(seed); n = unit(n); x = unit(np.cross(n, V(.3, .8, .5))); y = np.cross(n, x); a = np.arange(sides) * 2 * math.pi / sides; j = 1 + q.uniform(-.16, .16, sides) * np.where(np.arange(sides) % 2, 1, -1)
    ring = lambda R, h_: np.asarray(c) + np.outer(np.cos(a) * R * j, x) + np.outer(np.sin(a) * R * j, y) + n * h_
    P, F = loft([ring(r_ * 1.1, -.012), ring(r_, .0), ring(r_ * .72, hgt * .75), ring(r_ * .52, hgt), ring(r_ * .40, hgt * .96), ring(r_ * .28, hgt * .45)]); col = np.concatenate([np.tile(color * .72, (sides, 1)), np.tile(color * .85, (sides, 1)), np.tile(color, (sides, 1)), np.tile(CORAL_TIP, (sides, 1)), np.tile(color * .6, (sides, 1)), np.tile(color * .33, (sides, 1)), [color * .7], [color * .3]]); shape.add(P, F, lambda p: col, weight)
for i, l in enumerate((.16, .205, .30, .56)): barnacle(sword, at(l, (.012, -.013, .010, -.006)[i], .0065 * (1 if i % 2 else -1)), flatn * (1 if i % 2 else -1), (.014, .011, .010, .009)[i], .012, rigid("Blade"), CORAL, i, 7)

# ================================================================ ARMOUR
def on_torso(off):  # keeps a growth on the tunic
    def f(q): z = q[2]; rx = np.interp(z, [1.10, 1.17, 1.24, 1.36, 1.46, 1.53, 1.60], [.170, .160, .152, .178, .196, .198, .15]) + off; ry = np.interp(z, [1.10, 1.17, 1.24, 1.36, 1.46, 1.53, 1.60], [.130, .122, .116, .134, .137, .125, .10]) + off; a = math.atan2(q[0] / rx, -(q[1] - .008) / ry); return V(rx * math.sin(a), .008 - ry * math.cos(a), z)
    return f
torso_n = lambda q: unit(V(q[0] / .19 ** 2, q[1] / .125 ** 2, 0))
def on_skirt(off):
    def f(q): rx, ry = skirt_r(q[2]); a = math.atan2(q[0] / rx, -(q[1] - .012) / ry); return skirt_pt(np.array(a), q[2], off)
    return f
skirt_n = lambda q: unit(V(q[0] / .2 ** 2, q[1] / .16 ** 2, .0))
def on_limb(a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float); d = unit(b - a); L = np.linalg.norm(b - a)
    def nr(q): v = q - a; v = v - (v @ d) * d; return unit(v)
    def f(q): t = np.clip((q - a) @ d, -.02, L + .03); return a + d * t + nr(q) * lerp(ra, rb, np.clip(t / L, 0, 1))
    return f, nr
def on_dome(c, r):
    c, r = np.asarray(c, float), np.asarray(r, float); f = lambda q: c + r * unit((q - c) / r); return f, lambda q: unit((q - c) / r ** 2)
PC = SH + V(.004, -.012, -.004); PR = V(.158, .150, .138)
FR = lambda ang, z: V(math.sin(ang * D) * skirt_r(z)[0], .012 - math.cos(ang * D) * skirt_r(z)[1], z)

A = Shape("ArmourA"); R = np.random.default_rng
# crown: his right side, forward
g = R(3); f, nn = on_dome(HC + V(0, 0, -.004), (.103, .122, .132)); c0 = [f(HC + V(*q)) for q in ((-.075, -.088, .030), (-.052, -.084, .066), (-.018, -.075, .105))]
base = [(c0[0], c0[1], .009, .010, None, 1), (c0[1], c0[2], .010, .008, None, 1)] + grow(g, c0[0], V(-.8, .05, .45), .075, .0075, 1, spread=.7, twig=.9)
cast(A, base, 700, rigid("Head"), 1, .0045, .005)
cr = grow(g, c0[1], V(-.42, .30, 1), .088, .0112, 2, spread=.62, twig=.8, keep=.74, normal=lambda q: unit(V(.35, -1, .1))) + grow(g, c0[2], V(.10, .38, 1), .078, .0100, 2, spread=.7, twig=.6, keep=.7, normal=lambda q: unit(V(.35, -1, .1)))
cast(A, cr, 1500, rigid("Break2b"), 2, .0045, .005)
def pauldron(shape, k, seed, big, tris, r_=.0112, c=PC, rr=PR):
    s = 1 if k == "L" else -1; g = R(seed); f, nn = on_dome(c, rr)
    def P_at(q, t): q = q + .28; return f(c + V(math.sin(t) * math.cos(q * .75), -math.sin(q), math.cos(t) * math.cos(q * .75)))  # q front to back, t from the neck out over the shoulder and down
    def S(u, v): q = P_at(u / rr[1], v / rr[0] - (.10 if big else .10)); return q, nn(q)
    thin = tris < 2000; W = .165 if big else .150; rows = ((-.010, .080), (.062, .142), (.122, .204), (.184, .262), (.242, .318)) if big else ((-.010, .080), (.062, .146), (.126, .210), (.190, .270)); flip = lambda L: [(MIR(a, s), MIR(b, s), ra, rb, None if n is None else MIR(n, s), lv) for a, b, ra, rb, n, lv in L]
    F2 = lambda q: f(q) + nn(q) * .008; k_ = .62 if thin else 1; r_ *= 1.02; spots = [(-.080, .080, .10, -1, .085, r_ * 1.25, 1), (.060, .140, .15, -1, .085, r_ * 1.25, 1)] + ([] if big else [(-.060, .250, -.3, -1, .062, r_, 2)])
    buds = sum([edge_buds(g, -W * .85, W * .8, b, 2, .0072 * (.8 if thin else 1)) for _, b in rows], []); limbs = colony(g, S, spots, F2, nn, .016, buds)
    for i, (v0, v1) in enumerate(rows): lame(shape, S, -W * (1 - .10 * i), W * (1 - .10 * i), v0, v1, seed + i, rigid("Pauld" + k), limbs, .015 if big else .012, 12 if big else 10, fix=lambda G: G * V(s, 1, 1), ragged=.022)
    rods(shape, flip(limbs), rigid("Pauld" + k), seed); return g, f, nn, flip
g, f, nn, flip = pauldron(A, "L", 21, True, 3300)
up = []
for q, dx, L in ((-.55, .45, .066),): p = f(PC + V(.05, math.sin(-q) * -1, .7)); up += roots(g, p, nn(p), .0135) + grow(g, p, V(dx, .35 * q, 1), L * 1.1, .0118, 2, spread=.6, twig=.8, keep=.74, normal=lambda q: unit(V(.25, -1, .1)))
cast(A, up, 1350, rigid("Break1a"), 5, .005, .006)
up = []
for q, dx, L in ((.45, .80, .085),): p = f(PC + V(.35, math.sin(q) * .8 - .3, .6)); up += roots(g, p, nn(p), .0135) + grow(g, p, V(dx, .1, .8), L * 1.1, .0118, 2, spread=.6, twig=.8, keep=.74, normal=lambda q: unit(V(.15, -1, .1)))
cast(A, up, 1350, rigid("Break1b"), 6, .005, .006)
g, f, nn, flip = pauldron(A, "R", 33, False, 2500)
up = []
for y, dx, L in ((-.6, .15, .058), (.1, .5, .062)): up += grow(g, f(PC + V(.1, y, .7)), V(dx, y * .4, 1), L, .0108, 2, spread=.7, twig=.9, normal=lambda q: unit(V(.2, -1, .1)))
cast(A, flip(up), 750, rigid("PauldR"), 7, .005, .006)
# across the chest, across the belly: the two boughs of the picture, drawn by hand, with their twigs grown
def bough(rng, pts, r0, r1, twigs_, off=.030):
    t = on_torso(off); q = [t(V(x, -.12, z)) for x, z in pts]; n = len(q); out = [(a, b, lerp(r0, r1, i / (n - 1)), lerp(r0, r1, (i + 1) / (n - 1)), torso_n(a), 1) for i, (a, b) in enumerate(zip(q, q[1:]))]; out.append((q[-1], q[-1] + V(0, 0, .001), r1 * 1.4, r1 * 1.4, None, -1))
    for i, dx, dz, ln, dep in twigs_: out += grow(rng, q[i], V(dx, 0, dz), ln, lerp(r0, r1, i / (n - 1)) * .86, dep, t, torso_n, .62, .35, .84, 2, keep=.72, wild=.14)
    return out
def cuirass(shape, seed, limbs=()):
    def S(u, v): a = u; z = 1.505 - v; t = on_torso(.010 + .012 * math.exp(-(a / .16) ** 2)); q = t(V(.19 * math.sin(a), -.13 * math.cos(a), z)); return q, torso_n(q)
    for i, (w, v0, v1) in enumerate(((1.16, .305, .372), (1.18, .232, .322), (1.22, -.010, .250))): lame(shape, S, -w, w, v0, v1, seed + i, w_torso, limbs, .011, 17, 4 if i < 2 else 6, ragged=.020 if i < 2 else .026, round_=.25 if i < 2 else .35, base=.004 * i, tone=1.12)
    return S
def rag(shape, a, b, w0, w1, seed, nu=6, nv=6, color=TUNIC, off=.026):
    """A strip of the coat still hanging over the plate, from a to b (x, z on the chest)."""
    g = np.random.default_rng(seed); a, b = np.array(a), np.array(b); d = b - a; x = unit(V(d[1], -d[0])); u = np.linspace(-1, 1, nu); L = 1 - np.where(np.arange(nu) % 2, g.uniform(0, .10, nu), g.uniform(.10, .34, nu)); G = np.zeros((nu, nv, 3)); ple = np.where(np.arange(nu) % 2, 1, -1) * g.uniform(.3, 1, nu)
    for i in range(nu):
        for j in range(nv): v = j / (nv - 1); q = a + d * v * L[i] + x * u[i] * lerp(w0, w1, v) * .5 * (1 + .12 * math.sin(v * 9 + u[i])); G[i, j] = on_torso(off + ple[i] * .005 - .006 * abs(u[i]))(V(q[0], -.13, q[1]))
    P, F = sheet(G, .005); shape.add(P, F, cloth(color, seed), w_torso, out=np.concatenate([torso_n(V(0, -1, 0)) + 0 * P[:len(P) // 2], torso_n(V(0, 1, 0)) + 0 * P[:len(P) // 2]]))
RAGS = (((-.145, 1.525), (-.150, 1.345), .100, .060, 302), ((.165, 1.50), (.165, 1.27), .070, .050, 303))
CU = lambda u, v: (lambda q: (q, torso_n(q)))(on_torso(.018)(V(.19 * math.sin(u), -.13 * math.cos(u), 1.505 - v)))
foot = lambda x, z, r, seed: roots(R(seed), on_torso(.026)(V(x, -.12, z)), torso_n(on_torso(.026)(V(x, -.12, z))), r)
FEET = foot(-.060, 1.36, .0145, 201) + foot(-.150, 1.165, .0160, 202) + foot(.035, 1.268, .0130, 203) + foot(.055, 1.425, .0125, 204); cuirass(A, 210, FEET); [rag(A, *q) for q in RAGS]; cast(A, FEET + colony(R(205), CU, (), None, None, buds=[(R(206).uniform(-.9, .9), v, .0075) for v in (.23, .24, .245, .315, .32, .365)] + [(u, v, .008) for u, v in ((.62, .20), (-.8, .12), (.75, .06), (-.62, .236), (.3, .24))]), 1000, w_torso, 207, .005, .006)
g = R(8); cast(A, bough(g, ((-.155, 1.265), (-.12, 1.305), (-.085, 1.335), (-.055, 1.365)), .0085, .0115, ((1, -.7, .9, .04, 0),)), 500, w_torso, 9, .005, .005)
cast(A, bough(g, ((-.060, 1.36), (-.030, 1.385), (.010, 1.405), (.055, 1.425), (.095, 1.455), (.115, 1.495)), .0150, .0078, ((0, -.12, 1, .062, 1), (3, 1, -.25, .055, 0))), 1500, rigid("Break2a"), 10, .005, .0055)
cast(A, bough(g, ((-.150, 1.165), (-.115, 1.195), (-.070, 1.222), (-.020, 1.250), (.035, 1.268), (.090, 1.262), (.135, 1.240)), .0160, .0080, ((1, -.45, 1, .055, 0), (3, .30, 1, .062, 1))), 1700, w_torso, 11, .005, .006)
# belt: buckle and the knot at the right hip
g = R(17); k_, kn = on_skirt(.026), skirt_n; bk = FR(8, 1.15); L = [(k_(bk + V(.040 * math.cos(q), 0, .032 * math.sin(q))), k_(bk + V(.040 * math.cos(q + .9), 0, .032 * math.sin(q + .9))), .009, .010, None, 1) for q in np.arange(7) * .9] + grow(g, k_(FR(-28, 1.16)), V(-.6, 0, -.7), .06, .0105, 2, k_, kn, .7, .9) + grow(g, k_(FR(-28, 1.16)), V(.9, 0, -.1), .06, .009, 1, k_, kn); cast(A, web(g, L, .04, .5), 1500, lambda p: {"Hips": np.ones(len(p))}, 12, .005, .006)
# tongues over the skirt, full of holes
def tongue(shape, plates, seed, tris, r_=.0122, off=.024, rows=3):
    g = R(seed); limbs = []; made = []
    for ang, z, wd, ln in plates:
        def S(u, v, ang=ang, z=z, wd=wd): zz = z - v; rx, ry = skirt_r(zz); a = ang * D + u / math.hypot(rx * math.cos(ang * D), ry * math.sin(ang * D)); q = skirt_pt(np.array(a), zz, off + .016 * math.cos(np.clip(u / wd, -.5, .5) * math.pi)); return q, skirt_n(q)
        f = on_skirt(off + .020); h_ = ln / rows; sp = [(g.uniform(-.28, -.1) * wd, h_ * 1.35, .25, -1, .078, r_, 2), (g.uniform(.1, .25) * wd, h_ * 2.05, -.15, -1, .084, r_ * 1.05, 2), (g.uniform(-.2, .0) * wd, h_ * 2.9, .1, -1, .070, r_ * .95, 2)][1:2]
        L = colony(g, S, sp, f, skirt_n, .012, sum([edge_buds(g, -wd * .42, wd * .42, h_ * (i + 1), 2, .0068) for i in range(rows)], [])); limbs += L; made.append((S, wd, h_, L))
    for q, (S, wd, h_, L) in enumerate(made):
        for i in range(rows): k = 1 - .13 * i; lame(shape, S, -wd * .5 * k, wd * .5 * k, h_ * i - .012, h_ * (i + 1) + .010, seed + 7 * q + i, w_skirt, L, .013, 10, ragged=.024, round_=.42, tone=.78)
    rods(shape, limbs, w_skirt, seed)
tongue(A, ((-52, 1.13, .180, .32),), 51, 1700); tongue(A, ((-70, .83, .130, .24),), 53, 900, off=.030, rows=2); tongue(A, ((56, 1.13, .170, .27), (38, .99, .140, .30)), 55, 2700)
# forearms
def bracer(shape, k, seed, tris, r_=.0094, wd=.110, n_=4):
    s = 1 if k == "L" else -1; g = R(seed); a, b = SH + ADIR * (ARM + .02), SH + ADIR * (ARM + FORE - .012); out = V(S7, 0, S7); T_ = V(0, -1, 0)
    def S(u, v): v = FORE - .035 - v; q = u / .052 + .40; rr = lerp(.058, .043, np.clip(v / FORE, 0, 1)); nn_ = out * math.cos(q) + T_ * math.sin(q) * 1.0; return a + ADIR * v + nn_ * rr, nn_
    f, nn = on_limb(a, b, .066, .052); L_ = FORE - .02; m = lambda L: [(MIR(p, s), MIR(q, s), ra, rb, None if n is None else MIR(n, s), lv) for p, q, ra, rb, n, lv in L]
    limbs = colony(g, S, ((-.012, L_ * .92, .15, -1, .060, r_ * 1.15, 1),) if k == "R" else (), f, nn, .010, edge_buds(g, -.05, .05, L_ * .36, 2, .008) + edge_buds(g, -.05, .05, L_ * .70, 2, .008))
    for i in range(3): lame(shape, S, -.092 + .008 * i, .092 - .008 * i, L_ * i / 3 - .010, L_ * (i + 1) / 3 + .010, seed + i, lambda p: {"Fore" + k: np.ones(len(p))}, limbs, .010, 11, ragged=.014, round_=.25, thick=.006, tone=.58, fix=lambda G: G * V(s, 1, 1))
    rods(shape, m(limbs), lambda p: {"Fore" + k: np.ones(len(p))}, seed)
bracer(A, "L", 61, 1300); bracer(A, "R", 63, 1300)
# left knee, shin, toe cap
def shin(shape, seed, tris, r_=.0100):
    g = R(seed); f, nn = on_limb(KNEE + V(0, .005, .06), ANK, .086, .060)
    def S(u, v): q = f(V(KNEE[0] + .2 * math.sin(u / .08), -.2 * math.cos(u / .08), .60 - v)); return q, nn(q)
    fc = lambda q: f(q) + nn(q) * .010; k_ = r_ / .0100; limbs = colony(g, S, ((-.02, .24, .2, -1, .088, r_ * 1.3, 2), (.020, .43, -.15, -1, .086, r_ * 1.25, 2)), fc, nn, .014, sum([edge_buds(g, -.07, .07, v, 4, .0070 * k_) for v in (.15, .29, .44)], []))
    for i, (v0, v1, w) in enumerate(((.0, .155, .112), (.130, .300, .110), (.275, .450, .100))): lame(shape, S, -w, w, v0, v1, seed + i, lambda p: {"ShinL": np.ones(len(p))}, limbs, .012, 12, ragged=.020, round_=.30)
    rods(shape, limbs, lambda p: {"ShinL": np.ones(len(p))}, seed)
shin(A, 71, 2000)
def toecap(shape, color):
    for i, (y, w, h0) in enumerate(((-.045, .054, .115), (-.090, .058, .088), (-.130, .053, .070))):
        q = np.linspace(-.15, math.pi + .15, 11); G = np.stack([np.stack([ANK[0] + .003 + (w + e) * np.cos(q), np.full(11, y + dy) - .012 * np.sin(q), .012 + (h0 + e - .006) * np.maximum(np.sin(q), -.1) ** 1.0], -1) for dy, e in ((.03, .0), (.0, .004), (-.030, .003), (-.050, -.012)) + (((-.060, -.045),) if i == 2 else ())], 1); P, F = sheet(G, .007); shape.add(P, F, color, rigid("FootL"))
toecap(A, coral_color([], 4, srgb("#958a78"), srgb("#5d5348"), srgb("#b0a48e")))

# B: crab shell and barnacles. Broad, round
SHELL, SHELL_LOW = srgb("#8f7e68"), srgb("#4d4039")
def shell(shape, c, r_, ax, seed, weight, scallop=9, ribs=5, cut=.15, span=1.0, thick=.012, spikes=0., nu=27, nv=8, color=SHELL):
    """A carapace: a dome round the axis ax, with ribs, a scalloped lip and small horns on the lip."""
    g = R(seed); ax = unit(ax); x = unit(np.cross(V(0, -1, 0) if abs(ax[1]) < .8 else V(1, 0, 0), ax)); y = np.cross(ax, x); a = np.arange(nu) * 2 * math.pi / nu; G = np.zeros((nu, nv, 3))
    for j in range(nv):
        v = j / (nv - 1); t = lerp(.05, span * math.pi / 2, v); lip = 1 + ss(.75, 1, v) * (.05 * np.sin(a * scallop) + .05) + spikes * ss(.9, 1, v) * (np.arange(nu) % 3 == 0); rb = 1 + .035 * ridge(np.array(v * ribs * math.pi)) * ss(.1, .3, v) + .045 * ridge(a * scallop / 2) * v; k = math.sin(t) * lip * rb
        G[:, j] = np.asarray(c) + np.outer(np.cos(a) * k * r_[0], x) + np.outer(np.sin(a) * k * r_[1], y) + ax * (r_[2] * math.cos(t) * rb if np.ndim(rb) == 0 else 1) * (1 if np.ndim(rb) == 0 else 0) + (np.outer(r_[2] * math.cos(t) * rb, ax) if np.ndim(rb) else 0)
    def col(P): h_ = (P - np.asarray(c)) @ ax / r_[2]; k = lerp(np.tile(color, (len(P), 1)), PLATE_EDGE, ss(.35, .02, h_)[:, None] * .75); return lerp(k, SHELL_LOW, np.clip(ss(.5, .9, noise(P, 120, seed)) * .45 + ss(.55, 1, h_) * .35, 0, .8)[:, None])
    P, F = sheet(G, thick, wrap=True, out=lambda q: q - np.asarray(c)); shape.add(P, F, col, weight); return G
B = Shape("ArmourB")
def thorn(p, d, L, r_):  # a curved spine, thick to nothing
    p, d = np.asarray(p, float), unit(d); out = []
    for i in range(5): q = p + d * L / 5; out.append((p, q, r_ * (1 - i / 5), r_ * (1 - (i + 1) / 5.4), None, 1)); d = unit(d + V(0, .16, .05)); p = q
    return out
def crust(shape, G, k, seed, weight, size=.017, vlo=0, vhi=None, ok=None):
    g = R(seed); n, m = G.shape[:2]; N = grid_normals(G, True); N = N * np.sign(np.sum(N * (G - G.mean((0, 1)))))
    for i in range(k):
        for _ in range(60):
            a, b = g.integers(0, n), g.integers(vlo, vhi or m - 2)
            if ok is None or ok(G[a, b]): break
        z = size * g.uniform(.6, 1.35); barnacle(shape, G[a, b] + N[a, b] * .004, N[a, b] + g.normal(0, .15, 3), z, z * g.uniform(.8, 1.3), weight, CORAL, seed + i)
for k, s in (("L", 1), ("R", -1)):
    w = rigid("Pauld" + k) if s < 0 else rigid("Break1b"); q = .0 if s > 0 else -.012  # the left dome is what the first opening tears off: the small plate stays
    G = shell(B, MIR((.268, .0, 1.452), s), (.175 + q, .185 + q, .190), MIR((.42, -.08, 1), s), 1 + s, w, 9, 4, spikes=.07, span=1.02); crust(B, G, 9, 5 + s, w, .020, 1, 6)
    shell(B, MIR((.315, .0, 1.375), s), (.135, .150, .165), MIR((.62, -.05, 1), s), 11 + s, rigid("Pauld" + k), 7, 3, spikes=.06, nu=24, nv=7)
    g_ = SH + ADIR * (ARM + .13); shell(B, MIR(g_, s), ((.150, .092, .085) if s > 0 else (.125, .066, .075)), MIR((S7, -.35, S7), s), 21 + s, rigid("Fore" + k), 9, 4, spikes=.10, nu=24, nv=8)
for i, (dx, dy, dz, lean, L) in enumerate(((-.030, -.02, .150, -.35, .085), (.060, .04, .140, .4, .07))):  # what is left to break: horns of the shell
    b = "Break1a" if i == 0 else "Break1b"; g = R(i + 80); c = V(.268, 0, 1.452) + V(dx, dy, dz) + V(.05, -.06 * (1 - i), .02); cast(B, sum([thorn(c + V(.030 * q, -.045 * q, -.012 * abs(q)), V(lean * .4 + .35 * q, -.35 - .25 * q, 1), L * (1.25 - .35 * abs(q)), .021) for q in (-1, 0, 1)], []), 800, rigid(b), 80 + i, .006, .009)
G = shell(B, (0, .02, 1.40), (.215, .185, .205), (0, .85, .52), 31, w_torso, 11, 5, spikes=.05, nu=26, nv=8); crust(B, G, 12, 33, w_torso, .022, 0, 6)
for i, (z, hw, hh) in enumerate(((1.50, 1.05, .046), (1.425, 1.15, .046), (1.355, 1.15, .042), (1.290, 1.05, .040), (1.232, .95, .034))):  # the banded belly of a crab
    a = np.linspace(-hw, hw, 15); G = []
    for u, o in ((1.1, .006), (.5, .018), (-.3, .029), (-1, .036), (-1.15, .012)): t = on_torso(o); G.append(np.array([t(V(.2 * math.sin(q), -.2 * math.cos(q), z + u * hh - .020 * math.cos(q * 1.5))) for q in a]))
    P, F = sheet(np.stack(G, 1), .008, out=lambda q: q - V(0, 0, 1.36)); B.add(P, F, coral_color([], 40 + i, SHELL, SHELL_LOW, CORAL_TIP), w_torso)
G = shell(B, (.02, -.118, 1.435), (.100, .088, .066), (.05, -1, .1), 35, rigid("Break2a"), 7, 3, spikes=.12, nu=22, nv=7); crust(B, G, 6, 36, rigid("Break2a"), .015, 0, 6, lambda q: q[0] > .04 and q[1] < -.13)
G = shell(B, HC + V(0, -.004, .012), (.114, .131, .134), (0, -.12, 1), 37, rigid("Head"), 9, 3, spikes=.06, span=.80, nu=30, nv=8, thick=.010); crust(B, G, 7, 38, rigid("Head"), .019, 1, 7, lambda q: q[0] < -.045 and q[1] > -.07)
g = R(39); L = []
for s in (-1, 1): L += thorn(HC + V(s * .055, .0, .112), V(s * .8, -.12, .75), .115, .017) + thorn(HC + V(s * .088, .02, .075), V(s * 1, -.05, .3), .075, .014)
cast(B, L + thorn(HC + V(0, -.04, .125), V(0, -.25, 1), .085, .016), 900, rigid("Break2b"), 39, .006, .008)
for i, (ang, z0, z1, w_, off) in enumerate(((-58, 1.15, .84, 30, .030), (-60, .92, .66, 27, .024), (56, 1.15, .82, 28, .030), (60, .90, .66, 25, .024), (0, 1.14, .92, 15, .034), (-105, 1.14, .84, 24, .026), (105, 1.14, .84, 24, .026))):
    a = np.linspace(-1, 1, 11); G = np.zeros((11, 8, 3))
    for j in range(8): v = j / 7; z = z0 + (z1 - z0) * v * (1 - .22 * a ** 2 * v); G[:, j] = skirt_pt((ang + a * w_ * lerp(.75, 1, math.sin(v * 2.2)) * (1 - .18 * v ** 3)) * D, z, off + .016 * (1 - a ** 2) + .006 * ridge(np.array(v * 3.3 * math.pi)) + .005 * (np.arange(11) % 2))
    P, F = sheet(G, .009, out=lambda q: q - V(0, 0, .9)); B.add(P, F, coral_color([], 50 + i, SHELL, SHELL_LOW, CORAL_TIP), w_skirt)
for i in range(3):
    z = (.545, .40, .27)[i]; a = np.linspace(-1.5, 1.5, 11); f, nn = on_limb(KNEE, ANK, .066, .054); G = []
    for u, o in ((.085, .0), (.06, .014), (.0, .020), (-.06, .012), (-.075, .004)): G.append(np.array([(lambda p: p + nn(p) * o)(f(V(KNEE[0] + .1 * math.sin(q), -.1 * math.cos(q), z + u * (1 - .25 * q * q / 2.2)))) for q in a]))
    P, F = sheet(np.stack(G, 1), .008, out=lambda q: q - V(.1, .05, z)); B.add(P, F, coral_color([], 60 + i, SHELL, SHELL_LOW, CORAL_TIP), rigid("ShinL"))
def on_shell(c, r_, seed, weight, seeds, tris):
    f, nn = on_dome(c, r_); g = R(seed); L = []
    for d, up, ln, rr in seeds: p = f(np.asarray(c) + V(*d) * V(*r_)); L += roots(g, p, nn(p), rr, 4, 2.6) + grow(g, p, V(*up) + nn(p) * .3, ln, rr, 2, lambda q: f(q) + nn(q) * .012, nn, .60, .5, .84, 2, keep=.76, wild=.16)
    rods(B, L, weight, seed)
on_shell((.268, .0, 1.452), (.178, .188, .192), 401, rigid("Break1b"), (((.25, -.8, .55), (.5, 0, .7), .085, .0125), ((.75, -.45, .1), (-.2, 0, -1), .080, .0120)), 1900); on_shell((-.268, .0, 1.452), (.168, .176, .190), 402, rigid("PauldR"), (((-.3, -.8, .4), (-.4, 0, -1), .090, .0125),), 1000)
toecap(B, coral_color([], 64, SHELL, SHELL_LOW, CORAL_TIP))

# C: thin and tall. Antlers over the head, a veil at both sides of the face
C = Shape("ArmourC"); f, nn = on_dome(HC + V(0, 0, -.004), (.101, .120, .131)); crownn = lambda q: V(0, -1, .15)
band = [f(HC + V(.2 * math.sin(q), -.2 * math.cos(q), .085 + .02 * math.cos(q))) for q in np.linspace(-1.7, 1.7, 11)]; L = [(a, b, .008, .008, None, 1) for a, b in zip(band, band[1:])]
def antler(g, s, L, r_, d): return grow(g, f(HC + V(s * .066, -.04, .10)), V(s * .42, -.05, 1), L, r_, d, normal=crownn, spread=.42, twig=.95, taper=.84, steps=4, up=.10, keep=.72, wild=.13)
cast(C, L + antler(R(103), 1, .175, .0115, 2) + grow(R(5), f(HC + V(0, -.1, .1)), V(0, -.25, 1), .06, .007, 1, normal=crownn, up=.1), 2100, rigid("Head"), 101, .0045, .0045)
cast(C, antler(R(107), -1, .175, .0115, 2), 1700, rigid("Break2b"), 102, .0045, .0045)
def twigs(shape, seeds, seed, tris, bone_, s=1, r_=.0085):
    g = R(seed); L = []
    for p, d, ln, dep in seeds: L += grow(g, MIR(p, s), MIR(d, s), ln, r_, dep, normal=lambda q: unit(V(.1 * s, -1, .1)), spread=.42, twig=.8, steps=3, up=.07, keep=.75, wild=.14)
    cast(shape, L, tris, rigid(bone_), seed, .0045, .0045)
for k in "LR": pauldron(C, k, 111, False, 1500, .0089, PC + V(.004, .006, -.006), PR * .92)
twigs(C, (((.175, -.055, 1.625), (.12, -.15, 1), .10, 2),), 120, 900, "Break1a"); twigs(C, (((.215, .02, 1.625), (.22, .05, 1), .12, 2),), 121, 900, "Break1b"); twigs(C, (((.175, -.03, 1.625), (.10, -.1, 1), .085, 1), ((.215, .03, 1.625), (.2, .05, 1), .085, 1)), 122, 800, "PauldR", -1)
cuirass(C, 230); [rag(C, *q) for q in RAGS]; g = R(130); t = on_torso(.030); L = []
for s in (-1, 1): q_ = t(V(s * .035, -.12, 1.20)); L += roots(g, q_, torso_n(q_), .010) + grow(g, t(V(s * .035, -.12, 1.20)), V(s * .35, 0, 1), .085, .0085, 2, t, torso_n, .5, .8, .85, 3, keep=.75)
cast(C, L, 1500, w_torso, 131, .005, .005, 1.2); L = grow(g, t(V(0, -.12, 1.33)), V(.05, 0, 1), .06, .0095, 2, t, torso_n, .7, .8, keep=.7); cast(C, L, 700, rigid("Break2a"), 132, .005, .005)
tongue(C, ((-50, 1.13, .125, .46), (48, 1.13, .125, .42)), 141, 1500, .0098, .024)
bracer(C, "L", 151, 900, .0085); bracer(C, "R", 153, 900, .0066); shin(C, 161, 1400, .0074)
VEIL = lambda seed: (lambda P: srgb("#8d9a97") * (1 + .10 * noise(P * V(1, 1, .3), 22, seed))[:, None] * lerp(.72, 1, ss(1.0, 1.7, P[:, 2]))[:, None])
def w_veil(p): h_ = ss(1.60, 1.76, p[:, 2]); c = ss(1.24, 1.40, p[:, 2]); return {"Head": h_, "Chest": (1 - h_) * c, "Spine": (1 - h_) * (1 - c)}
for i, (a0, a1, zb, off) in enumerate(((1.02, 1.75, 1.08, .010), (1.65, 2.55, 1.16, .016), (2.4, 3.9, 1.02, .010), (3.75, 4.62, 1.18, .016), (4.52, 5.26, 1.12, .010))):
    r = np.random.default_rng(170 + i); nu, nv = 11 if i != 2 else 15, 13; a = np.linspace(a0, a1, nu); Lh = teeth(r, nu, 1.0); ple = np.array([(1 if q % 2 else -1) * r.uniform(.4, 1.1) for q in range(nu)]); G = np.zeros((nu, nv, 3))
    for j in range(nv):
        v = j / (nv - 1); z = 1.885 - (1.885 - zb) * v * (1 - Lh * ss(.3, 1, v)); hz = np.clip((z - HC[2]) / HS, -.14, .142); q = np.array([helm_pt(np.array(x), h_, .014 + off) for x, h_ in zip(a, hz)]); k_ = ss(1.74, 1.50, z)[:, None]; body_ = np.stack([.225 * np.sin(a), .01 - .205 * np.cos(a), z], -1)
        G[:, j] = np.where(z[:, None] > 1.74, q * V(1, 1, 0) + np.stack([0 * z, 0 * z, z], -1), lerp(q * V(1, 1, 0), body_ * V(1, 1, 0), k_) + np.stack([0 * z, 0 * z, z], -1)) + np.stack([np.sin(a), -np.cos(a), 0 * a], -1) * (ple * lerp(.002, .013, v))[:, None]
    P, F = sheet(G, .005, holes(r, nu, nv, 2)); C.add(P, F, VEIL(i), w_veil)

print(f"shapes {time.time() - T0:.1f}s")

# ================================================================ into Blender
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene; scene.render.fps = FPS * 5  # so that 38.4 frames is a whole number
arm = bpy.data.armatures.new("Rig"); rig = bpy.data.objects.new("Rig", arm); scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for n_, (pa, h_, t_) in BONES.items(): e = arm.edit_bones.new(n_); e.head, e.tail = h_, t_; e.parent = arm.edit_bones[pa] if pa else None; e.use_connect = False
bpy.ops.object.mode_set(mode="OBJECT"); REST = {b.name: np.array(b.matrix_local) for b in arm.bones}
def material(name): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1, 1, 1, 1); return m
MATS = {"Body": ["cloth", "helm", "eyes"], "Sword": ["sword"], "ArmourA": ["coral"], "ArmourB": ["coral"], "ArmourC": ["coral"]}; mats = {}
def bake(sh, crease=38):
    P, C, N0 = np.concatenate(sh.P), np.concatenate(sh.C), np.concatenate(sh.N); me = bpy.data.meshes.new(sh.name); me.from_pydata(P, [], sh.F)
    for m in MATS[sh.name]: me.materials.append(mats.setdefault(m, None) or mats.update({m: material(m)}) or mats[m])
    me.polygons.foreach_set("material_index", sh.M); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); O = np.concatenate(sh.O); bm.faces.ensure_lookup_table(); wrong = [f for f in bm.faces if np.dot(sum(O[v.index] for v in f.verts), f.normal) < 0]; bmesh.ops.reverse_faces(bm, faces=wrong); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.shade_smooth(); me.set_sharp_from_angle(angle=rad(crease)); k = len(me.loops); vi = np.empty(k, int); me.loops.foreach_get("vertex_index", vi); cn = np.empty(k * 3); me.corner_normals.foreach_get("vector", cn); cn = cn.reshape(-1, 3); own = np.linalg.norm(N0[vi], axis=1) > .5
    flip = np.sign(np.sum(cn * N0[vi], 1)); cn[own] = N0[vi][own] * np.where(flip[own] == 0, 1, 1)[:, None]; me.normals_split_custom_set(cn.tolist())
    ca = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER"); lin = np.where(C <= .04045, C / 12.92, ((C + .055) / 1.055) ** 2.4); lin = np.clip(C, 0, 1) ** 2.2; ca.data.foreach_set("color", np.c_[lin[vi], np.ones(k)].ravel().astype(np.float32)); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0
    ob = bpy.data.objects.new(sh.name, me); scene.collection.objects.link(ob); ob.parent = rig; groups = {}
    for o, names, A_ in sh.W:
        for j, b in enumerate(names):
            vg = groups.get(b) or groups.setdefault(b, ob.vertex_groups.new(name=b)); w = np.round(A_[:, j], 3)
            for val in np.unique(w[w > 0]): vg.add((np.flatnonzero(w == val) + o).tolist(), float(val), "REPLACE")
    ob.modifiers.new("Rig", "ARMATURE").object = rig; print(f"{sh.name}: {len(me.polygons)} triangles, {len(P)} points"); return ob
objs = [bake(s) for s in (body, sword, A, B, C)]; print(f"meshes {time.time() - T0:.1f}s")

# ================================================================ the poses
def Rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def E3(e): return Rz(rad(e[1])) @ Rx(rad(e[0])) @ Ry(rad(e[2]))  # pitch forward, yaw to his left, lean to his left
def swing(a, b): return np.array(Matrix(np.eye(3).tolist()) if a @ b > 1 - 1e-12 else __import__("mathutils").Vector(a).rotation_difference(__import__("mathutils").Vector(b)).to_matrix())
def mixR(A_, B_, t): return np.array(Matrix(A_.tolist()).to_quaternion().slerp(Matrix(B_.tolist()).to_quaternion(), float(t)).to_matrix())
def sl(a, b, t): a, b = unit(a), unit(b); w = math.acos(np.clip(a @ b, -1, 1)); return a if w < 1e-4 else unit((math.sin((1 - t) * w) * a + math.sin(t * w) * b) / math.sin(w))
def frame(x, y): x = unit(x); y = unit(y - (y @ x) * x); return np.stack([x, y, np.cross(x, y)], 1)
def joint2(a, c, l1, l2, pole):  # where the elbow or the knee goes
    d = c - a; L = min(np.linalg.norm(d), (l1 + l2) * .9985); d = unit(d); x = (l1 ** 2 - l2 ** 2 + L ** 2) / (2 * L); p = pole - (pole @ d) * d; return a + d * x + unit(p) * math.sqrt(max(l1 ** 2 - x ** 2, 0)), a + d * L
BASE = dict(hip=(0, 0, 0), hipR=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), fL=(.125, -.10, 0, 14, 0), fR=(-.12, .08, 0, -18, 0), kL=(.12, -1, 0), kR=(-.12, -1, 0),
            RH=("w", (-.36, -.12, .92), (-.42, -.5, -.75)), LH=("w", (.34, -.03, .90)), eR=(-.55, .8, -.1), eL=(.55, .8, -.1), grip=0, roll=0, curl=0, tilt=.35, drift=0)
def P_(**k): return {**BASE, **k}
def torso(p):
    J = {}; h0 = BONES["Hips"][1]; J["Hips"] = (E3(p["hipR"]), h0 + np.asarray(p["hip"], float))
    for b, pa in (("Spine", "Hips"), ("Chest", "Spine"), ("Neck", "Chest"), ("Head", "Neck")): child(J, b, pa, J[pa][0] @ E3(p[b.lower()]))
    return J
def D(J, b, q): R_, h = J[b]; return h + R_ @ (np.asarray(q, float) - BONES[b][1])
def child(J, b, pa, R_): J[b] = (R_, D(J, pa, BONES[pa and b][1]))
def hands(p, J):
    s = p["RH"]; ch = s[0] == "c"; pos = D(J, "Chest", s[1]) if ch else V(*s[1]); d = unit(V(*s[2])); d = J["Chest"][0] @ d if ch else d; hd = unit(V(*s[3])) if len(s) > 3 else d; l = p["LH"]; return pos, d, hd, D(J, "Chest", l[1]) if l[0] == "c" else V(*l[1])
def mix(a, b, t):
    J = {}; m = {k: tuple(lerp(np.asarray(a[k], float), np.asarray(b[k], float), t)) if np.ndim(a[k]) else lerp(a[k], b[k], t) for k in a if k not in ("RH", "LH")}; T = torso(m); x, y = hands(a, T), hands(b, T); m["H"] = (lerp(x[0], y[0], t), sl(x[1], y[1], t), sl(x[2], y[2], t), lerp(x[3], y[3], t)); return m
TARGET = {}; MISS = {}
def solve(p):
    J = torso(p); pos, d, hd, lpos = p["H"] if "H" in p else hands(p, J)
    def arm_(k, G, h, free):
        s = 1 if k == "L" else -1; s0 = D(J, "Chest", MIR(SH, s)); el = unit(G - s0)[2]; q = J["Chest"][0]; loc = q.T @ unit(G - s0); up = Ry(-s * rad(24) * ss(-.1, .95, loc[2])) @ Rz(s * rad(14) * float(np.clip(-loc[1], -1, 1))); child(J, "Clav" + k, "Chest", q @ up); S = D(J, "Clav" + k, MIR(SH, s)); pole = q @ V(*p["e" + k]); A0 = MIR(ADIR, s); h0 = haft(s); rel = (GRIPL if s > 0 else GRIPR) - WR[k]; f = unit(G - S)
        Rc = J["Clav" + k][0]
        for _ in range(6):
            Rh = frame(h, f) @ frame(h0, A0).T; W = G - Rh @ rel if not free else G - f * .08; E_, W2 = joint2(S, W, ARM, FORE, pole); f = unit(W2 - E_)
        u = unit(E_ - S); Ru = swing(Rc @ A0, u) @ Rc; Rf = swing(Ru @ A0, f) @ Ru
        if free < 1:
            q_ = Matrix((frame(h, f) @ frame(h0, A0).T @ Rf.T).tolist()).to_quaternion(); tw = 2 * math.atan2(np.dot([q_.x, q_.y, q_.z], f), q_.w); tw = (tw + math.pi) % (2 * math.pi) - math.pi; Rh = frame(h, f) @ frame(h0, A0).T; tw *= .55 * (1 - free); Rf = np.array(Matrix.Rotation(tw, 3, f.tolist())) @ Rf; Rh = mixR(Rh, Rf, free) if free else Rh
        else: Rh = Rf
        child(J, "UpArm" + k, "Clav" + k, Ru); child(J, "Fore" + k, "UpArm" + k, Rf); child(J, "Hand" + k, "Fore" + k, Rh); child(J, "Pauld" + k, "Clav" + k, mixR(Rc, Ru, .40))
    arm_("R", pos, hd, 0); child(J, "Blade", "HandR", frame(d, np.array(Matrix.Rotation(rad(p["roll"]), 3, d.tolist())) @ J["HandR"][0] @ wide) @ frame(hx, wide).T); g_ = p["grip"]; gp = J["Blade"][1] - d * .105
    arm_("L", lerp(lpos, gp, g_), hd, 1 - g_); c = lerp(p["curl"], 1, g_); ax = J["HandL"][0] @ hand_basis(1)[2]; cur = lambda deg, R_: np.array(Matrix.Rotation(rad(deg), 3, ax.tolist())) @ R_
    child(J, "FingL", "HandL", cur(48 * c, J["HandL"][0])); child(J, "FingL2", "FingL", cur(100 * c, J["HandL"][0])); child(J, "ThumbL", "HandL", cur(38 * c, J["HandL"][0]))
    for k, s in (("L", 1), ("R", -1)):
        x, y, z, yaw, pit = p["f" + k]; TARGET[k] = V(x, y, z + ANK[2]); H0, K0, A1 = MIR(HIPJ, s), MIR(KNEE, s), MIR(ANK, s); h = D(J, "Hips", H0); pole = V(*p["k" + k]); K_, A2 = joint2(h, V(x, y, z + ANK[2]), np.linalg.norm(K0 - H0), np.linalg.norm(A1 - K0), pole); fw = V(0, -1, 0)
        child(J, "Thigh" + k, "Hips", frame(K_ - h, pole) @ frame(K0 - H0, fw).T); child(J, "Shin" + k, "Thigh" + k, frame(A2 - K_, pole) @ frame(A1 - K0, fw).T); child(J, "Foot" + k, "Shin" + k, Rz(rad(yaw)) @ Rx(rad(pit)))
    for b, pa in (("Break1a", "PauldL"), ("Break1b", "PauldL"), ("Break2a", "Chest"), ("Break2b", "Head")): child(J, b, pa, J[pa][0])
    return J

# cloth that follows: each chain of bones is a string of weights on springs, kept out of the legs and the ground
CH = [(["Skirt%da" % k, "Skirt%db" % k], "Hips") for k in range(NS)] + [(["Cape%d%s" % (i, c) for c in "abcd"], "Chest") for i in range(3)]
class Cloth:
    def __init__(s): s.p = s.v = None
    def step(s, J, p, dt=1 / FPS, sub=4):
        tg = []; an = []
        for names, root in CH:
            R_ = J[root][0]; f = R_ @ V(0, -1, 0); f[2] = 0; Y = frame(unit(f), V(0, 0, 1)) @ frame(V(0, -1, 0), V(0, 0, 1)).T; Rt = mixR(Y, R_, p["tilt"]); a0 = D(J, root, BONES[names[0]][1]); pts = [a0 + Rt @ (BONES[b][2] - BONES[names[0]][1]) + V(0, p["drift"], 0) * (BONES[names[0]][1][2] - BONES[b][2][2]) ** 1.5 for b in names]; an.append((a0, Rt)); tg.append(np.array(pts))
        caps = [(J["Thigh" + k][1], J["Shin" + k][1], .115) for k in "LR"] + [(J["Shin" + k][1], J["Foot" + k][1], .095) for k in "LR"]; tor = [(J["Hips"][1], D(J, "Chest", (0, 0, 1.5)), .15)]
        if s.p is None: s.p = [t.copy() for t in tg]; s.v = [t * 0 for t in tg]
        c0 = D(J, "Hips", (0, 0, 1.06))
        for _ in range(sub):
            h = dt / sub
            for i, (names, root) in enumerate(CH):
                k_ = 90 if root == "Hips" else 55; s.v[i] += ((tg[i] - s.p[i]) * k_ - s.v[i] * 8.5) * h; q = s.p[i] + s.v[i] * h; prev = an[i][0]
                for j, b in enumerate(names):
                    L = np.linalg.norm(BONES[b][2] - BONES[b][1]); x = q[j]
                    for it in range(2):
                        for a, c, r_ in caps + (tor if root == "Chest" else []): ac = c - a; t = np.clip((x - a) @ ac / (ac @ ac), 0, 1); n_ = x - a - ac * t; l_ = np.linalg.norm(n_); x = a + ac * t + n_ / max(l_, 1e-6) * r_ if l_ < r_ else x
                        far = x - tg[i][j]; fl = np.linalg.norm(far); mx = (.13 if root == "Hips" else .11) * (j + 1); x = tg[i][j] + far * min(1, mx / max(fl, 1e-6)) if tg[i][j][2] > .1 else x  # it flies, never over his head
                        x = prev + unit(x - prev) * L
                        if x[2] < .035: dz = np.clip(.035 - prev[2], -L * .999, L); o = x - prev; o[2] = 0; o = o if np.linalg.norm(o) > .02 else (prev - c0) * V(1, 1, 0) + V(0, .02 if root == "Chest" else 0, 0); x = prev + V(0, 0, dz) + unit(o) * math.sqrt(max(L * L - dz * dz, 0))
                    s.v[i][j] = (x - s.p[i][j]) / h * .98; s.p[i][j] = x; prev = x
        for i, (names, root) in enumerate(CH):
            a0, Rt = an[i]; prev, R_ = a0, Rt
            for j, b in enumerate(names): d_ = unit(s.p[i][j] - prev); R_ = swing(Rt @ unit(BONES[b][2] - BONES[b][1]), d_) @ Rt; J[b] = (R_, prev); prev = prev + d_ * np.linalg.norm(BONES[b][2] - BONES[b][1])
        return J
EASE = {"io": lambda t: t * t * (3 - 2 * t), "out": lambda t: 1 - (1 - t) ** 3, "in": lambda t: t ** 2.2, "lin": lambda t: t}
def keyed(keys):
    def f(fr):
        for (f0, a, _), (f1, b, e) in zip(keys, keys[1:]):
            if fr <= f1: return mix(a, b, EASE[e](np.clip((fr - f0) / (f1 - f0), 0, 1)))
        return mix(keys[-1][1], keys[-1][1], 0)
    return f

# --- the poses themselves. World places in metres, angles in degrees (pitch forward, yaw to his left, lean to his left)
IDLE = P_(hip=(.012, 0, -.012), hipR=(0, -3, 1.5), spine=(4, -2, 0), chest=(7, -4, -2), neck=(11, -4, 0), head=(14, -12, -4))
def idle(fr):
    t = fr / 72 * 2 * math.pi; b = math.sin(t); k = dict(IDLE); k["hip"] = (.012 + .008 * math.sin(t), .004 * b, -.014 + .005 * b); k["chest"] = (7 - 2.2 * b, -4, -2); k["neck"] = (11 + 1.6 * b, -4, 0); k["head"] = (14 + 1.5 * math.sin(t - .8), -12 + 2 * math.sin(t), -4); k["LH"] = ("w", (.335 + .004 * b, -.03, .90 + .008 * b)); return mix(k, k, 0)
def ball_foot(yb, pit): v = Rx(rad(pit)) @ V(0, .11, .07); return yb + v[1], v[2] + .025 - ANK[2]
def walk(fr):
    p = (fr / 38.4) % 1; w = 2 * math.pi
    def foot(q):  # on the ground half of the time, carried back at 1.3 m/s
        q %= 1; y0, y1 = -.60, -.60 + 1.04
        if q < .5: s = q / .5; pit = 52 * ss(.62, 1, s) - 16 * ss(.16, 0, s); y, z = ball_foot(lerp(y0, y1, s), max(pit, 0)); return y, z + (.020 * ss(.16, 0, s)), pit
        s = (q - .5) / .5; e = s * s * (3 - 2 * s); pit = lerp(52, -16, ss(.05, .8, s)); y, z = ball_foot(lerp(y1, y0, e), max(pit, 0)); return y, z + .085 * math.sin(math.pi * s) ** 1.2 + .020 * ss(.8, 1, s), pit
    a, b = foot(p), foot(p + .5); c = math.cos(w * p); k = dict(BASE); dip = math.cos(2 * w * p - .25)
    k.update(hip=(.030 * math.sin(w * p), -.02, -.088 - .036 * dip), hipR=(5, -11 * c, 2.5 * math.sin(w * p)), spine=(6, 6 * c, -1.5 * math.sin(w * p)), chest=(9 + 2 * dip, 10 * c, -1.5 * math.sin(w * p)), neck=(10, -3 * c, 0), head=(8 - 3 * dip, -3 * c, 0), fL=(.105, a[0], a[1], 6, a[2]), fR=(-.105, b[0], b[1], -8, b[2]),
             RH=("w", (-.37, .10 - .05 * c, .885 - .012 * dip), (-.62, .42, -.665)), LH=("w", (.33, .03 + .20 * c, .87 + .03 * abs(c))), drift=.10); return mix(k, k, 0)
SEEK = P_(hip=(0, 0, -.05), hipR=(3, 0, 0), spine=(3, 0, 0), chest=(4, 0, 0), neck=(4, 0, 0), head=(2, 0, 0), fL=(.15, -.16, 0, 16, 0), fR=(-.15, .12, 0, -24, 0), RH=("w", (-.40, -.18, 1.00), (-.30, -.86, -.42)), LH=("w", (.40, -.14, 1.04)), curl=.15)
def seek(s): return {**SEEK, "hipR": (3, 5 * s, 0), "spine": (3, 6 * s, 0), "chest": (4, 10 * s, 2 * s), "neck": (3, 14 * s, 0), "head": (1, 30 * s, 6 * s), "RH": ("w", (-.40 + .05 * s, -.18 - .06 * s, 1.0), (-.30 + .25 * s, -.86, -.42))}
LW = P_(hip=(-.05, .05, -.17), hipR=(4, -38, 0), spine=(4, -14, 5), chest=(0, -20, 11), neck=(0, 30, -6), head=(-2, 42, -8), fL=(.20, -.36, 0, 4, 0), fR=(-.30, .30, 0, -62, 0), kR=(-.8, -.8, 0), RH=("w", (-.46, .14, 1.52), (-.84, .36, .40)), LH=("w", (.10, -.33, .93)), eR=(-.2, .9, .3), eL=(.8, .5, -.2), curl=.35)
LW0 = {**LW, "hip": (-.02, .02, -.09), "RH": ("w", (-.44, .0, 1.30), (-.80, .1, -.30)), "hipR": (4, -20, 0)}
LB = P_(hip=(.03, -.20, -.19), hipR=(10, 24, 0), spine=(8, 14, 0), chest=(8, 24, 4), neck=(0, -22, 0), head=(4, -28, 0), fL=(.12, -.56, 0, 4, 0), fR=(-.17, .32, .045, -40, 40), kR=(-.4, -1, 0), RH=("w", (.36, -.66, 1.08), (.84, -.34, -.22)), LH=("w", (.44, .06, 1.10)), eR=(-.6, .2, -.6), eL=(.7, .6, 0), curl=.2)
LB1 = {**LB, "hip": (0, -.08, -.17), "hipR": (8, -8, 0), "chest": (6, 2, 0), "spine": (6, 0, 0), "neck": (0, 0, 0), "head": (4, 2, 0), "RH": ("w", (-.26, -.60, 1.36), (-.42, -.90, .10)), "fL": (.11, -.48, .02, 0, -8)}
HW = P_(hip=(0, .02, -.002), hipR=(-5, 0, 0), spine=(-7, 0, 0), chest=(-9, 8, 5), neck=(8, -4, -3), head=(12, -4, -3), fL=(.11, -.10, 0, 8, 0), fR=(-.12, .10, .06, -20, 38), RH=("w", (-.10, -.04, 2.12), (.88, .38, -.17)), grip=1, roll=0, eR=(-1, -.55, .1), eL=(1, .25, .1))
HW0 = {**HW, "roll": 58, "hip": (0, .03, -.10), "hipR": (6, 0, 0), "chest": (6, 0, 0), "RH": ("w", (-.02, -.42, 1.40), (.45, -.35, .82)), "fR": (-.12, .16, 0, -20, 0)}  # the sword lies over the head and his left shoulder: from 2.3 m her eyes see nothing above 2.55 m, and the light blow is on the other side
HB = P_(hip=(0, -.30, -.36), hipR=(24, 0, 0), spine=(18, 0, 0), chest=(20, 0, 0), neck=(-14, 0, 0), head=(-16, 0, 0), fL=(.14, -.62, 0, 8, 0), fR=(-.15, .20, .07, -16, 48), RH=("w", (0, -.90, .66), (0, -.88, -.47)), grip=1, eR=(-1, .1, 0), eL=(1, .1, 0))
HB1 = {**HW, "roll": 58, "hip": (0, -.06, -.06), "chest": (2, 0, 0), "RH": ("w", (0, -.40, 2.0), (.30, -.42, .85)), "fL": (.12, -.36, .04, 8, -10)}
HB2 = {**HB, "hip": (0, -.22, -.24), "hipR": (16, 0, 0), "RH": ("w", (0, -.86, 1.35), (0, -.98, .20))}
OP = P_(hip=(.0, .17, -.09), hipR=(-13, 4, 2), spine=(-13, 0, 2), chest=(-15, 4, 3), neck=(-8, 0, 0), head=(-18, 8, 6), fL=(.18, -.14, .03, 18, -16), fR=(-.19, .36, 0, -34, 0), RH=("w", (-.66, .26, 1.42), (-.66, .22, -.72)), LH=("w", (.66, .22, 1.40)), eR=(-.3, .4, -.9), eL=(.3, .4, -.9), curl=.0)
OP2 = {**OP, "hip": (.01, .14, -.14), "hipR": (-7, 4, 3), "spine": (-8, 0, 3), "chest": (-9, 4, 4), "head": (-6, 10, 8), "RH": ("w", (-.62, .22, 1.22), (-.52, .10, -.85)), "LH": ("w", (.60, .14, 1.20)), "fL": (.18, -.14, 0, 18, 0)}
KN = P_(hip=(0, .06, -.555), hipR=(6, 0, 0), spine=(14, 0, 0), chest=(16, 0, 0), neck=(20, 0, 0), head=(26, 0, 0), fL=(.14, .47, -.005, 4, 78), fR=(-.14, .47, -.005, -4, 78), kL=(.18, -1, -.9), kR=(-.18, -1, -.9), RH=("w", (0, -.43, .90), (0, -.05, -1), (0, .15, 1)), grip=1, eR=(-1, .3, -.5), eL=(1, .3, -.5), curl=1)
KN0 = {**KN, "hip": (.02, .12, -.30), "hipR": (4, 2, 2), "spine": (10, 0, 2), "chest": (14, 0, 2), "neck": (10, 0, 0), "head": (12, 0, 0), "fL": (.16, .10, .06, 10, 40), "fR": (-.17, .38, .05, -20, 40), "RH": ("w", (-.25, -.25, .98), (-.3, -.2, -.93), (-.1, -.6, .4)), "grip": 0, "LH": ("w", (.42, -.12, .90))}
EN1 = {**KN, "hip": (.05, .06, -.57), "hipR": (6, 0, 14), "spine": (12, 0, 12), "chest": (12, 0, 12), "head": (18, 0, 14), "RH": ("w", (.04, -.44, .80), (-.25, -.10, -.96), (.1, .2, 1)), "grip": 0, "LH": ("w", (.36, -.22, .55)), "curl": .3}
EN = P_(hip=(.26, .10, -.865), hipR=(8, 0, 80), spine=(12, 0, 5), chest=(12, 0, 3), neck=(12, 0, 6), head=(14, 0, 6), fL=(.02, .46, -.03, -20, 80), fR=(-.10, .36, .05, -30, 80), kL=(-.2, -1, .75), kR=(-.2, -1, 1.1), RH=("w", (.50, -.42, .075), (-.45, -.89, -.015), (-.45, -.89, .1)), LH=("w", (.88, -.40, .13)), eR=(0, .2, 1), eL=(0, -.4, -1), curl=.25, tilt=.85)
EN_ = {**EN, "hip": (.16, .08, -.60), "hipR": (8, 0, 46), "RH": ("w", (.30, -.44, .42), (-.40, -.55, -.60), (-.2, -.5, .5)), "LH": ("w", (.66, -.36, .20)), "tilt": .6, "fL": (.08, .46, -.02, -12, 80), "fR": (-.12, .42, .02, -16, 80)}
SP1 = {**KN, "chest": (2, 0, 0), "spine": (4, 0, 0), "neck": (-6, 0, 0), "head": (-24, 0, 4), "hip": (0, .05, -.54)}
SP2 = {**KN, "hip": (.03, .02, -.44), "hipR": (14, 0, 0), "spine": (12, 0, 0), "chest": (10, 0, 0), "neck": (0, 0, 0), "head": (-8, 0, 0), "fL": (.15, -.30, 0, 8, 0), "kL": (.15, -1, .1), "fR": (-.14, .44, .0, -8, 74), "RH": ("w", (-.02, -.46, .96), (0, .0, -1), (0, .15, 1))}
CUP = ("c", (-.045, -.262, 1.315), (.47, -.86, .20), (.96, -.20, .18)); CUPL = ("c", (.050, -.268, 1.270))  # both hands closed round the light she left him, at the breast
SP3 = P_(hip=(.0, .015, -.035), hipR=(2, 0, 0), spine=(7, 0, 0), chest=(11, 0, 0), neck=(15, 0, 0), head=(21, 0, 3), fL=(.095, -.06, 0, 12, 0), fR=(-.095, .06, 0, -12, 0), RH=CUP, LH=CUPL, eR=(-.75, .35, -.9), eL=(.75, .35, -.9), curl=.45)
def calm(fr): b = math.sin(fr / 72 * 2 * math.pi); k = {**SP3, "chest": (11 - 1.8 * b, 0, 0), "neck": (15 + 1.2 * b, 0, 0), "hip": (0, .015, -.036 + .003 * b)}; return mix(k, k, 0)
def carry(fr): k = walk(fr); u = mix(SP3, SP3, 0); T = {**k, "spine": (8, k["spine"][1] * .5, 0), "chest": (12, k["chest"][1] * .35, 0), "neck": (14, 0, 0), "head": (19, 0, 2), "eR": u["eR"], "eL": u["eL"], "curl": .45, "RH": CUP, "LH": CUPL}; del T["H"]; T["H"] = hands(T, torso(T)); return T
YD = P_(hip=(-.01, -.03, -.06), hipR=(6, 0, 0), spine=(9, 0, 0), chest=(10, -6, 0), neck=(10, 0, 0), head=(14, 0, 0), fL=(.12, -.14, 0, 12, 0), fR=(-.12, .10, 0, -18, 0), RH=("w", (-.17, -.44, .97), (0, -.04, -1), (0, -.3, .9)), LH=("w", (.32, -.08, .90)))  # the teacher gives in on his feet: the point goes into the ground
SP25 = {**SP2, "hip": (.04, -.05, -.20), "hipR": (16, 0, 0), "fR": (-.13, .22, .03, -14, 30), "kR": (-.15, -1, 0), "RH": ("w", (-.16, -.36, 1.0), (-.12, -.12, -.98), (-.1, -.3, .8)), "grip": 0, "LH": ("w", (.30, -.28, .86)), "curl": .3}
HWE = {**HW, "chest": (-11, 10, 6), "RH": ("w", (-.10, -.02, 2.125), (.87, .42, -.20))}
def tremble(f, a, f0):  # the strain of a held blow, growing
    def g(fr):
        p = f(fr); w = ss(f0, f0 + 5, fr) * lerp(.6, 1.3, ss(f0, 24, fr)) * (1 - ss(22.5, 24, fr)); n_ = V(math.sin(fr * 2.9), math.sin(fr * 3.7 + 1), math.sin(fr * 2.3 + 2)); h = p["H"]; p["H"] = (h[0] + n_ * a * w, unit(h[1] + n_ * a * 1.6 * w), unit(h[2] + n_ * a * 1.6 * w), h[3]); p["chest"] = tuple(np.asarray(p["chest"]) + n_ * 60 * a * w); return p
    return g
FROM = P_(hip=(0, 0, -.05), hipR=(3, 0, 0), spine=(5, 0, 0), chest=(6, 0, 0), neck=(6, 0, 0), head=(6, 0, 0), RH=("w", (-.38, -.12, .98), (-.30, -.7, -.62)), fL=(.13, -.16, 0, 10, 0), fR=(-.14, .14, 0, -24, 0))
CLIPS = [  # name, frames, loop, pose at a frame, the clip it comes out of
    ("Idle", 72, 1, idle, None), ("Walk", 38.4, 1, walk, None),
    ("Search", 57.6, 1, keyed([(0, seek(-1), ""), (15, seek(-1.08), "io"), (26, seek(1), "io"), (43, seek(1.08), "io"), (57.6, seek(-1), "io")]), None),
    ("LightWind", 24, 0, tremble(keyed([(0, FROM, ""), (4, LW0, "io"), (8.4, LW, "out"), (24, {**LW, "hip": (-.055, .065, -.185)}, "lin")]), .0045, 9), None),
    ("LightBlow", 9.6, 0, keyed([(0, {**LW, "hip": (-.055, .065, -.185)}, ""), (1.3, LB1, "in"), (2.6, LB, "lin"), (9.6, {**LB, "hip": (.035, -.215, -.205), "RH": ("w", (.38, -.62, 1.02), (.82, -.28, -.36))}, "out")]), "LightWind"),
    ("HeavyWind", 24, 0, tremble(keyed([(0, FROM, ""), (4, HW0, "io"), (8.4, HW, "out"), (24, HWE, "lin")]), .0040, 9), None),
    ("HeavyBlow", 12, 0, keyed([(0, HWE, ""), (1, HB1, "in"), (2, HB2, "lin"), (3, HB, "lin"), (12, {**HB, "hip": (0, -.29, -.38), "head": (-10, 0, 0)}, "out")]), "HeavyWind"),
    ("Open", 28.8, 0, keyed([(0, LB1, ""), (2.6, OP, "out"), (9, {**OP, "hip": (0, .20, -.10), "head": (-22, 8, 6)}, "out"), (28.8, OP2, "io")]), None),
    ("Kneel", 24, 0, keyed([(0, OP2, ""), (7, KN0, "io"), (12, {**KN, "hip": (0, .06, -.575), "chest": (24, 0, 0)}, "in"), (17, KN, "io"), (24, {**KN, "chest": (18, 0, 0), "head": (29, 0, 0)}, "io")]), "Open"),
    ("End", 38.4, 0, keyed([(0, {**KN, "chest": (18, 0, 0), "head": (29, 0, 0)}, ""), (11, EN1, "io"), (16, EN_, "in"), (20, EN, "lin"), (23, {**EN, "chest": (12, 0, -2), "head": (14, 0, 1)}, "out"), (27, EN, "io"), (38.4, EN, "lin")]), "Kneel"),
    ("Spared", 57.6, 0, keyed([(0, {**KN, "chest": (18, 0, 0), "head": (29, 0, 0)}, ""), (14, SP1, "io"), (25, SP1, "lin"), (36, SP2, "io"), (44, SP25, "io"), (55, SP3, "io"), (57.6, SP3, "lin")]), "Kneel"),  # he lets go of the sword at frame 36: RELEASE in src/view/drowned.js
    ("Yield", 28.8, 0, keyed([(0, FROM, ""), (10, YD, "io"), (14, YD, "lin"), (28.8, SP3, "io")]), None), ("Calm", 72, 1, calm, None), ("Carry", 38.4, 1, carry, None),
]
PARENT = {n_: b[0] for n_, b in BONES.items()}; order = list(BONES); cloth_after = {}; low = {}
def D4(J, b): R_, h = J[b]; M_ = np.eye(4); M_[:3, :3] = R_; M_[:3, 3] = h - R_ @ BONES[b][1]; return M_
rig.animation_data_create()
import copy
for name, length, loop, fn, after in CLIPS:
    cl = copy.deepcopy(cloth_after[after]) if after else Cloth(); n = math.ceil(length - 1e-6); times = [min(i, length) for i in range(n + 1)]
    if not after:
        for i in range(30): p = fn(0); cl.step(solve(p), p)
    if loop:
        for _ in range(2):
            for t in times[:-1]: p = fn(t); cl.step(solve(p), p)
    poses = []
    for i, t in enumerate(times): p = fn(t); J = solve(p); MISS[name] = max(MISS.get(name, 0), *(round(float(np.linalg.norm(J["Foot" + k][1] - TARGET[k])), 3) for k in "LR")); poses.append(cl.step(J, p, max(1e-3, (times[i] - times[i - 1]) / FPS) if i else (1 / FPS if loop else 1e-4)))
    if loop: poses[-1] = poses[0]
    cloth_after[name] = cl; low[name] = min((round(float(D(J, b, BONES[b][1])[2]), 3), b) for J in poses for b in ("ShinL", "ShinR", "Head", "HandL", "HandR")); act = bpy.data.actions.new(name); act.use_fake_user = True; slot = act.slots.new(id_type="OBJECT", name="Rig"); bag = act.layers.new("L").strips.new(type="KEYFRAME").channelbag(slot, ensure=True); act.frame_start, act.frame_end = 0, round(length * 5)
    for b in order:
        R0 = REST[b]; Ri = np.linalg.inv(R0); Q = []; T = []
        for J in poses:
            M_ = Ri @ (np.linalg.inv(D4(J, PARENT[b])) if PARENT[b] else np.eye(4)) @ D4(J, b) @ R0; q = np.array(Matrix(M_.tolist()).to_quaternion()); q = -q if Q and q @ Q[-1] < 0 else q; Q.append(q); T.append(M_[:3, 3])
        T = np.array(T); assert b == "Hips" or np.abs(T).max() < 2e-3, (name, b, np.abs(T).max())
        for path, vals in ((("rotation_quaternion", np.array(Q)),) + ((("location", T),) if b == "Hips" else ())):
            for i in range(vals.shape[1]):
                fc = bag.fcurves.new(f'pose.bones["{b}"].{path}', index=i); fc.keyframe_points.add(len(times)); fc.keyframe_points.foreach_set("co", np.c_[np.round(np.array(times) * 5), vals[:, i]].ravel()); fc.keyframe_points.foreach_set("interpolation", [1] * len(times)); fc.update()
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 0, act); st.name = name; tr.mute = True
    try: st.action_slot = slot
    except Exception as e: print("slot", e)
print("lowest joint", low); print("foot off its place", MISS); print(f"clips {time.time() - T0:.1f}s, {len(BONES)} bones")
for o in bpy.context.selected_objects: o.select_set(False)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=False, export_optimize_animation_size=False, export_vertex_color="ACTIVE", export_all_influences=False, export_influence_nb=4, export_texcoords=False, export_tangents=False, export_apply=False, export_rest_position_armature=True, export_def_bones=False, export_skins=True, export_morph=False)

def slim(path):
    """Weights, colours, normals and turns in small numbers; no scales and no still translations. A third of the size."""
    import json, struct
    b = open(path, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; T_ = {5126: "<f4", 5123: "<u2", 5125: "<u4", 5121: "u1"}; K = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}; data = []; keep = set()
    def get(i): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; k = K[a["type"]]; return np.frombuffer(B, T_[a["componentType"]], a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    A_ = {}
    def small(i, x, ct, norm=False, ty=None): a = j["accessors"][i]; a["componentType"] = ct; a["type"] = ty or a["type"]; (a.update(normalized=True) if norm else a.pop("normalized", None)); a.pop("min", None) if norm else 0; a.pop("max", None) if norm else 0; A_[i] = x
    for m in j["meshes"]:
        for p in m["primitives"]:
            at_ = p["attributes"]; w = get(at_["WEIGHTS_0"]); q = np.floor(w / w.sum(1, keepdims=True) * 255 + .5).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); small(at_["WEIGHTS_0"], q.astype("u1"), 5121, True); c = get(at_["COLOR_0"]); small(at_["COLOR_0"], np.round(c / 65535 * 255).astype("u1"), 5121, True); N_ = np.round(get(at_["NORMAL"]) * 127).astype("i1"); small(at_["NORMAL"], np.c_[N_, 0 * N_[:, :1]].astype("i1"), 5120, True)
    def thin(i, x): k = sorted({*range(0, len(x), 5), len(x) - 1}); j["accessors"][i]["count"] = len(k); return x[k]  # Blender writes every fifth of a frame: keep the 24 a second
    for a in j["animations"]:
        ch = []
        for c in a["channels"]:
            s_ = a["samplers"][c["sampler"]]; path_ = c["target"]["path"]
            if s_["output"] in A_: ch.append(c)  # two clips that share the legs share the numbers
            elif path_ == "rotation": small(s_["output"], np.round(thin(s_["output"], get(s_["output"])) * 32767).astype("<i2"), 5122, True); ch.append(c)
            elif path_ == "translation" and j["nodes"][c["target"]["node"]]["name"] == "Hips": A_[s_["output"]] = thin(s_["output"], get(s_["output"])); ch.append(c)
        for i in {a["samplers"][c["sampler"]]["input"] for c in ch}:
            if i not in A_: A_[i] = thin(i, get(i))
        used = sorted({c["sampler"] for c in ch}); a["samplers"], a["channels"] = [a["samplers"][i] for i in used], [{**c, "sampler": used.index(c["sampler"])} for c in ch]
    live = sorted({i for m in j["meshes"] for p in m["primitives"] for i in [*p["attributes"].values(), p["indices"]]} | {x for a in j["animations"] for s_ in a["samplers"] for x in (s_["input"], s_["output"])} | {s_["inverseBindMatrices"] for s_ in j["skins"]}); new = {i: k for k, i in enumerate(live)}; views = []; blob_ = b""; acc = []
    for i in live:
        raw = (A_[i] if i in A_ else get(i)); a = dict(j["accessors"][i]); a["bufferView"] = len(views); a.pop("byteOffset", None); v = {"buffer": 0, "byteOffset": len(blob_), "byteLength": raw.nbytes}; stride = raw.nbytes // len(raw); isv = any(i in p["attributes"].values() for m in j["meshes"] for p in m["primitives"])
        if isv: v.update(target=34962, byteStride=stride)
        views.append(v); acc.append(a); blob_ += raw.tobytes(); blob_ += b"\0" * (-len(blob_) % 4)
    for m in j["meshes"]:
        for p in m["primitives"]: p["attributes"] = {k: new[i] for k, i in p["attributes"].items()}; p["indices"] = new[p["indices"]]
    for a in j["animations"]:
        for s_ in a["samplers"]: s_["input"], s_["output"] = new[s_["input"]], new[s_["output"]]
    for s_ in j["skins"]: s_["inverseBindMatrices"] = new[s_["inverseBindMatrices"]]
    j.update(accessors=acc, bufferViews=views, buffers=[{"byteLength": len(blob_)}], extensionsUsed=["KHR_mesh_quantization"], extensionsRequired=["KHR_mesh_quantization"]); t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
    open(path, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(t) + len(blob_)) + struct.pack("<I4s", len(t), b"JSON") + t + struct.pack("<I4s", len(blob_), b"BIN\0") + blob_); return 28 + len(t) + len(blob_)
size = slim(OUT); print(f"done {time.time() - T0:.1f}s, {size / 1e6:.2f} MB")

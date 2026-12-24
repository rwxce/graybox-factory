# The hands, the lantern and the blade, drawn from nothing.
#   Blender --background --python-exit-code 1 --python models/hands.build.py -- src/assets/models/hands.glb
#   and the same with  -- src/assets/models/hands-lite.glb --lite  for phones: run both after a change.
#
# All is placed in the space of the style picture's camera (design/references/hands/parts.md): P(px, py, d) is the pixel of the
# picture at d metres from the eye. x right, y up, z towards us; it is turned to Blender's axes only when a mesh is written.
# Hands are a distance field (bones with flat sides, blended at knuckles and webs), then a mesh with the field's own normals.
# Creases, folds, rust and drops are thin flat pieces laid on the surface, as a pen would.
import bpy, sys, math, random
import numpy as np
import openvdb
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

OUT = sys.argv[sys.argv.index("--") + 1]
LITE = "--lite" in sys.argv                                 # for phones: the same drawing with about a quarter of the triangles
def few(full, lite): return lite if LITE else full
FOCAL, CX, CY = 1090.0, 836.0, 470.5
rng = random.Random(13)
V = lambda *a: np.array(a, float)
def P(px, py, d): return V((px - CX) / FOCAL * d, (CY - py) / FOCAL * d, -d)
def Lp(x, y, d): return P(x / 2, 380 + y / 2, d)          # pixels of an enlargement of the left hand
def Rp(x, y, d): return P(1072 + x / 2, 461 + y / 2, d)   # and of the right one
def unit(v): return v / (np.linalg.norm(v) + 1e-12)
def mixv(a, b, t): return a + (b - a) * t
def lin(h, k=1.0): return tuple(min(1, (int(h[i:i + 2], 16) / 255 * k)) ** 2.2 for i in (1, 3, 5)) + (1.0,)
def smooth(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)

SKIN, SKIN_RED, SKIN_DARK = "#c28c68", "#c08360", "#8c5a45"
CLOTH, CLOTH_DARK, CLOTH_PALE = "#352d28", "#0c1015", "#857c70"
RED, RED_DARK = "#982a38", "#4d1420"
IRON, RUST, IRON_DARK, BRASS = "#372b26", "#6d422a", "#1b1517", "#66472c"
STEEL, STEEL_DARK, STEEL_EDGE = "#6e635d", "#3b3231", "#a59a8d"
LEATHER, CORAL, LINE, WET = "#38291f", "#d9cdb4", "#1c1011", "#f0dcc4"

# ------------------------------------------------------------------ meshes
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS, PIECES = {}, []
def material(name):
    if name not in MATS:
        m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1, 1, 1, 1); MATS[name] = m
    return MATS[name]

class Mesh:
    """Points in camera space, faces, a colour for each point; normals only when we know better than Blender."""
    def __init__(s): s.v, s.f, s.c, s.n = [], [], [], []
    def add(s, v, f, c, n=None):
        o = len(s.v); s.v += [np.asarray(p, float) for p in v]; s.f += [tuple(i + o for i in q) for q in f]
        s.c += list(c) if isinstance(c, list) else [c] * len(v); s.n += list(n) if n is not None else [None] * len(v); return s
    def solid(s, at, face=None):
        """Turns the faces added since `at` outwards, or all towards `face`."""
        F = s.f[at:]; c = np.mean([s.v[i] for q in F for i in q], 0); vol = 0
        for q in F:
            for k in range(1, len(q) - 1): a, b, d = s.v[q[0]], s.v[q[k]], s.v[q[k + 1]]; x = np.cross(b - a, d - a); vol += np.dot(x, face) if face is not None else np.dot(x, (a + b + d) / 3 - c)
        if vol < 0: s.f[at:] = [q[::-1] for q in F]
        return s
    def tree(s): return BVHTree.FromPolygons([tuple(p) for p in s.v], s.f)

NODES = {}
def node(name, at, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); NODES[name] = (e, np.asarray(at, float))
    base = NODES[parent][1] if parent else V(0, 0, 0)
    if parent: e.parent = NODES[parent][0]
    d = NODES[name][1] - base; e.location = (d[0], -d[2], d[1]); return e

def drawn(p):
    """A round thing to one side of the eye looks tilted; a painter draws it level. The lantern leans towards the eye to look so."""
    return V(p[0] + LEAN * (p[2] + .5), p[1], p[2])
LEAN = (CX - 467) / FOCAL

def write(m, where, mat, sharp=35):
    e, at = NODES[where]
    if where in ("Lantern", "Cover") or where[:5] == "Ember": m.v = [drawn(p) for p in m.v]
    me = bpy.data.meshes.new(f"{where}_{mat}")
    me.from_pydata([(p[0] - at[0], -(p[2] - at[2]), p[1] - at[1]) for p in m.v], [], m.f); me.validate(clean_customdata=False)
    a = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.array(m.c, np.float32).ravel()); me.color_attributes.active_color = a
    me.materials.append(material(mat)); me.shade_smooth()
    if any(n is not None for n in m.n):
        for i, n in enumerate(m.n):
            if n is None: q = me.vertices[i].normal; m.n[i] = V(q[0], q[2], -q[1])
        me.normals_split_custom_set_from_vertices([(n[0], -n[2], n[1]) for n in m.n])
    else: me.set_sharp_from_angle(angle=math.radians(sharp))
    o = bpy.data.objects.new(f"{where}_{mat}", me); bpy.context.collection.objects.link(o); o.parent = e
    me.calc_loop_triangles(); PIECES.append((where, mat, len(me.loop_triangles))); return o

def frames(path, up=None, closed=False):
    n = len(path); T = [unit((path[(i + 1) % n] if closed or i < n - 1 else path[i]) - (path[i - 1] if closed or i else path[i])) for i in range(n)]
    u = unit(np.cross(T[0], up if up is not None else (V(0, 1, 0) if abs(T[0][1]) < .9 else V(1, 0, 0)))); out = []
    for t in T: u = unit(u - t * np.dot(u, t)); out.append((t, u, np.cross(t, u)))
    return out

def sweep(m, path, section, color, up=None, closed=False, cap=True):
    """section(i, frac) -> list of (a, b): the outline round the path, in metres."""
    F = frames(path, up, closed); n = len(path); vs, cs = [], []; s = 0
    for i, (p, (t, u, w)) in enumerate(zip(path, F)):
        ring = section(i, i / max(1, n - 1)); s = len(ring); vs += [p + u * a + w * b for a, b in ring]; cs += [color(i, j) if callable(color) else color for j in range(s)]
    f = [(i * s + j, i * s + (j + 1) % s, ((i + 1) % n) * s + (j + 1) % s, ((i + 1) % n) * s + j) for i in range(n if closed else n - 1) for j in range(s)]
    if cap and not closed: f += [tuple(reversed(range(s))), tuple((n - 1) * s + j for j in range(s))]
    k = len(m.f); return m.add(vs, f, cs).solid(k)
def circle(r, k=10, squash=1):
    k = few(k, max(5, round(k * .6))); return [(r * math.cos(a * 2 * math.pi / k), r * squash * math.sin(a * 2 * math.pi / k)) for a in range(k)]
def tube(m, path, r, color, k=8, **o): return sweep(m, path, lambda i, t: circle(r(t) if callable(r) else r, k), color, **o)

def lathe(m, at, axis, profile, color, k=32, arc=(0, 2 * math.pi), jitter=0, face=None):
    """profile: (radius, height along the axis)."""
    k = few(k, max(6, round(k * .55)))
    axis = unit(axis); u = unit(np.cross(axis, V(0, 0, 1) if abs(axis[2]) < .9 else V(1, 0, 0))); w = np.cross(axis, u); full = arc[1] - arc[0] > 6.28; n = k if full else k + 1; vs, cs = [], []
    for a in range(n):
        q = arc[0] + (arc[1] - arc[0]) * a / k; d = u * math.cos(q) + w * math.sin(q); wob = 1 + jitter * (rng.random() - .5)
        for i, (r, h) in enumerate(profile): vs.append(at + d * r * wob + axis * h); cs.append(color[i] if isinstance(color, list) else color)
    s, at0 = len(profile), len(m.f)
    return m.add(vs, [(a * s + i, a * s + i + 1, ((a + 1) % n) * s + i + 1, ((a + 1) % n) * s + i) for a in range(k) for i in range(s - 1)], cs).solid(at0, face)

def box(m, c, x, y, z, color, bevel=.0006):
    """x, y, z: half sides as vectors; corners cut so the light catches them."""
    X, Y, Z = (np.linalg.norm(q) for q in (x, y, z)); ux, uy, uz = unit(x), unit(y), unit(z); vs, b = [], bevel
    ring = [(X - b, -Y), (X, -Y + b), (X, Y - b), (X - b, Y), (-X + b, Y), (-X, Y - b), (-X, -Y + b), (-X + b, -Y)]
    for h in (-Z, Z): vs += [c + ux * a + uy * q + uz * h for a, q in ring]
    f = [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)] + [tuple(reversed(range(8))), tuple(range(8, 16))]
    k = len(m.f); return m.add(vs, f, color).solid(k)

# ------------------------------------------------------------------ the pen: thin pieces lying on a surface
LIFT = .00035
def onto(tree, p, eye=True):
    """Where the picture's ray through p meets the surface, or the nearest point."""
    if eye:
        h = tree.ray_cast((0, 0, 0), tuple(unit(p)))
        if h[0] is None: return None
        q, n = V(*h[0]), V(*h[1]); return q, (n if np.dot(n, p) < 0 else -n)
    h = tree.find_nearest(tuple(p)); return V(*h[0]), V(*h[1])

def curve(pts, n):
    pts = [np.asarray(p, float) for p in pts]; pts = [2 * pts[0] - pts[1]] + pts + [2 * pts[-1] - pts[-2]]; out = []; s = len(pts) - 3
    for i in range(n):
        t = i / (n - 1) * s; k = min(s - 1, int(t)); t -= k; a, b, c, d = pts[k:k + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out

def stroke(m, tree, pts, width, color=LINE, eye=True, n=None, taper=(0, 0), lift=LIFT):
    """A line that swells in the middle and dies at the ends. taper: how wide each end stays, 0 to 1."""
    n = few(n or max(6, len(pts) * 4), max(5, (n or len(pts) * 4) // 2)); hits = [onto(tree, p, eye) for p in curve(pts, n)]; run = []
    def flush():
        if len(run) < 3: run.clear(); return
        vs, ns = [], []
        for i, (q, nn) in enumerate(run):
            t = i / (len(run) - 1); w = width * .5 * max(.06, min(1, (taper[0] + (1 - taper[0]) * math.sin(min(1, t * 2.4) * math.pi / 2)) * (taper[1] + (1 - taper[1]) * math.sin(min(1, (1 - t) * 2.4) * math.pi / 2))))
            d = unit(run[min(i + 1, len(run) - 1)][0] - run[max(i - 1, 0)][0]); s = unit(np.cross(nn, d)); vs += [q + s * w + nn * lift, q - s * w + nn * lift]; ns += [nn, nn]
        m.add(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(run) - 1)], lin(color), ns); run.clear()
    for h in hits:
        if h is None or (run and np.linalg.norm(h[0] - run[-1][0]) > .02): flush()
        if h is not None: run.append(h)
    flush()

def patch(m, tree, pts, color, step=.006, rounded=3, eye=True, plane=None, lift=LIFT):
    step *= few(1, 2)
    """A flat painted shape: an outline seen by the picture's camera (or on a plane: origin, u, w), filled and laid on the surface."""
    pts = [np.asarray(p, float) for p in pts]; k = len(pts); ring = []
    tip = [i for i in range(k) if np.dot(unit(pts[i - 1] - pts[i]), unit(pts[(i + 1) % k] - pts[i])) > -.25] or [0]     # tips stay sharp, the rest flows
    for a, b in zip(tip, tip[1:] + [tip[0] + k]): run = [pts[i % k] for i in range(a, b + 1)]; ring += curve(run, (b - a) * rounded + 1)[:-1]
    flat = (lambda p: (p[0] / -p[2], p[1] / -p[2])) if plane is None else (lambda p: (np.dot(p - plane[0], plane[1]), np.dot(p - plane[0], plane[2])))
    two = [Vector(flat(p)) for p in ring]; dist = -np.mean([p[2] for p in ring]) if plane is None else 1; g = step / dist
    xs, ys = [p.x for p in two], [p.y for p in two]; inner = []
    y = min(ys) + g * .5
    while y < max(ys):
        x = min(xs) + g * .5
        while x < max(xs):
            c = False
            for i in range(len(two)):
                a, b = two[i], two[i - 1]
                if (a.y > y) != (b.y > y) and x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x: c = not c
            if c and min((q.x - x) ** 2 + (q.y - y) ** 2 for q in two) > (g * .4) ** 2: inner.append(Vector((x, y)))
            x += g
        y += g
    v2, _, tris, *_ = delaunay_2d_cdt(two + inner, [], [list(range(len(two)))], 1, 1e-7); vs, ns, ok = [], [], []
    for p in v2:
        q = V(p.x, p.y, -1) * dist if plane is None else plane[0] + plane[1] * p.x + plane[2] * p.y
        h = onto(tree, q, eye); ok.append(h is not None); h = h or (q, V(0, 0, 1)); vs.append(h[0] + h[1] * lift); ns.append(h[1])
    f = [t for t in tris if all(ok[i] for i in t) and max(np.linalg.norm(vs[t[i]] - vs[t[i - 1]]) for i in range(3)) < step * 4]
    f = [t if np.dot(np.cross(vs[t[1]] - vs[t[0]], vs[t[2]] - vs[t[0]]), ns[t[0]]) > 0 else t[::-1] for t in f]
    if f: m.add(vs, f, lin(color) if isinstance(color, str) else color, ns)

def blot(m, tree, at, n, size, color, long=1.0, along=None, k=9, lift=LIFT):
    if LITE:
        if rng.random() < .45: return
        k, size = 6, size * 1.25
    """Rust, a pit, a scuff: an uneven flat spot."""
    u = unit(np.cross(n, V(0, 1, 0) if abs(n[1]) < .9 else V(1, 0, 0))) if along is None else unit(along - n * np.dot(along, n)); w = np.cross(n, u); ph = rng.random() * 6.28; ring = []
    for i in range(k): a = i / k * 6.283; r = size * (.42 + .8 * rng.random()); ring.append(at + u * math.cos(a) * r * long + w * math.sin(a) * r)
    vs, ns = [], []
    for p in [at] + ring: q, nn = onto(tree, p, False); nn = nn if np.dot(nn, n) > 0 else -nn; vs.append(q + nn * lift); ns.append(nn)
    m.add(vs, [(0, 1 + i, 1 + (i + 1) % k) for i in range(k)], lin(color), ns)

def drop(m, tree, at, size, trail=None, eye=True):
    """Water on skin as anime draws it: a dark ring open on one side, a pale heart, a thread behind."""
    h = onto(tree, at, eye)
    if not h: return
    q, n = h; u = unit(np.cross(V(0, 1, 0), n)); w = np.cross(n, u)
    for r, c, up in ((1, "#7c4c3a", 1), (.74, "#e2b592", 1.5), (.34, WET, 2)):
        ring = [q + (u * math.cos(a) * .72 + w * (math.sin(a) + (.55 if 1.2 < a < 1.9 else 0) + (.15 if r < .5 else 0))) * size * r for a in [i * 6.283 / few(12, 8) for i in range(few(12, 8))]]
        pts = [onto(tree, p, False) for p in ring]; m.add([p[0] + n * LIFT * up for p in pts], [tuple(range(few(12, 8)))], lin(c), [n] * few(12, 8))
    if trail: stroke(m, tree, trail, size * .55, "#f0cfae", eye, taper=(0, .4))

# ------------------------------------------------------------------ flesh: a distance field
class Flesh:
    def __init__(s, lo, hi, h=.00085):
        s.h, s.lo = h, np.asarray(lo); s.dim = np.ceil((np.asarray(hi) - s.lo) / h).astype(int) + 1; s.ax = [(s.lo[i] + np.arange(s.dim[i]) * h).astype(np.float32) for i in range(3)]
    def empty(s): return np.full(s.dim, .02, np.float32)
    def local(s, pts, pad):
        a = np.maximum(0, ((np.min(pts, 0) - pad - s.lo) / s.h).astype(int)); b = np.minimum(s.dim, ((np.max(pts, 0) + pad - s.lo) / s.h).astype(int) + 2); sl = tuple(slice(i, max(i + 1, j)) for i, j in zip(a, b))
        return sl, s.ax[0][sl[0]][:, None, None], s.ax[1][sl[1]][None, :, None], s.ax[2][sl[2]][None, None, :]
    @staticmethod
    def blend(a, b, k):
        q = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - q * q * k * .25
    def bone(s, F, a, b, up, A, B, k, round_=.8):
        """From a to b; A, B = (half width, half thickness) at each end; up is the back of the hand's side. Flat faces, soft corners."""
        a, b = np.asarray(a, float), np.asarray(b, float); t = unit(b - a); L = np.linalg.norm(b - a); v = unit(up - t * np.dot(up, t)); u = np.cross(t, v); sl, X, Y, Z = s.local([a, b], max(*A, *B) + .014)
        X, Y, Z = X - a[0], Y - a[1], Z - a[2]; al = X * t[0] + Y * t[1] + Z * t[2]; f = np.clip(al / L, 0, 1); w = A[0] + (B[0] - A[0]) * f; h = A[1] + (B[1] - A[1]) * f; r = np.minimum(w, h) * round_
        qx = np.abs(X * u[0] + Y * u[1] + Z * u[2]) - (w - r); qy = np.abs(X * v[0] + Y * v[1] + Z * v[2]) - (h - r); qz = np.maximum(-al, al - L)
        d = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - r; F[sl] = s.blend(F[sl], d, k)
    def lump(s, F, c, r, k, axes=None, cut=False):
        """An egg: r = three radii along axes (columns)."""
        r = np.asarray(r if hasattr(r, "__len__") else (r, r, r), float); A = np.eye(3) if axes is None else np.array(axes); sl, X, Y, Z = s.local([c], r.max() + .014); X, Y, Z = X - c[0], Y - c[1], Z - c[2]
        q = [(X * A[i][0] + Y * A[i][1] + Z * A[i][2]) for i in range(3)]; k0 = np.sqrt(sum((q[i] / r[i]) ** 2 for i in range(3))); k1 = np.sqrt(sum((q[i] / r[i] ** 2) ** 2 for i in range(3))) + 1e-9; d = k0 * (k0 - 1) / k1
        F[sl] = -s.blend(-F[sl], d, k) if cut else s.blend(F[sl], d, k)
    def finger(s, pts, lateral, size, k=.0035, knuckle=1.0):
        """pts: knuckle, middle joint, last joint, tip. Round pads on the palm's side, bony joints on the back."""
        F = s.empty(); up = []
        for i in range(3): up.append(unit(np.cross(lateral, unit(pts[i + 1] - pts[i]))))
        w = size
        s.bone(F, pts[0], pts[1], up[0], (w * 1.02, w * 1.0), (w * .92, w * .90), k); s.bone(F, pts[1], pts[2], up[1], (w * .92, w * .86), (w * .82, w * .76), k)
        tip = pts[3] - unit(pts[3] - pts[2]) * w * .7; s.bone(F, pts[2], tip, up[2], (w * .83, w * .74), (w * .68, w * .56), k)
        for i, g in ((1, 1.0), (2, .84)): o = unit(up[i - 1] + up[i]); s.lump(F, pts[i] + o * w * .22 * knuckle, (w * .86 * g, w * .84 * g, w * .9 * g), .004, (unit(lateral), o, unit(np.cross(lateral, o))))
        for a, b, i in ((0, 1, 0), (1, 2, 1)): s.lump(F, mixv(pts[a], pts[b], .5) - up[i] * w * .35, (w * .78, w * .7, np.linalg.norm(pts[b] - pts[a]) * .36), .004, (unit(lateral), up[i], unit(pts[b] - pts[a])))
        s.lump(F, mixv(pts[2], tip, .75) - up[2] * w * .22, (w * .7, w * .6, w * .85), .003, (unit(lateral), up[2], unit(pts[3] - pts[2])))
        return F
    def mesh(s, F, target, paint):
        F = F.copy()
        for ax in range(3): F[1:-1, 1:-1, 1:-1] = (F[1:-1, 1:-1, 1:-1] * 2 + np.roll(F, 1, ax)[1:-1, 1:-1, 1:-1] + np.roll(F, -1, ax)[1:-1, 1:-1, 1:-1]) / 4
        g = openvdb.FloatGrid(.02); g.copyFromArray(F); v, t, q = g.convertToPolygons(0.0, 0.0); f = [tuple(int(i) for i in r) for r in list(t) + list(q)]
        me = bpy.data.meshes.new("raw"); me.from_pydata((v * s.h).tolist(), [], f); o = bpy.data.objects.new("raw", me); bpy.context.collection.objects.link(o)
        md = o.modifiers.new("d", "DECIMATE"); md.ratio = min(1, few(target, target * .18) / (len(me.polygons) * 2)); md.use_collapse_triangulate = True
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); pts = np.array([x.co for x in e.vertices]) / s.h; tris = [tuple(p.vertices) for p in e.polygons]; bpy.data.objects.remove(o)
        G = np.stack([np.zeros_like(F)] * 3, -1)
        for ax in range(3): G[..., ax] = np.gradient(F, axis=ax)
        i = np.clip(np.floor(pts).astype(int), 0, s.dim - 2); fr = pts - i; N = np.zeros_like(pts)
        for c in range(8): o3 = np.array([c & 1, c >> 1 & 1, c >> 2]); wt = np.prod(np.where(o3, fr, 1 - fr), 1); j = i + o3; N += G[j[:, 0], j[:, 1], j[:, 2]] * wt[:, None]
        N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; W = pts * s.h + s.lo; a, b, c = (W[[t[k] for t in tris]] for k in range(3)); out = (np.cross(b - a, c - a) * N[[t[0] for t in tris]]).sum() > 0
        return Mesh().add(list(W), [t if out else t[::-1] for t in tris], [paint(p, n) for p, n in zip(W, N)], list(N))

def blush(spots):
    a, b = np.array(lin(SKIN)), np.array(lin(SKIN_RED))
    def f(p, n):
        k = 0
        for c, r in spots: k = max(k, smooth(1.4 - np.linalg.norm(p - c) / r))
        return tuple(a + (b - a) * k)
    return f

# ================================================================== the left arm
WL = P(285, 545, .465)
node("ArmL", WL)
f = Flesh(P(150, 720, .47) + V(-.005, -.005, 0) + V(0, 0, -.135), P(515, 370, .47) + V(.02, .012, .05))
MCP = [P(418, 410, .510), P(374, 410, .518), P(339, 425, .518), P(315, 448, .510)]   # index to little finger
back = unit(V(-.16, .22, 1)); elbow = P(150, 745, .435)
palm = f.empty()
f.bone(palm, elbow, WL, back, (.028, .024), (.0245, .0175), .01, .95)
for q, off in zip(MCP, (.011, .004, -.004, -.0115)):
    side = unit(np.cross(unit(MCP[1] - WL), back)); f.bone(palm, WL + side * off - back * .001, q - back * .006, back, (.0125, .0125), (.0105, .0112), .012, .85)
f.lump(palm, WL - unit(MCP[1] - WL) * .004 + side * -.018 + back * .010, .0072, .010)                # the bone on the outside of the wrist
fingers = f.empty()
curl = [  # knuckle, middle joint, last joint, tip: over the ring and back under it
    [MCP[0], P(474, 443, .540), P(462, 484, .562), P(438, 500, .553)],
    [MCP[1], P(406, 422, .561), P(432, 468, .572), P(424, 498, .556)],
    [MCP[2], P(352, 428, .562), P(376, 474, .575), P(378, 502, .556)],
    [MCP[3], P(322, 452, .547), P(346, 490, .558), P(356, 512, .542)]]
LAT = [unit(V(-.72, .62, -.35)) * -1, unit(V(-.9, .4, -.1)) * -1, unit(V(-.9, .4, -.1)) * -1, unit(V(-.9, .42, -.05)) * -1]
for pts, w in zip(curl, (.0101, .0096, .0090, .0080)):
    c = np.cross(pts[1] - pts[0], pts[2] - pts[1]); lat = unit(c)
    fingers = Flesh.blend(fingers, f.finger(pts, lat if np.dot(np.cross(lat, pts[1] - pts[0]), pts[0] - pts[2]) > 0 else -lat, w), .0012)
for q, w in zip(MCP, (.0092, .0093, .0085, .0076)): f.lump(fingers, q + back * .0002 + unit(q - WL) * .001, (w, w, w * .95), .005)
hand = Flesh.blend(palm, fingers, .006)
T = [P(338, 548, .468), P(392, 520, .468), P(437, 503, .482), P(482, 474, .498)]     # the thumb closes under the index
thumb = f.empty(); tup = unit(V(.15, -.05, 1))
f.bone(thumb, T[0], T[1], tup, (.0145, .0125), (.0118, .0112), .006); f.bone(thumb, T[1], T[2], tup, (.0112, .0108), (.0102, .0094), .005); f.bone(thumb, T[2], T[3] - unit(T[3] - T[2]) * .008, tup, (.0104, .0092), (.0088, .0074), .004)
f.lump(thumb, T[2] + V(.001, -.0015, .001), (.0106, .0104, .0100), .004); f.lump(thumb, T[1] + V(0, -.003, 0), .0122, .006)
f.lump(hand, P(404, 472, .498), (.017, .016, .011), .010)                                              # the web
hand = Flesh.blend(hand, thumb, .0085)
skinL = f.mesh(hand, 7000, blush([(q + back * .009, .010) for q in MCP] + [(curl[0][1], .013), (T[3], .013), (T[2], .009)]))
write(skinL, "ArmL", "skin"); tL = skinL.tree(); pen = Mesh()
def lstroke(pts, w=.0011, c=LINE, **o): stroke(pen, tL, [Lp(x, y, .48) for x, y in pts], w, c, **o)
for pts, w in [([(868, 88), (860, 118), (846, 146)], .0012), ([(786, 40), (752, 56), (724, 84), (712, 104)], .0011), ([(690, 62), (660, 90), (642, 110)], .0010),
               ([(720, 376), (694, 408), (668, 436)], .0011), ([(532, 268), (508, 292)], .0007), ([(858, 338), (884, 318), (900, 300)], .0008),
               ([(905, 192), (922, 204), (930, 222)], .0008)]: lstroke(pts, w)
drop(pen, tL, Lp(737, 160, .48), .0024, [Lp(*q, .48) for q in ((764, 116), (750, 134), (740, 150))]); drop(pen, tL, Lp(569, 234, .48), .0030, [Lp(*q, .48) for q in ((606, 190), (592, 208), (576, 224))]); drop(pen, tL, Lp(754, 286, .48), .0024, [Lp(*q, .48) for q in ((748, 190), (752, 230), (746, 262), (752, 280))])

# --- sash: strands round the wrist, a knot, two torn tails
sash, dark = Mesh(), Mesh(); axis = unit(P(318, 492, .475) - P(228, 628, .445)); su = unit(np.cross(axis, V(0, 0, 1))); sw = np.cross(axis, su)
def strand(c, ru, rv, width, thick, tilt, turn, ridges, tone):
    n = few(42, 24); path, ax = [], unit(axis + su * tilt + sw * turn); u = unit(su - ax * np.dot(su, ax)); w = np.cross(ax, u)
    for i in range(n): a = i / n * 2 * math.pi; path.append(c + u * math.cos(a) * ru + w * math.sin(a) * rv + ax * .0016 * math.sin(a * 3 + ridges))
    vs, cs, s = [], [], few(8, 5)
    for i, p in enumerate(path):
        o = unit(p - c - ax * np.dot(p - c, ax)); g = .8 + .25 * math.sin(i / n * 6.283 * 2 + ridges)
        for j in range(s):
            x = j / (s - 1) * 2 - 1; e = math.sqrt(max(0, 1 - x ** 4)); fold = .5 + .5 * math.cos((x * ridges + math.sin(i / n * 6.283 * 2) * .5) * math.pi)
            vs.append(p + ax * x * width * g + o * (thick * e * (.74 + .26 * fold))); cs.append(lin(RED if fold > .22 else '#7c1f2f', tone))
        
    sash.add(vs, [(i * s + j, i * s + j + 1, ((i + 1) % n) * s + j + 1, ((i + 1) % n) * s + j) for i in range(n) for j in range(s - 1)], cs)
C = P(272, 577, .461)
strand(C + axis * .004, .0262, .0225, .0075, .0040, .10, .05, 1.0, 1.0); strand(C - axis * .006, .0272, .0235, .0072, .0044, -.22, .12, .9, .92); strand(C, .0284, .0246, .0062, .0042, .30, -.08, 1.0, .82)
K = P(314, 634, .442); f2 = Flesh(K - .024, K + .024, .0009); kn = f2.empty()
f2.lump(kn, K, (.0076, .0092, .0075), .002); f2.lump(kn, K + V(.0015, .0085, .001), (.0068, .0048, .0068), .0012); f2.lump(kn, K + V(-.002, -.0075, .003), (.0074, .0052, .0064), .0010)
knot = f2.mesh(kn, 900, lambda p, n: lin(RED)); sash.add(knot.v, knot.f, knot.c, None); write(sash, "ArmL", "sash", 60)
kt = knot.tree(); [stroke(pen, kt, [P(x, y, .43) for x, y in q], .0011, RED_DARK) for q in (((300, 628), (312, 632), (326, 624)), ((302, 642), (314, 645), (326, 640)), ((306, 654), (314, 650), (322, 655)))]
node("Tail", K + V(0, -.008, 0), "ArmL"); tail, tline = Mesh(), Mesh()
def ribbon(line, widths, z, hem, tone):
    """A strip of cloth hanging: line of pixels down its middle, half widths in pixels, a torn hem."""
    n, s = few(22, 11), few(13, 9); hem = [hem[i % len(hem)] * (.6 + .9 * rng.random()) for i in range(13)]; mid = curve([P(x, y, z) for x, y in line], n); vs, cs = [], []; wd = curve([V(w, 0, 0) for w in widths], n)
    for i in range(n):
        t = i / (n - 1)
        for j in range(s):
            x = j / (s - 1) * 2 - 1; w = wd[i][0] * z / FOCAL; tear = hem[j] * z / FOCAL if i == n - 1 else 0; pleat = math.cos(x * 3.6 + t * 2.2) * (.0032 - .0012 * t)
            vs.append(mid[i] + V(x * w + (rng.random() - .5) * .0012 * (abs(x) == 1), -tear, pleat)); cs.append(lin(RED if pleat > -.0010 else "#7c1f2f", tone))
    tail.add(vs, [(i * s + j, (i + 1) * s + j, (i + 1) * s + j + 1, i * s + j + 1) for i in range(n - 1) for j in range(s - 1)], cs)
ribbon([(312, 655), (306, 700), (294, 780), (286, 860), (280, 898)], [11, 22, 31, 29, 22], .441, [0, 26, 8, 34, 12, 40, 20, 30, 4], .86); ribbon([(316, 655), (312, 690), (304, 730), (298, 780)], [11, 21, 30, 33], .434, [-6, 14, 2, 24, 10, 34, 30, 48, 40], 1.0)
write(tail, "Tail", "sash", 80); tt = tail.tree()
for q in (((310, 664), (300, 700), (290, 742), (286, 775)), ((318, 664), (318, 700), (314, 750), (312, 790)), ((300, 800), (296, 840), (290, 880)), ((284, 800), (280, 850), (277, 885))): stroke(tline, tt, [P(x, y, .43) for x, y in q], .0014, RED_DARK, taper=(.6, 0))
write(tline, "Tail", "line")

# --- sleeves: a wide tube with heavy folds and a torn mouth
def sleeve(name, path, radii, up, folds, tear):
    n, s = few(42, 18), few(48, 22); mid = curve(path, n); m = Mesh(); F = frames(mid, up); vs, cs = [], []; t0 = [tear * (.35 + .3 * math.sin(j * few(.39, .85) + 1) + .2 * math.sin(j * few(1.05, 2.3)) + (.9 if j % few(14, 7) == few(5, 3) else .45 if j % 14 in (4, 6) and not LITE else 0)) for j in range(s)]
    rad = curve([V(*r, 0) for r in radii], n)
    def skin(i, a, inner=0):
        t, u, w = F[i]; along = i / (n - 1); r1, r2 = rad[i][0], rad[i][1]; g = 0
        for (c, slope, size, wide, face, spread) in folds:   # a fold: a soft ridge with a sharp valley behind it
            da = (a - face + math.pi) % (2 * math.pi) - math.pi; hold = math.exp(-(da / spread) ** 2); x = (along - c - slope * da) / wide
            g += size * hold * (math.exp(-(max(0, x)) * 2.2) if x > 0 else -math.exp(x * 5) * .9 + 0)
        hem = .0022 * math.exp(-((along - .012) / .012) ** 2)
        p = mid[i] + (u * math.cos(a) * (r1 + g + hem - inner)) + (w * math.sin(a) * (r2 + g + hem - inner)); return p
    for i in range(n):
        for j in range(s):
            a = j / s * 2 * math.pi; p = skin(i, a)
            if i < 3: p = p + F[0][0] * (t0[j] * (1 - i / 3))
            vs.append(p); cs.append(lin(CLOTH))
    k = n * s                                                # the inside, dark, a hand deep
    for i in range(few(10, 4)):
        for j in range(s):
            a = j / s * 2 * math.pi; p = skin(i, a, .0022)
            if i < 3: p = p + F[0][0] * (t0[j] * (1 - i / 3))
            vs.append(p); cs.append(lin(CLOTH_DARK))
    fc = [(i * s + j, i * s + (j + 1) % s, (i + 1) * s + (j + 1) % s, (i + 1) * s + j) for i in range(n - 1) for j in range(s)]
    fc += [(k + i * s + j, k + (i + 1) * s + j, k + (i + 1) * s + (j + 1) % s, k + i * s + (j + 1) % s) for i in range(few(9, 3)) for j in range(s)] + [(j, k + j, k + (j + 1) % s, (j + 1) % s) for j in range(s)]
    a, b, c = (vs[q] for q in fc[s * few(16, 7)][:3]); ok = np.dot(np.cross(b - a, c - a), a - mid[few(16, 7)]) > 0
    m.add(vs, fc if ok else [q[::-1] for q in fc], cs); write(m, name, "sleeve", 70); return m.tree(), mid, F
node("SleeveL", WL, "ArmL"); fold = Mesh()                                       # its own node: the game keeps it pointing at the shoulder
CUFF = P(196, 716, .432); ARM = [CUFF, P(120, 800, .385), P(20, 910, .315), P(-170, 1120, .235), P(-520, 1500, .16)]
tSL, *_ = sleeve("SleeveL", ARM, [(.050, .046), (.056, .050), (.058, .054), (.062, .060), (.07, .07)], unit(V(1, 1, 0)),
    [(.10, .05, .0050, .05, 1.2, 1.3), (.20, -.07, .0065, .05, 2.4, 1.0), (.30, .06, .0070, .06, .6, 1.2), (.43, -.05, .0075, .06, 1.8, 1.4), (.58, .05, .0080, .07, 1.0, 1.5)], .012)
def spatch(tree, pts, c=CLOTH_DARK, d=.40, conv=Lp, step=.007): patch(fold, tree, [conv(x, y, d) for x, y in pts], c, step, 3)
for q in ([(215, 608), (268, 600), (322, 607), (368, 634), (404, 680), (416, 726), (398, 800), (376, 772), (362, 738), (348, 700), (322, 660), (276, 626)],
          [(0, 688), (60, 664), (130, 648), (198, 644), (174, 668), (236, 676), (282, 688), (220, 712), (240, 746), (290, 800), (345, 850), (374, 905), (300, 852), (215, 792), (110, 782), (188, 736), (90, 702), (0, 714)],
          [(0, 836), (52, 828), (150, 850), (90, 872), (60, 920), (0, 960)], [(40, 1060), (110, 980), (176, 926), (222, 936), (248, 980), (258, 1040), (250, 1160), (20, 1160)],
          [(396, 742), (428, 700), (446, 716), (472, 764), (492, 830), (490, 900), (462, 974), (402, 1042), (416, 980), (440, 900), (450, 830), (430, 772)], [(300, 960), (322, 1000), (330, 1060), (318, 1160), (286, 1160), (304, 1060)]): spatch(tSL, q)
for q in ([(86, 804), (130, 792), (180, 794), (216, 786), (224, 800), (200, 812), (246, 838), (252, 850), (214, 842), (190, 862), (176, 892), (162, 888), (176, 850), (158, 822), (120, 808)], [(250, 596), (300, 580), (350, 572), (384, 584), (420, 612), (380, 598), (330, 590), (280, 602)], [(96, 634), (150, 612), (206, 600), (180, 614), (130, 630)]): spatch(tSL, q, CLOTH_PALE)
for q in ([(330, 500), (352, 512), (372, 546), (352, 560), (322, 580), (336, 546)], [(420, 470), (440, 492), (452, 540), (436, 560), (428, 520)], [(262, 470), (300, 452), (326, 448), (300, 470), (262, 490)]): spatch(tSL, q, "#5a4d3f")
def seam(tree, pts, conv, d=.4):
    for a, b in zip(*(lambda c: (c[::3], c[1::3]))(curve([conv(x, y, d) for x, y in pts], few(45, 24)))): stroke(fold, tree, [a, (a + b) / 2, b], .0009, "#8a7c69", n=3, taper=(.8, .8))
def around(tree, mid, F, along, a):
    """The point of a sleeve at a place along it (0 cuff, 1 shoulder) and an angle round it."""
    x = min(max(along, 0), .999) * (len(mid) - 1); i = int(x); p = mid[i] + (mid[i + 1] - mid[i]) * (x - i); t, u, w = F[i]; out = u * math.cos(a) + w * math.sin(a); q, nn = onto(tree, p + out * .065, False); return q, nn, np.dot(nn, out) > .5
def ribbon(sl, pts, width, color, n=9, ends=(0, 0), lift=few(LIFT * 1.6, LIFT * 3), lean=1):
    """A crescent of shadow round a sleeve: pts are (along, angle). One side is a clean curve, the other swells away from it."""
    n = few(n, max(2, round(n * .7))); k_ = 1 + (width > .012) + few(width > .035, 0); c = curve([V(x, a, 0) for x, a in pts], n); vs, ns, ok = [], [], True     # laid in strips, or the cloth would come up through it
    for i, q in enumerate(c):
        k = i / (n - 1); w = width * (ends[0] * (1 - k) + ends[1] * k + (1 - max(ends)) * math.sin(k * math.pi) ** .8)
        for x in [q[0] + lean * w * z / k_ for z in range(k_ + 1)]: h = around(*sl, x, q[1]); ok = ok and h[2]; vs.append(h[0] + h[1] * lift); ns.append(h[1])
    if not ok and n < 3: return                          # a stitch that would hang over a tear
    s = k_ + 1; fold.add(vs, [(s * i + j, s * i + j + 1, s * i + s + j + 1, s * i + s + j) for i in range(n - 1) for j in range(k_)], lin(color), ns)
def cuff(sl, a0, turns=1.0, hem=.078):
    """The turned hem, all the way round: a worn band, the ink line under it, its stitches, and a few frayed bites."""
    m = few(4, 3)
    for i in range(m): b0 = a0 + turns * 6.283 * i / m; b1 = b0 + turns * 6.283 / m; ribbon(sl, [(hem, b0), (hem + .002, (b0 + b1) / 2), (hem, b1)], .0055, LINE, 11, (1, 1))
    for i in range(few(26, 13)): a = a0 + turns * 6.283 * i / few(26, 13); ribbon(sl, [(hem - .013, a), (hem - .013, a + few(.13, .24))], .0045, "#8a7c69", 2, (1, 1))
    for i, (x, l, w) in enumerate(((.2, .5, .016), (1.5, .8, .012), (2.7, .4, .018), (3.9, .7, .014), (5.2, .5, .016))): ribbon(sl, [(.054, a0 + x), (.056, a0 + x + l / 2), (.054, a0 + x + l)], w, "#6a5b4a" if i % 2 else "#5a4d3f", 7)
seam(tSL, [(468, 470), (490, 530), (496, 600), (494, 680), (486, 760)], Lp)
write(pen, "ArmL", "line"); write(fold, "SleeveL", "line")

# ================================================================== the lantern
GRIP = P(446, 474, .512); node("Lantern", GRIP); iron, lp, glass, barn = Mesh(), Mesh(), Mesh(), Mesh(); UP = V(0, 1, 0); X0, Z0 = P(467, 500, .5)[0], -.5
O = V(X0, 0, Z0); fy = lambda py, d=.449: (CY - py) / FOCAL * d
hoop = V(X0 + .002, P(0, 510, .505)[1], -.505); hr = .0212; n = few(40, 22)
sweep(iron, [hoop + V(math.cos(a), math.sin(a), .10 * math.cos(a)) * hr for a in [i / n * 2 * math.pi for i in range(n)]], lambda i, t: circle(.0050 + .0004 * math.sin(i * 1.7), 9), lin(IRON), closed=True, up=V(0, 0, 1))
sy = hoop[1] - hr                                                                    # the strap that holds the ring
sweep(iron, [O + V(0, sy + dy, dz) for dy, dz in ((-.0078, .0085), (-.002, .0085), (.0045, .0066), (.0078, 0), (.0045, -.0066), (-.002, -.0085), (-.0078, -.0085))], lambda i, t: [(-.0068, -.0013), (.0068, -.0013), (.0068, .0013), (-.0068, .0013)], lin(IRON, 1.15), up=V(0, 0, 1))
yc = sy - .0068; yb = fy(636); y1, y2, ym, y3, y4 = fy(628), fy(664), fy(760), fy(838), fy(886)
lathe(iron, O, UP, [(0, yc + .001), (.012, yc), (.0145, yc - .0016), (.0225, yc - .0036), (.0255, yc - .0050), (.0255, yc - .0080), (.0230, yc - .0084), (.02, yc - .0070)], lin(IRON), 32)
R = .0480
def band(r, a, b, w=.0024): lathe(iron, O, UP, [(r - w * 1.5, a), (r + w * .5, a), (r + w, a - .0010), (r + w, b + .0010), (r + w * .5, b), (r - w * 1.5, b)] + few([(r - w * 1.5, a)], []), lin(IRON), 48)
band(R, y1, y2); band(R, ym + .0032, ym - .0032, .0016); band(R + .0004, y3, y4, .0030)
lathe(glass, O, UP, [(R - .002, y3 - .002), (.030, y3 - .0024), (.018, y3 - .003), (0, y3 - .003)], [lin(h) for h in ("#5b3a24", "#6e4424", "#a8642a", "#d08a3a")], 32, face=UP); lathe(iron, O, UP, [(R, y4 + .001), (0, y4 + .0005)], lin(IRON_DARK), 32, face=-UP)
lathe(glass, O, UP, [(R - .0065, y3 + .0008), (R - .0085, y3 + .0014), (R - .0115, y3 - .002)], lin("#e0913a"), 32, face=UP)
def pane(c, x, y, z):
    if not LITE: box(glass, c, x, y, z, lin("#e8963c"), .0002); return
    glass.add([c - x - z, c + x - z, c + x + z, c - x + z], [(0, 1, 2, 3), (3, 2, 1, 0)], lin("#e8963c"))
bars = [math.radians(a) for a in (27, 64, 116, 153, 207, 244, 296, 333)]                # a wide opening in front
for i, a in enumerate(bars):
    d, s = V(math.sin(a), 0, math.cos(a)), V(math.cos(a), 0, -math.sin(a)); wide = .0040 if i in (0, 7) else .0034
    box(iron, O + d * R + UP * (y2 + y3) / 2, s * wide, d * .0019, UP * (y2 - y3 + .006) / 2, lin(IRON))
    for y in (ym, (y1 + y2) / 2, (y3 + y4) / 2)[:few(3, 1 if 1 < i < 6 else 3)]: lathe(iron, O + d * (R + .0024) + UP * y, d, [(.0026, 0), (.0022, .0010), (.0010, .0017), (0, .0018)], lin(RUST if i % 3 == 0 else IRON, 1.15), 7)
    path = curve([O + d * .021 + UP * (yc - .006), O + d * .032 + UP * (yc - .0095), O + d * (R - .0075) + UP * (y1 + .0055), O + d * (R + .0005) + UP * (y1 - .002)], few(8, 5))
    sweep(iron, path, lambda i, t: [(-.0042, -.0012), (.0042, -.0012), (.0042, .0012), (-.0042, .0012)], lin(IRON), up=d)
    for k in (-1, 1):                                                                # a gold edge of glass beside each bar, and across the panes
        for lo, hi in ((ym + .004, y2 - .0005), (y3 + .0005, ym - .004)): pane(O + d * (R - .0036) + s * k * (wide + .0014) + UP * (lo + hi) / 2, s * .0013, d * .0006, UP * (hi - lo) / 2)
k0 = len(glass.f); lathe(glass, O, UP, [(R - .0065, y3 - .001), (R - .0055, y3 + .014), (R - .0055, ym), (R - .0055, y2), (R - .012, y1 + .002), (.030, yc - .009), (.012, yc - .006)], [lin(h) for h in ("#c8762e", "#96603a", "#5d4a3e", "#453d39", "#3a3634", "#302d2d", "#262526")], 40); glass.f[k0:] = [q[::-1] for q in glass.f[k0:]]
ti = iron.tree(); seen = lambda a, y, r: O + V(math.sin(a), 0, math.cos(a)) * r + UP * y
for (lo, hi, r, c) in ((y1, y2, R + .0024, 60), (y3, y4, R + .003, 66)):
    for _ in range(c): a = rng.random() * 6.283; y = lo + (hi - lo) * (.12 + .76 * rng.random()); d = V(math.sin(a), 0, math.cos(a)); blot(lp, ti, seen(a, y, r), d, .0016 + .0026 * rng.random(), rng.choice([RUST, RUST, "#5c3724", IRON_DARK, "#855433"]), 1.5)
for i, a in enumerate(bars):
    d = V(math.sin(a), 0, math.cos(a))
    for _ in range(4): blot(lp, ti, seen(a, y3 + (y2 - y3) * rng.random(), R + .002), d, .0012 + .0012 * rng.random(), rng.choice([RUST, IRON_DARK, "#855433"]), 2.2, UP, 7)
for _ in range(16): a = rng.random() * 6.283; r = .017 + .010 * rng.random(); d = unit(V(math.sin(a), 1.4, math.cos(a))); blot(lp, ti, O + V(math.sin(a) * r, yc - .004, math.cos(a) * r), d, .002, rng.choice([RUST, IRON_DARK]), 1.4)
for _ in range(16): a = rng.random() * 6.283; o = V(math.cos(a), math.sin(a), 0); blot(lp, ti, hoop + o * hr + V(0, 0, .005), V(0, 0, 1), .0017, rng.choice([RUST, "#5c3724", IRON_DARK]), 1.8, V(-o[1], o[0], 0), 7)
def barnacle(m, at, n, r):
    lathe(m, at, n + V(rng.random() - .5, rng.random() - .5, 0) * .5, [(r * 1.05, -r * .3), (r * .92, r * .35), (r * .66, r * .85), (r * .46, r * .9), (r * .34, r * .45), (0, r * .35)], [lin("#6f6557"), lin("#a99e89"), lin("#d3c8b0"), lin("#b9ad96"), lin("#51443a"), lin("#3a2f2a")], 8, jitter=.35)
for a0, y0, c in ((.72, (y1 + y2) / 2, 19), (.42, (y3 + y4) / 2, 19), (3.4, (y3 + y4) / 2, 5), (-1.6, (y1 + y2) / 2, 5)):
    for i in range(few(c, c // 2 + 1)): a = a0 + (rng.random() - .5) * .62; y = y0 + (rng.random() - .5) * .017 + (a - a0) * .02; barnacle(barn, seen(a, y, R + .0022), V(math.sin(a), .1, math.cos(a)), few(.0019, .0027) + .0022 * rng.random())
def drip(m, p, size, long):
    lathe(m, p, -UP, [(size * .22, -.001), (size * .16, long * .45), (size * .42, long * .72), (size * .62, long * .88), (size * .42, long), (0, long * 1.04)], [lin(c) for c in ("#a9b8ac", "#cfd3c2", "#efe2c8", "#fff0d0", "#efe2c8", "#cfd3c2")], 7)
for a, l in ((-.42, .016), (.06, .022), (.56, .012), (.72, .018), (2.4, .015), (-2, .012)): drip(lp, seen(a, y4 + .001, R + .001), .0033, l)
write(iron, "Lantern", "iron"); write(lp, "Lantern", "line"); write(glass, "Lantern", "glass", 30); write(barn, "Lantern", "coral", 50)
spots = [(.000, 0, .012, 1.0), (-.0125, 0, .003, .9), (.0130, .0005, .002, .92), (-.0055, .0098, .000, .86), (.0065, .0108, -.002, .82)]
for i, (x, up, z, s) in enumerate(spots):                                                # split coals
    at = O + V(x, y3 + .0045 + up, z); node(f"Ember{i + 1}", drawn(at), "Lantern"); e = Mesh(); vs, cs = [], []
    for a in range(5):
        th = a / 4 * math.pi
        for b in range(9): ph = b / 9 * 6.283 + a * .35; r = .0098 * s * (.74 + .46 * rng.random()); vs.append(at + V(math.sin(th) * math.cos(ph) * 1.12, math.cos(th) * .80, math.sin(th) * math.sin(ph)) * r)
    fc = [(a * 9 + b, a * 9 + (b + 1) % 9, (a + 1) * 9 + (b + 1) % 9, (a + 1) * 9 + b) for a in range(4) for b in range(9)]
    for q in fc:                                                                     # each face its own flat colour
        for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
            m3 = sum(vs[j] for j in t) / 3 - at; hot = m3[1] / .008 + m3[2] * 25 + (rng.random() - .5) * 1.3; e.add([vs[j] for j in t][::-1], [(0, 1, 2)], lin("#fff0b0" if hot > 1.05 else "#ffc154" if hot > .7 else "#ff7a26" if hot > .3 else "#e8431f" if hot > -.2 else "#9c2418" if hot > -.6 else "#4a1a16"))
    write(e, f"Ember{i + 1}", "ember", 1)
# (a cloth that fell over it, until the lantern could be lowered: its dice are still thrown, so that every scratch after it stays where it was)
cl, cline = Mesh(), Mesh(); n, s = few(14, 9), few(70, 38); vs = []
fall = curve([V(.0115, yc + .004, 0), V(.031, yc + .001, 0), V(.047, yc - .010, 0), V(.0580, y1 + .004, 0), V(.0600, y2 - .02, 0), V(.0625, ym - .02, 0), V(.0650, y4 - .006, 0)], n)
for i, (r0, y0, _) in enumerate(fall):
    t = i / (n - 1)
    for j in range(s):
        a = j / s * 6.283; g = math.sin(a * 7 + 1.3 * math.sin(a * 2) + t); vs.append(O + V(math.sin(a), 0, math.cos(a)) * (r0 + (.0030 + .0080 * t) * g * min(1, i / 3) + .003 * t * math.sin(a * 3)) + UP * (y0 - (.006 * rng.random() + .009 * math.sin(a * 4) + (.014 if j % few(19, 10) == 4 else 0) if i == n - 1 else 0)))
cl.add(vs, [(i * s + j, (i + 1) * s + j, (i + 1) * s + (j + 1) % s, i * s + (j + 1) % s) for i in range(n - 1) for j in range(s)], lin(CLOTH)); tc = cl.tree()
for j in range(14): a = (j + .5) / 14 * 6.283; h = .10 + .4 * rng.random(); stroke(cline, tc, [seen(a + .06 * math.sin(k + j), yc - .13 * (h + (1 - h) * k / 4), (.05 + .02 * (h + (1 - h) * k / 4))) for k in range(5)], .0100, CLOTH_DARK, eye=False, taper=(0, .8))

# ================================================================== the blade
AX0, AX1 = P(1262, 712, .560), P(1346, 902, .474); ha = unit(AX1 - AX0); HL = np.linalg.norm(AX1 - AX0); WR = P(1436, 838, .435)
node("ArmR", WR); node("Blade", mixv(AX0, AX1, .5), "ArmR"); steel, brass, wrap, bl = Mesh(), Mesh(), Mesh(), Mesh(); GR = .0150
n = few(64, 24); path = [AX0 + ha * HL * i / (n - 1) for i in range(n)]
sweep(wrap, path, lambda i, t: circle(GR * (.96 + .10 * math.sin(t * 3.1)) + .0009 * abs(math.sin(i * .75)), 14), lambda i, j: lin(LEATHER, .8 if LITE else .55 if i % 4 == 0 else .85 + .3 * ((i // 4 * 7) % 4) / 3))
tw = wrap.tree(); fu = unit(np.cross(ha, V(0, 0, 1))); fv = np.cross(ha, fu)
for i in range(17):
    p0 = path[few(3 + i * 3, 1 + round(i * 1.15))]; pts = [p0 + (fu * math.cos(a) + fv * math.sin(a)) * GR * 1.2 + ha * .0035 * math.sin(a + i) for a in [k / 12 * 6.283 for k in range(13)]]; stroke(bl, tw, pts, .0010, "#100b0b" if i % 3 else "#6e5442", eye=False, n=26, taper=(.8, .8))
for at, r, w in ((AX0, .0222, .0078), (AX1, .0176, .0095)):
    lathe(brass, at, ha, [(0, -w - .001), (r * .7, -w - .001), (r * .92, -w), (r, -w + .0012), (r, -w * .35), (r * .93, -w * .2), (r * .93, w * .2), (r, w * .35), (r, w - .0012), (r * .92, w), (r * .7, w + .001), (0, w + .001)], lin(BRASS), few(36, 25))
tb = brass.tree()
for at, r, w in ((AX0, .0222, .0078), (AX1, .0176, .0095)):
    for _ in range(few(26, 14)): a = rng.random() * 6.283; o = fu * math.cos(a) + fv * math.sin(a); blot(bl, tb, at + o * r + ha * (rng.random() - .5) * 1.5 * w, o, .0012 + .0022 * rng.random(), rng.choice([RUST, "#553524", "#b98a52", IRON_DARK]), 1.6, np.cross(o, ha), 7)
left = [(278, 512), (232, 460), (176, 392), (130, 326), (106, 256), (103, 196), (118, 146), (152, 98), (200, 58), (246, 42)]; right = [(392, 420), (346, 372), (296, 316), (252, 256), (230, 200), (221, 160), (220, 122), (226, 88), (234, 62), (246, 42)]
D0, D1 = .562, .600; N = few(40, 22); Lc, Rc = curve([V(*p, 0) for p in left], N), curve([V(*p, 0) for p in right], N); vs, cs = [], []; bn = unit(V(.10, .25, 1))
for i in range(N):
    t = i / (N - 1); d = D0 + (D1 - D0) * t; a, b = Rp(Lc[i][0], Lc[i][1], d), Rp(Rc[i][0], Rc[i][1], d); th = .0026 * (1 - .75 * t)
    nick = .0010 * max(0, math.sin(i * 2.3) * math.sin(i * .9)) ; b2 = mixv(a, b, .09); warm_ = smooth(1.25 - t * 1.9); edge = tuple(x + (y - x) * warm_ for x, y in zip(lin(STEEL_EDGE), lin('#c98c58')))
    e = a + unit(b - a) * nick                                                       # edge, bevel, flat, spine; then the other face
    for p, h, c in ((e, 0, None), (b2, 1, None), (b2 + (b - a) * .001, 1, STEEL), (mixv(a, b, .55), 1.25, STEEL), (mixv(a, b, .90), 1, STEEL), (b, .55, "#a59a8e"), (b, -.55, STEEL), (mixv(a, b, .55), -1.25, STEEL), (b2, -1, None)): vs.append(p + bn * th * h); cs.append(lin(c) if c else edge)
s = 9; steel.add(vs, [(i * s + j, i * s + (j + 1) % s, (i + 1) * s + (j + 1) % s, (i + 1) * s + j) for i in range(N - 1) for j in range(s)] + [tuple(range(s))], cs); ts = steel.tree()
for _ in range(few(230, 100)):
    t = rng.random() ** 1.25 * .92; i = int(t * (N - 1)); d = D0 + (D1 - D0) * t; x = .10 + .84 * rng.random(); q = Rp(*(Lc[i] + (Rc[i] - Lc[i]) * x)[:2], d); low = rng.random() < .85 - t * .8
    blot(bl, ts, q + bn * .004, bn, (.0009 + .0034 * rng.random() ** 3) * (1.1 - .55 * t), rng.choice(["#7d4c30", "#8d5a38", "#5f3b2b", STEEL_DARK, "#544a46"] if low else [STEEL_DARK, "#544a46", "#2b2526"]), 1.0 + rng.random(), Rp(*Lc[min(N - 1, i + 1)][:2], d) - Rp(*Lc[i][:2], d), 8, LIFT * (1 + rng.random()))
for _ in range(few(40, 16)): t = rng.random() * .8; i = int(t * (N - 1)); d = D0 + (D1 - D0) * t; blot(bl, ts, Rp(*(Lc[i] + (Rc[i] - Lc[i]) * (.15 + .75 * rng.random()))[:2], d) - bn * .004, -bn, .003 * rng.random() + .001, rng.choice([STEEL_DARK, "#8a5230"]), 1.4)
stroke(bl, ts, [Rp(Rc[i][0] - 9, Rc[i][1] + 5, .52) for i in range(few(4, 2), N - few(4, 2), few(5, 3))], .0012, "#e4dccd", lift=LIFT * 3)
for i, l in (few((13, .016), (7, .016)), few((9, .013), (5, .013)), few((4, .013), (2, .013))): drip(bl, Rp(Lc[i][0] + 3, Lc[i][1], D0 + (D1 - D0) * i / N), .0030, l)
drip(bl, Rp(293, 566, .545), .0032, .014); cb = Mesh()
for x, y, q in ((294, 490, .0052), (316, 470, .0066), (346, 454, .0060), (372, 444, .0042)): barnacle(cb, Rp(x, y, .543), unit(V(-.2, .5, 1)), q)
write(steel, "Blade", "steel", 25); write(brass, "Blade", "iron"); write(wrap, "Blade", "leather", 50); write(cb, "Blade", "coral", 50); write(bl, "Blade", "line")

# ================================================================== the right fist
f = Flesh(P(1236, 905, .47) + V(-.012, -.01, -.115), P(1500, 672, .47) + V(.03, .012, .06))
MCP = [P(1349, 716, .494), P(1391, 734, .494), P(1426, 760, .485), P(1449, 794, .470)]; back = unit(V(.18, .42, 1)); elbow = WR + unit(P(1560, 905, .375) - WR) * .012
palm = f.empty(); f.bone(palm, elbow, WR, back, (.028, .024), (.0235, .0175), .01, .95); side = unit(np.cross(unit(MCP[1] - WR), back))
for q, off in zip(MCP, (-.011, -.004, .004, .0115)): f.bone(palm, WR + side * off - back * .001, q - back * .007, back, (.0125, .0130), (.0108, .0115), .012, .85)
fingers = f.empty(); cam = unit(V(0, 0, 1) - ha * ha[2]); lf = unit(np.cross(ha, cam)); lf = lf if lf[0] < 0 else -lf
def round_(st, deg, r): a = math.radians(deg); return AX0 + ha * st + (cam * math.cos(a) - lf * math.sin(a)) * r
curlR = []
for i, (q, w) in enumerate(zip(MCP, (.0094, .0096, .0090, .0080))):
    st = np.dot(q - AX0, ha); st2 = .046 + i * .0175; pts = [q, round_(mixv(st, st2, .5), 128, GR + w * 1.25), round_(st2, 200, GR + w * .95), round_(st2 + .002, 268 + i * 4, GR + w * .75)]; curlR.append(pts); c = unit(np.cross(pts[1] - pts[0], pts[2] - pts[1]))
    fingers = Flesh.blend(fingers, f.finger(pts, c if np.dot(np.cross(c, pts[1] - pts[0]), pts[0] - pts[2]) > 0 else -c, w), .0012)
for q, w in zip(MCP, (.0096, .0095, .0088, .0079)): f.lump(fingers, q + unit(q - WR) * .001, (w, w, w * .95), .005)
hand = Flesh.blend(palm, fingers, .006)
T = [P(1398, 832, .446), P(1340, 806, .454), P(1290, 789, .470), P(1244, 797, .486)]; thumb = f.empty(); tup = unit(V(-.1, .25, 1))
f.bone(thumb, T[0], T[1], tup, (.0150, .0130), (.0122, .0115), .006); f.bone(thumb, T[1], T[2], tup, (.0116, .0110), (.0102, .0096), .005); f.bone(thumb, T[2], T[3] - unit(T[3] - T[2]) * .008, tup, (.0102, .0094), (.0090, .0076), .004)
f.lump(thumb, T[2] + V(0, .0012, .001), (.0106, .0106, .0102), .004); f.lump(thumb, T[1], .0124, .006); f.lump(hand, P(1338, 768, .482), (.015, .017, .011), .010); hand = Flesh.blend(hand, thumb, .0085)
skinR = f.mesh(hand, 7000, blush([(q + back * .009, .010) for q in MCP] + [(T[3], .013), (T[2], .009)] + [(p[3], .009) for p in curlR])); write(skinR, "ArmR", "skin"); tR = skinR.tree(); pen = Mesh()
for pts, w in [([(498, 492), (492, 528), (474, 552), (482, 582), (466, 600), (440, 606)], .0014), ([(592, 482), (612, 502), (640, 520)], .0011), ([(652, 556), (672, 582), (692, 604)], .0008), ([(694, 624), (716, 644), (746, 662)], .0008), ([(696, 548), (716, 566), (738, 582)], .0011), ([(346, 682), (374, 692), (400, 684)], .0009), ([(396, 706), (412, 726), (440, 744)], .0009), ([(560, 796), (584, 810), (606, 838)], .0010)]: stroke(pen, tR, [Rp(x, y, .46) for x, y in pts], w)
drop(pen, tR, Rp(539, 600, .46), .0026, [Rp(*q, .46) for q in ((548, 574), (545, 584), (541, 592))]); drop(pen, tR, Rp(519, 752, .46), .0020, [Rp(*q, .46) for q in ((524, 640), (512, 690), (512, 730), (518, 746))]); stroke(pen, tR, [Rp(*q, .46) for q in ((646, 684), (634, 700), (628, 716))], .0010, "#f0cfae")
node("SleeveR", WR, "ArmR"); fold = Mesh()
CUFR = P(1494, 908, .408); ARMR = [CUFR, P(1570, 935, .365), P(1690, 1000, .30), P(1900, 1130, .225), P(2260, 1450, .16)]
FR = [(.10, .05, .0050, .05, 1.6, 1.3), (.21, -.07, .0065, .05, .6, 1.0), (.31, .06, .0070, .06, 2.2, 1.2), (.44, -.05, .0075, .06, 1.0, 1.4), (.58, .05, .0080, .07, 1.8, 1.5)]
RR = [(.043, .043), (.050, .047), (.055, .052), (.062, .060), (.07, .07)]
DRAPE = [(.10, .3, .09, 1.1, .050), (.17, 1.7, -.06, 1.0, .040), (.11, 2.9, .10, 1.2, .050), (.18, 4.2, -.07, 1.1, .045), (.12, 5.2, .06, .9, .040),
         (.30, .9, -.09, 1.2, .060), (.27, 2.3, .09, 1.1, .055), (.33, 3.6, -.08, 1.2, .060), (.28, 5.0, .10, 1.2, .055), (.47, .2, .08, 1.3, .070), (.45, 1.9, -.08, 1.2, .070), (.49, 3.3, .08, 1.3, .070), (.46, 4.8, -.07, 1.2, .070)]
SEAMS = (1.45, 4.6)
arm = Mesh(); fa = unit(P(1560, 905, .375) - WR); sweep(arm, [WR + fa * x for x in (-.010, -.006, .002, .012, .03, .06, .10)], lambda i, t: circle((.004, .009, .0140, .0175, .0210, .0235, .027)[i], 20, .80), lin("#6e4636"), up=back); write(arm, "SleeveR", "skin")   # the forearm follows the sleeve
tSR, *sR = sleeve("SleeveR", ARMR, RR, unit(V(-1, 1, 0)), FR, .010)
for q in ([(776, 868), (806, 838), (872, 806), (960, 790), (1062, 778), (980, 812), (900, 842), (846, 876), (800, 940), (782, 990), (760, 990)], [(946, 1000), (974, 930), (1010, 876), (1070, 846), (1160, 838), (1260, 850), (1180, 862), (1100, 876), (1040, 908), (1004, 970), (990, 1010)], [(1060, 1010), (1100, 930), (1180, 892), (1300, 880), (1260, 960), (1180, 1010)], [(840, 1000), (850, 930), (900, 880), (960, 860), (920, 920), (900, 1000)]): spatch(tSR, q, CLOTH_DARK, .38, Rp)
for q in ([(812, 834), (850, 790), (900, 768), (1000, 768), (1060, 776), (960, 786), (880, 806), (840, 834), (806, 868), (782, 880)],): spatch(tSR, q, CLOTH_PALE, .38, Rp)
for q in ([(780, 700), (830, 684), (880, 700), (930, 730), (870, 722), (820, 716)], [(660, 900), (690, 880), (700, 930), (690, 960), (668, 950)]): spatch(tSR, q, "#5a4d3f", .38, Rp)
sR = (tSR, *sR); cuff(sR, .4)
for i, (x, a, dx, da, w) in enumerate(DRAPE): ribbon(sR, [(x, a), (x + dx * .35, a + da * .5), (x + dx, a + da)], w, CLOTH_DARK, 10, lean=1 if i % 3 else -1); i % 2 or ribbon(sR, [(x - .022, a + da * .15), (x - .022 + dx * .35, a + da * .45), (x - .022 + dx * .7, a + da * .75)], .010, CLOTH_PALE, 7)
for a in SEAMS:
    for i in range(few(18, 9)): x = .07 + .60 * i / few(18, 9); ribbon(sR, [(x, a - .012), (x, a + .012)], few(.016, .03), "#8a7c69", 2, (1, 1))
write(pen, "ArmR", "line"); write(fold, "SleeveR", "line")

# ================================================================== the same arm, open: the palm that takes an ember
WO = P(1020, 812, .455); node("ArmROpen", WO); fw = unit(V(-.28, .33, -.88)); pn = unit(V(-.10, .84, .50)); pn = unit(pn - fw * np.dot(pn, fw)); rt = np.cross(fw, pn)      # forward, out of the palm, thumb side
A = lambda x, y, z: WO + rt * x + fw * y + pn * z
f = Flesh(np.min([A(x, y, z) for x in (-.06, .075) for y in (-.07, .19) for z in (-.03, .06)], 0), np.max([A(x, y, z) for x in (-.06, .075) for y in (-.07, .19) for z in (-.03, .06)], 0), .0010); palm = f.empty()
eO = P(1230, 1000, .36); f.bone(palm, eO, WO, pn, (.028, .024), (.0235, .0170), .01, .95)
base = [(.029, .086, .001), (.0095, .091, -.001), (-.0105, .086, -.0005), (-.0290, .076, .003)]; ends = [(.011), (.004), (-.004), (-.0115)]; fingers = f.empty(); FO = []
for (x, y, z), o, w, lens, bend, fan in zip(base, ends, (.0092, .0094, .0088, .0078), ((.041, .025, .021), (.045, .029, .022), (.041, .027, .021), (.032, .020, .019)), ((14, 26, 18), (20, 32, 22), (28, 38, 26), (36, 42, 28)), (.16, .03, -.10, -.26)):
    f.bone(palm, A(o, .004, 0), A(x, y - .004, z), pn, (.0130, .0120), (.0110, .0105), .012, .85); p = A(x, y, z); pts, ang = [p], 0; dirx = unit(fw + rt * fan)
    for L, b in zip(lens, bend): ang += math.radians(b); p = p + (dirx * math.cos(ang) + pn * math.sin(ang)) * L; pts.append(p)
    FO.append((pts, dirx, w)); lat = unit(np.cross(dirx, pn)); fingers = Flesh.blend(fingers, f.finger(pts, lat, w, knuckle=.5), .0012)
f.lump(palm, A(.022, .034, .0075), (.0150, .0290, .0115), .009, (unit(rt - fw * .45), unit(fw + rt * .45), pn)); f.lump(palm, A(-.022, .034, .0065), (.0120, .0280, .0095), .009, (rt, fw, pn))
for x, y in ((.019, .078), (0, .081), (-.019, .076)): f.lump(palm, A(x, y, .0065), (.0098, .0075, .0070), .006, (rt, fw, pn))
f.lump(palm, A(.001, .052, .0195), (.0125, .021, .0085), .009, (rt, fw, pn), cut=True); hand = Flesh.blend(palm, fingers, .006)
T = [A(.022, .018, .003), A(.050, .052, .012), A(.060, .082, .022), A(.057, .108, .032)]; thumb = f.empty(); tup = unit(rt * .75 - pn * .35 + fw * -.2)
f.bone(thumb, T[0], T[1], pn, (.0145, .0130), (.0115, .0110), .006); f.bone(thumb, T[1], T[2], pn, (.0110, .0106), (.0098, .0092), .005); f.bone(thumb, T[2], T[3] - unit(T[3] - T[2]) * .008, pn, (.0100, .0090), (.0086, .0070), .004); f.lump(thumb, mixv(T[2], T[3], .55) + pn * .002, (.0088, .0110, .0078), .004, (rt, unit(T[3] - T[2]), unit(np.cross(rt, T[3] - T[2]))))
hand = Flesh.blend(hand, thumb, .010); skinO = f.mesh(hand, 7000, blush([(p[0][3], .012) for p in FO] + [(T[3], .012), (A(.022, .034, .018), .013), (A(-.022, .034, .016), .011)])); write(skinO, "ArmROpen", "skin"); tO = skinO.tree(); pen = Mesh()
for q, w in ((((.036, .066), (.020, .062), (.008, .046), (.004, .022), (.006, .010)), .0014), (((.034, .069), (.012, .066), (-.010, .054), (-.026, .044)), .0012), (((-.034, .066), (-.018, .068), (.000, .076), (.008, .084)), .0011), (((-.018, .001), (0, -.002), (.018, .001)), .0010), (((-.016, -.007), (0, -.010), (.016, -.007)), .0008)): stroke(pen, tO, [A(x, y, .030) for x, y in q], w, "#5a2f28", eye=False, n=22)
for pts, dirx, w in FO:
    lat = unit(np.cross(dirx, pn))
    for i, ww in ((1, .0011), (2, .0009)): d = unit(pts[i + 1] - pts[i - 1]); o = unit(np.cross(d, lat)); o = o if np.dot(o, pn) > 0 or np.dot(o, -fw) > .5 else -o; stroke(pen, tO, [pts[i] + o * w * 1.3 + lat * w * k for k in (-.75, 0, .75)], ww, "#5a2f28", eye=False, n=8)
d = unit(T[3] - T[1]); stroke(pen, tO, [T[2] + pn * .012 + unit(np.cross(d, pn)) * .008 * k for k in (-1, 0, 1)], .0010, "#5a2f28", eye=False, n=8); drop(pen, tO, A(-.020, .036, .03), .0024, None, False)
fold = pen; off = P(1090, 868, .420); ARMO = [off, P(1160, 960, .37), P(1260, 1090, .31), P(1420, 1300, .24), P(1700, 1750, .17)]; tSO, *_ = sleeve("ArmROpen", ARMO, RR, unit(V(-1, 1, 0)), FR, .010)
for q in ([(1050, 960), (1090, 900), (1150, 862), (1120, 905), (1088, 960), (1080, 1020), (1060, 1020)], [(1140, 1000), (1170, 930), (1230, 890), (1200, 940), (1190, 1010), (1160, 1060)]): spatch(tSO, q, CLOTH_DARK, .40, P)
spatch(tSO, [(1100, 846), (1140, 838), (1170, 852), (1130, 854), (1106, 868)], CLOTH_PALE, .40, P); write(pen, "ArmROpen", "line")

# ================================================================== night 4: coral on the backs of the hands
BONE, BONE_LOW, BONE_TIP, ROOT = "#d6cab1", "#a8987f", "#e8dfc9", "#4b2a24"       # the coral of the Drowned (drowned.build.py), and the sore line where it leaves the skin
def grow(name, arm, tree, colonies, d, conv):
    """Thin branches that come up through the skin, creep along it and lift their ends. colonies: root and heading in the picture, reach, thickness, forks."""
    first = onto(tree, conv(*colonies[0][0], d)); node(name, first[0], arm); m = Mesh(); k = few(6, 3)
    def rod(pts, rad, cols):
        n = len(pts); T = [unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]) for i in range(n)]; vs, ns, cs = [], [], []
        for p, r, t, c in zip(pts, rad, T, cols):
            u = unit(np.cross(t, V(.31, .2, .93))); w = np.cross(t, u)
            for j in range(k): o = u * math.cos(j * 6.283 / k) + w * math.sin(j * 6.283 / k); vs.append(p + o * r); ns.append(o); cs.append(c)
        vs.append(pts[-1] + T[-1] * rad[-1] * .8); ns.append(T[-1]); cs.append(cols[-1]); e = (n - 1) * k
        m.add(vs, [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n - 1) for j in range(k)] + [(e + j, e + (j + 1) % k, e + k) for j in range(k)], cs, ns)
    def branch(q, way, L, r, depth, rise, root):
        n = few(6, 3); pts, rad, cols, skin_, way = [], [], [], [], unit(way); p = q
        for i in range(n):
            t = i / (n - 1); s_, nn = onto(tree, p, False); nn = nn if np.dot(nn, first[1]) > -.3 else -nn; up = rise + (r * -.4 if root else 0) + L * (.30 if depth else .42) * t ** 1.6; pts.append(s_ + nn * up); rad.append(r * (1.25 if root and i == 0 else 1 - .36 * t)); skin_.append((s_, nn))
            c = np.array(lin(BONE)); low, tip = (max(0, 1 - t * 2.2) if root else 0), (max(0, t - .5) * 2 if depth == 0 else 0); c = c + (np.array(lin(BONE_LOW)) - c) * low; cols.append(tuple(c + (np.array(lin(BONE_TIP)) - c) * tip))
            way = unit(way - nn * np.dot(way, nn) + np.cross(nn, way) * (rng.random() - .5) * .45); p = s_ + way * L / (n - 1)
        rod(pts, rad, cols)
        if root:                                                       # the dark line: the skin has closed round the foot, and split a little ahead of it
            vs, ns, g = [q + skin_[0][1] * LIFT * 1.2], [skin_[0][1]], few(11, 7); w0 = unit(pts[1] - pts[0]); s0 = np.cross(skin_[0][1], w0)
            for i in range(g): a = i * 6.283 / g; h = onto(tree, q + (w0 * (math.cos(a) * 1.9 + .8) + s0 * math.sin(a) * 1.35) * r * (.95 + .5 * rng.random()), False); vs.append(h[0] + h[1] * LIFT * 1.2); ns.append(h[1])
            m.add(vs, [(0, 1 + i, 1 + (i + 1) % g) for i in range(g)], lin(ROOT), ns)
            stroke(m, tree, [x[0] for x in skin_], r * 2.8, ROOT, eye=False, n=8, taper=(1, 0))
            for a in (2.2, 3.7, 5.0)[:few(3, 2)]: v_ = w0 * math.cos(a) + s0 * math.sin(a); stroke(m, tree, [q + v_ * r * x + s0 * r * .5 * (x > 3) for x in (1, 2, 3)], r * .55, ROOT, eye=False, n=5, taper=(1, 0))
        if depth:
            nn = skin_[-1][1]; sd = np.cross(nn, way); f = few(3, 1); lift = lambda i: float(np.dot(pts[i] - skin_[i][0], skin_[i][1])); turn = rng.choice((-1, 1))
            branch(skin_[f][0], way * .55 + sd * turn, L * .62, r * .74, depth - 1, lift(f), False)
            for z, l in ((-.62 * turn, .74), (.55 * turn, .62)): branch(skin_[-1][0], way + sd * z, L * l, r * .72, depth - 1, lift(-1), False)
    for at, to, L, r, depth in colonies:
        q, n = onto(tree, conv(*at, d)); branch(q, onto(tree, conv(*to, d))[0] - q, L, r, few(depth, min(depth, 1)), 0, True)
    write(m, name, "coral", 60)
grow("CoralL", "ArmL", tL, [((590, 262), (690, 150), .018, .0029, 2), ((668, 262), (740, 205), .013, .0023, 1), ((640, 140), (690, 80), .012, .0021, 1)], .48, Lp)
grow("CoralR", "ArmR", tR, [((655, 655), (590, 560), .016, .0028, 2), ((575, 650), (520, 610), .012, .0021, 1), ((700, 590), (650, 520), .012, .0021, 1)], .46, Rp)

# ================================================================== the same arm with a match between thumb and finger: it lights the lantern
WM = WO; node("ArmRMatch", WM); fw = unit(V(-.46, .40, -.79)); bk = unit(V(.06, .78, .62)); bk = unit(bk - fw * np.dot(bk, fw)); th = np.cross(bk, fw)      # forward, back of the hand, thumb side
B = lambda x, y, z: WM + th * x + fw * y + bk * z
f = Flesh(np.min([B(x, y, z) for x in (-.05, .075) for y in (-.07, .19) for z in (-.085, .035)], 0), np.max([B(x, y, z) for x in (-.05, .075) for y in (-.07, .19) for z in (-.085, .035)], 0), .0010); palm = f.empty()
f.bone(palm, eO, WM, bk, (.028, .024), (.0235, .0170), .01, .95); fingers = f.empty(); FM = []
base = [(.0265, .086, .000), (.0085, .091, .002), (-.0105, .086, .001), (-.0280, .076, -.003)]; ends = (.011, .004, -.004, -.0115)
way = [[(.0310, .119, -.012), (.0350, .137, -.031), (.0385, .139, -.052)], [(.0100, .118, -.028), (.0130, .101, -.056), (.0165, .077, -.054)], [(-.0095, .108, -.031), (-.0055, .089, -.057), (.0000, .066, -.052)], [(-.0280, .092, -.030), (-.0215, .076, -.050), (-.0145, .058, -.044)]]
for (x, y, z), o, w, rest in zip(base, ends, (.0092, .0094, .0088, .0078), way):
    f.bone(palm, B(o, .004, 0), B(x, y - .004, z), bk, (.0130, .0120), (.0110, .0105), .012, .85); pts = [B(x, y, z)] + [B(*q) for q in rest]; c = unit(np.cross(pts[1] - pts[0], pts[2] - pts[1])); lat = c if np.dot(np.cross(c, unit(pts[1] - pts[0])), bk) > 0 else -c
    FM.append((pts, lat, w)); fingers = Flesh.blend(fingers, f.finger(pts, lat, w), .0012); f.lump(fingers, pts[0] + bk * .0010, (w * .98, w * .98, w * .95), .005)
f.lump(palm, B(.022, .036, -.012), (.0150, .0290, .0130), .009, (unit(th - fw * .45), unit(fw + th * .45), bk)); hand = Flesh.blend(palm, fingers, .006)
T = [B(.020, .020, -.008), B(.046, .058, -.024), B(.0510, .096, -.043), B(.0400, .127, -.0575)]; thumb = f.empty(); tup = unit(th * .8 + bk * .45)
f.bone(thumb, T[0], T[1], tup, (.0145, .0130), (.0115, .0110), .006); f.bone(thumb, T[1], T[2], tup, (.0110, .0106), (.0098, .0092), .005); f.bone(thumb, T[2], T[3] - unit(T[3] - T[2]) * .008, tup, (.0100, .0090), (.0086, .0070), .004); f.lump(thumb, T[2] + tup * .0016, (.0104, .0104, .0100), .004)
hand = Flesh.blend(hand, thumb, .010); skinM = f.mesh(hand, 7000, blush([(p[0][0] + bk * .009, .011) for p in FM] + [(FM[0][0][1], .012), (FM[0][0][3], .012), (T[3], .012), (T[2], .010)])); write(skinM, "ArmRMatch", "skin"); tM = skinM.tree(); pen = Mesh()
for (pts, lat, w), ww in zip(FM, (.0011, .0010, .0010, .0009)):                       # the creases over the joints, the fold between two knuckles
    for i in (1, 2): o = unit(np.cross(lat, unit(pts[i + 1] - pts[i - 1]))); o = o if np.dot(o, unit(pts[i] - (pts[i - 1] + pts[i + 1]) / 2)) > 0 else -o; stroke(pen, tM, [pts[i] + o * w * 1.3 + lat * w * k for k in (-.7, 0, .7)], ww * .85, LINE, eye=False, n=8)
for a, b in zip(FM, FM[1:]): m0 = (a[0][0] + b[0][0]) / 2; stroke(pen, tM, [m0 + bk * .012 + fw * d for d in (-.012, .000, .010)], .0011, LINE, eye=False, n=10)
stroke(pen, tM, [T[2] + tup * .013 + unit(np.cross(T[3] - T[1], tup)) * .008 * k for k in (-1, 0, 1)], .0009, LINE, eye=False, n=8); stroke(pen, tM, [B(.034, .072, .004), B(.036, .060, -.004), B(.034, .048, -.006)], .0011, LINE, eye=False, n=12)
for (a, _, wa), (b, _, wb) in zip(FM, FM[1:]):    # where one finger ends and the next begins, from the knuckle to the bend
    stroke(pen, tM, [(a[k] * wb + b[k] * wa) / (wa + wb) + o for k, o in ((0, bk * .010 + fw * .008), (1, bk * .008 + fw * .006), (2, fw * .010))], .0012, LINE, eye=False, n=16)
nail = T[3] - unit(T[3] - T[2]) * .006 + tup * .0085; blot(pen, tM, nail, tup, .0062, "#d9ab88", 1.25, T[3] - T[2]); drop(pen, tM, B(.004, .060, .02), .0026, None, False)
PM = (FM[0][0][3] + T[3]) / 2; mw = unit(th * .42 + fw * .62 + bk * .66); stick = Mesh(); tube(stick, [PM - mw * .014, PM + mw * .030, PM + mw * .068], .0021, lin("#c9ab7c"), 6); tube(stick, [PM + mw * .066, PM + mw * .078], .0024, lin("#1c1512"), 6); write(stick, "ArmRMatch", "leather")
node("MatchTip", PM + mw * .078, "ArmRMatch"); fold = pen; tSM, *_ = sleeve("ArmRMatch", ARMO, RR, unit(V(-1, 1, 0)), FR, .010)
for q in ([(1050, 960), (1090, 900), (1150, 862), (1120, 905), (1088, 960), (1080, 1020), (1060, 1020)], [(1140, 1000), (1170, 930), (1230, 890), (1200, 940), (1190, 1010), (1160, 1060)]): spatch(tSM, q, CLOTH_DARK, .40, P)
spatch(tSM, [(1100, 846), (1140, 838), (1170, 852), (1130, 854), (1106, 868)], CLOTH_PALE, .40, P); write(pen, "ArmRMatch", "line")
# a flame of its own for the lantern: a little cup of oil on a stem, behind the coals
WICK = O + V(0, y3 + .034, -.012); cup = Mesh(); lathe(cup, WICK, UP, [(0, -.036), (.0030, -.036), (.0026, -.012), (.0105, -.008), (.0120, -.001), (.0095, -.001), (.0085, -.003), (0, -.003)], lin(BRASS, .8), 14); tube(cup, [WICK + V(0, -.004, 0), WICK + V(.0004, .004, 0)], .0016, lin("#17110f"), 5); write(cup, "Lantern", "iron", 40); node("Wick", drawn(WICK + V(0, .004, 0)), "Lantern")

total = 0
for w, m, n in PIECES: total += n; print(f"{w:10s} {m:8s} {n:6d}")
print("triangles", total)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False)

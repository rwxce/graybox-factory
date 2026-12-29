"""The pieces of the drowned city: house fronts, homes, signs, furniture, growths and what stands in the streets.
Blender --background --python-exit-code 1 --python models/city.build.py -- src/assets/models/city.glb

Metres, z up, the front of every piece faces -y (+z in the game) and its foot is at the origin.
Materials, each one a batch in src/view/city.js:
  stone   the painted wall, laid by position in the world     roof    slates, uv in metres
  paint   everything with a plain colour (wood, iron, dressed stone, weed, shell); uv.y 1 = held, 0 = hangs free
  inside  rooms and panes; uv.x 0 surface, 1 window pane, 2 flame or ember"""
import bpy, math, os, random, subprocess, sys, tempfile
from mathutils import Vector, Matrix, noise

R = random.Random(13)
OUT = sys.argv[sys.argv.index("--") + 1]
MATS = {}
FAR = 0  # building the version for the distance: 1 plain boxes, nothing small; 2, "_least", for a phone and over 45 m away: nothing under 0.6 m
LIT = False  # building the light version of a home: its window glows, so the bars across it and what stands behind them are seen from far and stay

def lin(h):
    if not isinstance(h, str): return h
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
def shade(c, k): return tuple(min(1.0, v * k) for v in lin(c))

# Colours before the moon: the game multiplies them by its light or its shadow.
DRESS, DRESS2, WOOD, WOOD2, IRON, RUST = "#8a9d98", "#6f8682", "#6a6258", "#4d4a47", "#3c4248", "#6b4f42"
WEED, WEED2, SHELL, SHELL2, FRAME = "#66734a", "#47553a", "#ddd2ba", "#b9ae98", "#46505c"
PLASTER, PLASTER2, CLOTH, CHAIR, OAK, BRASS = "#c9a878", "#a98558", "#efe0c4", "#33201c", "#8a5c38", "#c08a3e"

class Piece:
    def __init__(s, name): s.name, s.f = name, []  # (material, points, colour, uvs, smooth)
    def poly(s, mat, pts, col, uv=None, smooth=False): s.f.append((mat, [Vector(p) for p in pts], lin(col), uv or [(0, 0.25 if mat == "inside" and col in (PLASTER, PLASTER2) else 1)] * len(pts), smooth))
    def box(s, mat, c, size, col, bevel=0.02, rot=(0, 0, 0), taper=1.0, wob=0.0, kind=0, back=True, uv=False):
        """A box with its edges cut and its corners a little off: 44 triangles, or 12 when it is thin or far."""
        if FAR and max(size) < (0.35, 0.6)[FAR - 1] and not (LIT and mat == "inside" and (kind == 2 or max(size) >= 0.3)): return
        if FAR or bevel <= 0.013 or min(size) < 0.045: bevel = 0
        h = [v / 2 for v in size]; b = min(bevel, *(v * 0.45 for v in h)); M = Matrix.Translation(c) @ (Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X"))
        off = {(i, j, k): Vector((R.uniform(-wob, wob), R.uniform(-wob, wob), R.uniform(-wob, wob))) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)}
        def v(i, j, k, axis):
            t = taper if k > 0 else 1.0; p = [i * h[0] * t, j * h[1] * t, k * h[2]]
            for a, sgn in enumerate((i, j, k)):
                if a != axis: p[a] -= sgn * b
            return M @ (Vector(p) + off[i, j, k])
        col = shade(col, R.uniform(0.9, 1.08)); edge = shade(col, 1.1)
        def face(pts, cl, n):
            n = M.to_3x3() @ Vector(n)
            if (pts[1] - pts[0]).cross(pts[2] - pts[0]).dot(n) < 0: pts = pts[::-1]
            uvs = [(p.x / 3, p.z / 3) for p in pts] if uv else [(kind, 1)] * len(pts)
            s.poly(mat, pts, cl, uvs)
        S = (-1, 1)
        for d in S:
            face([v(d, *q, 0) for q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], col, (d, 0, 0))
            if back or d < 0: face([v(q[0], d, q[1], 1) for q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], col, (0, d, 0))
            face([v(*q, d, 2) for q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], col, (0, 0, d))
        for i in S if bevel else ():
            for j in S:
                if not back and j > 0: face([v(-1, -1, i, 1), v(1, -1, i, 1), v(1, -1, i, 2), v(-1, -1, i, 2)], edge, (0, -1, i)); continue
                face([v(i, j, -1, 0), v(i, j, 1, 0), v(i, j, 1, 1), v(i, j, -1, 1)], edge, (i, j, 0))
                if not back:
                    face([v(i, -1, j, 0), v(i, -1, j, 1), v(i, -1, j, 2)], edge, (i, -1, j)); continue
                face([v(i, -1, j, 0), v(i, 1, j, 0), v(i, 1, j, 2), v(i, -1, j, 2)], edge, (i, 0, j))
                face([v(-1, i, j, 1), v(1, i, j, 1), v(1, i, j, 2), v(-1, i, j, 2)], edge, (0, i, j))
                for k in S: face([v(i, j, k, 0), v(i, j, k, 1), v(i, j, k, 2)], edge, (i, j, k))
    def tube(s, mat, pts, r, col, n=6, kind=0, r2=None, cap=True):
        pts = [Vector(p) for p in pts]; rings = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(Vector((0, 1, 0.01)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized(); b = d.cross(a)
            q = r + ((r2 if r2 is not None else r) - r) * i / max(1, len(pts) - 1)
            rings.append([p + (a * math.cos(t) + b * math.sin(t)) * q for t in (k * math.tau / n for k in range(n))])
        for A, B in zip(rings, rings[1:]):
            for k in range(n): s.poly(mat, [A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]], col, [(kind, 1)] * 4, n > 5)
        if cap: s.poly(mat, rings[0][::-1], col, [(kind, 1)] * n); s.poly(mat, rings[-1], col, [(kind, 1)] * n)
    def lathe(s, mat, c, prof, col, n=8, kind=0, M=None, smooth=True, cols=None):
        M = M or Matrix.Identity(4); c = Vector(c); at = lambda r, z, k: c + (M @ Vector((r * math.cos(k * math.tau / n), r * math.sin(k * math.tau / n), z)))
        for i, ((r0, z0), (r1, z1)) in enumerate(zip(prof, prof[1:])):
            for k in range(n):
                q = [at(r0, z0, k), at(r0, z0, k + 1), at(r1, z1, k + 1), at(r1, z1, k)]
                if r0 < 1e-4: q = q[1:]
                elif r1 < 1e-4: q = q[:3]
                s.poly(mat, q, cols[i] if cols else col, [(kind, 1 if kind or mat != "inside" else 3)] * len(q), smooth)  # 3: a small round thing, with a light and a dark side
    def slab(s, mat, outline, y0, y1, col, edge=None):
        """A flat shape in the x-z plane with thickness: signs, gables."""
        n = len(outline); s.poly(mat, [(x, y0, z) for x, z in outline], col); s.poly(mat, [(x, y1, z) for x, z in outline][::-1], col)
        for i in range(n): (a, b), (c, d) = outline[i], outline[(i + 1) % n]; s.poly(mat, [(a, y0, b), (a, y1, b), (c, y1, d), (c, y0, d)], edge or shade(col, 1.3))
    def add(s, other, at=(0, 0, 0), turn=0.0, scale=1.0):
        M = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(scale, 4)
        for m, p, c, u, sm in other.f: s.f.append((m, [M @ q for q in p], c, u, sm))
    def crook(s, lean=0.0, seed=0.0, amount=0.035, foot=3.0):
        """Nothing in this city is straight: a slow bend, and a lean that starts above the ground floor."""
        for _, pts, *_ in s.f:
            for p in pts:
                k = min(1, p.z / foot); n = noise.noise(Vector((p.x * 0.5 + seed, p.z * 0.45, seed)))
                p.x += (n * amount * 2 + lean * max(0, p.z - foot)) * k; p.y += (noise.noise(Vector((p.x * 0.45, p.z * 0.6, seed + 7))) * amount * 1.6 - 0.012 * max(0, p.z - foot)) * k
    def build(s):
        me = bpy.data.meshes.new(s.name); verts, faces, keys = [], [], {}
        for n, (_, pts, _, _, sm) in enumerate(s.f):
            f = []
            for p in pts:
                at = (round(p.x, 4), round(p.y, 4), round(p.z, 4)); k = at if sm else (n, at)  # only round things share corners
                if k not in keys: keys[k] = len(verts); verts.append(at)
                f.append(keys[k])
            faces.append(f)
        good = [i for i, f in enumerate(faces) if len(set(f)) == len(f)]
        me.from_pydata(verts, [], [faces[i] for i in good]); names = sorted({s.f[i][0] for i in good})
        for n in names:
            if n not in MATS: MATS[n] = bpy.data.materials.new(n)
            me.materials.append(MATS[n])
        uv = me.uv_layers.new(name="UVMap"); col = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
        for f, i in zip(me.polygons, good):
            m, _, c, u, sm = s.f[i]; f.material_index = names.index(m); f.use_smooth = sm
            for k, l in enumerate(f.loop_indices): uv.data[l].uv = u[k]; col.data[l].color = (*c, 1)
        me.color_attributes.active_color = col
        ob = bpy.data.objects.new(s.name, me); bpy.context.collection.objects.link(ob)
        me.calc_loop_triangles(); return len(me.loop_triangles)

# ---------- parts of a front ----------
def wall(p, x0, x1, z0, z1, holes, y=0.0, deep=0.3, step=1.1):
    """A front with holes: hole = (centre, sill, wide, high, arch height)."""
    xs = {x0, x1}; zs = {z0, z1}
    for c, b, w, h, a in holes: xs |= {c - w / 2, c + w / 2}; zs |= {b, b + h}
    def fill(v):
        v = sorted(q for q in v if q is not None); o = [v[0]]
        for a, b in zip(v, v[1:]):
            n = max(1, round((b - a) / step)); o += [a + (b - a) * i / n for i in range(1, n + 1)]
        return o
    xs, zs = fill([x for x in xs if x0 <= x <= x1]), fill([z for z in zs if z0 <= z <= z1])
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            mx, mz = (a + b) / 2, (c + d) / 2
            if any(abs(mx - h[0]) < h[2] / 2 and h[1] < mz < h[1] + h[3] for h in holes): continue
            p.poly("stone", [(a, y, c), (b, y, c), (b, y, d), (a, y, d)], "#ffffff")
    for c, b, w, h, a in holes:
        l, r, t = c - w / 2, c + w / 2, b + h - a; dk = "#5c6b69"
        p.poly("stone", [(l, y, b), (l, y, t), (l, y + deep, t), (l, y + deep, b)][::-1], dk); p.poly("stone", [(r, y, b), (r, y, t), (r, y + deep, t), (r, y + deep, b)], dk)
        p.poly("stone", [(l, y, b), (r, y, b), (r, y + deep, b), (l, y + deep, b)], "#ffffff")
        n = 7 if a else 1; arc = [(c - w / 2 * math.cos(math.pi * i / n), t + a * math.sin(math.pi * i / n)) for i in range(n + 1)]
        for (ax, az), (bx, bz) in zip(arc, arc[1:]):
            p.poly("stone", [(ax, y, az), (ax, y + deep, az), (bx, y + deep, bz), (bx, y, bz)][::-1], dk)
            if a: p.poly("stone", [(ax, y, az), (bx, y, bz), (bx, y, b + h), (ax, y, b + h)], "#ffffff")

def surround(p, c, b, w, h, a, y=0.0, sill=True):
    """Dressed stones round an opening."""
    z = b; t = b + h - a; i = 0
    while z < t - 0.1:
        k = min(R.uniform(0.26, 0.42), t - z)
        for s in (-1, 1): q = R.choice((0.22, 0.27)); p.box("paint", (c + s * (w / 2 + q / 2 - 0.02), y + 0.025, z + k / 2), (q, 0.09, k - 0.006), DRESS2, 0.016, wob=0.004, back=False)
        z += k; i += 1
    n = 7
    if a:
        for i in range(n):
            g = math.pi * (i + 0.5) / n; x, zz = -math.cos(g), math.sin(g); ln = 0.3 if i != n // 2 else 0.42
            p.box("paint", (c + x * (w / 2 + ln / 2 - 0.02), y + 0.015, t + zz * (a + ln / 2 - 0.02)), (math.pi * w / 2 / n + 0.05, 0.11, ln), DRESS2, 0.016, rot=(0, math.atan2(x, zz), 0), wob=0.008, back=False)
    else:
        for i in range(3): p.box("paint", (c + (i - 1) * (w + 0.4) / 3, y - 0.015, t + 0.13), ((w + 0.4) / 3 - 0.01, 0.13, 0.27), DRESS, 0.02, rot=(0, (i - 1) * 0.06, 0), wob=0.01, back=False)
    if sill: p.box("paint", (c, y - 0.06, b - 0.06), (w + 0.42, 0.28, 0.13), DRESS, 0.03, rot=(0, R.uniform(-0.02, 0.02), 0), wob=0.01)

def window(p, c, b, w, h, a=0.0, cols=2, rows=3, y=0.0, shutters=0.4, pane=True, set_in=0.17):
    if FAR and not LIT: cols, rows = min(cols, 2), 1  # thin bars far away are only noise
    fy = y + set_in
    if pane:
        n = 6 if a else 1; t = b + h - a; arc = [(c - w / 2 * math.cos(math.pi * i / n), t + a * math.sin(math.pi * i / n)) for i in range(n + 1)] if a else [(c - w / 2, t), (c + w / 2, t)]
        p.poly("inside", [(c - w / 2, fy + 0.03, b), (c + w / 2, fy + 0.03, b)] + [(x, fy + 0.03, z) for x, z in arc[::-1]], "#ffffff", [(1, 0), (1, 0)] + [(1, 1)] * len(arc))
    k = 0.07
    for s in (-1, 1): p.box("paint", (c + s * (w / 2 - k / 2), fy, b + h / 2), (k, 0.09, h), FRAME, 0.012)
    for z in (b + k / 2, b + h - k / 2): p.box("paint", (c, fy, z), (w, 0.1, k), FRAME, 0.012)
    for i in range(1, cols): p.box("paint", (c + w * (i / cols - 0.5), fy, b + h / 2), (0.04, 0.05, h - k), FRAME, 0.01)
    for i in range(1, rows): p.box("paint", (c, fy, b + h * i / rows), (w - k, 0.045, 0.036), FRAME, 0.01)
    for s in (-1, 1):
        if R.random() < shutters:
            hang = R.choice((0, 0, 0.09)); q = Piece("")
            for j in range(4): q.box("paint", ((j - 1.5) * 0.13, 0, 0), (0.122, 0.035, h * R.uniform(0.95, 1.0)), WOOD2, 0.01)
            for z in (-h * 0.32, h * 0.32): q.box("paint", (0, -0.03, z), (0.5, 0.03, 0.09), WOOD, 0.01)
            for m, pts, *_ in q.f:
                for v in pts: v.rotate(Matrix.Rotation(hang * s, 3, "Y"))
            p.add(q, (c + s * (w / 2 + 0.3), y - 0.06, b + h / 2 - abs(hang) * 0.6))

def door(p, c, w, h, a, y=0.0):
    for i in range(5): p.box("paint", (c + (i - 2) * w / 5, y + 0.12, h / 2), (w / 5 - 0.012, 0.05, h - R.uniform(0, 0.03)), WOOD2, 0.012, back=False)
    for z in (0.5, h * 0.62): p.box("paint", (c - w * 0.1, y + 0.08, z), (w * 0.75, 0.025, 0.07), IRON, 0.01)
    p.tube("paint", [(c + w * 0.3, y + 0.08, 1.1), (c + w * 0.3, y + 0.03, 1.02), (c + w * 0.3, y + 0.08, 0.95)], 0.014, RUST, 5)
    p.box("paint", (c, y - 0.13, 0.07), (w + 0.5, 0.4, 0.15), DRESS2, 0.04, wob=0.02)

def body(p, x0, x1, top, deep, y=0.0, base=0.0, sides=(0, 0)):
    """sides: from which height the left and the right one exist; a room may open on the next."""
    a, b = x0 + 0.06, x1 - 0.06; m = (base + top) / 2
    for z0, z1 in ((base, m), (m, top)):
        l, r = max(z0, sides[0]), max(z0, sides[1])
        if l < z1: p.poly("stone", [(a, y, l), (a, y, z1), (a, deep, z1), (a, deep, l)], "#dfe6e4")
        if r < z1: p.poly("stone", [(b, y, r), (b, deep, r), (b, deep, z1), (b, y, z1)], "#dfe6e4")
        p.poly("stone", [(b, deep, z0), (a, deep, z0), (a, deep, z1), (b, deep, z1)], "#cfd8d6")

def quoins(p, x, side, top, y=0.0, base=0.0):
    z = base; i = 0
    while z < top - 0.2:
        k = R.uniform(0.34, 0.5); w = (0.24, 0.4)[i % 2]
        if R.random() < 0.88: p.box("paint", (x - side * w / 2, y + 0.005, z + k / 2), (w, 0.07, k - 0.008), DRESS2, 0.016, wob=0.005, back=False)
        z += k; i += 1

def cornice(p, x0, x1, z, y=0.0, out=0.12):
    x = x0
    while x < x1 - 0.05:
        k = min(R.uniform(0.5, 0.95), x1 - x); p.box("paint", (x + k / 2, y - out / 2, z), (k - 0.015, out + 0.1, 0.16), DRESS2, 0.03, wob=0.012, back=False); x += k

def roof(p, quad, thick=0.12, rag=0.6):
    """quad: eave left, eave right, ridge right, ridge left. Sags in the middle; the lowest slates are ragged."""
    a, b, c, d = [Vector(q) for q in quad]; nx = max(2, round((b - a).length / 0.9)); nz = 3; run = ((d + c) / 2 - (a + b) / 2).length; n = (b - a).cross(d - a).normalized()
    def at(i, j):
        u, v = i / nx, j / nz; return (a.lerp(b, u)).lerp(d.lerp(c, u), v) + n * (-0.16 * math.sin(math.pi * u) * v - 0.08 * math.sin(math.pi * v) + R.uniform(-0.025, 0.025))
    g = [[at(i, j) for j in range(nz + 1)] for i in range(nx + 1)]; w = (b - a).length
    for i in range(nx):
        for j in range(nz): p.poly("roof", [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]], shade("#ffffff", R.uniform(0.85, 1)), [(w * u / nx / 3, run * v / nz / 3) for u, v in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))])
        p.poly("paint", [g[i][0] - n * thick, g[i + 1][0] - n * thick, g[i + 1][0], g[i][0]], DRESS2); p.poly("paint", [g[i][0] - n * thick, g[i][nz] - n * thick, g[i + 1][nz] - n * thick, g[i + 1][0] - n * thick], WOOD2)
    for i, s in ((0, 1), (nx, -1)):
        for j in range(nz): q = [g[i][j], g[i][j + 1], g[i][j + 1] - n * thick, g[i][j] - n * thick]; p.poly("paint", q if s < 0 else q[::-1], DRESS2); p.poly("paint", q if s > 0 else q[::-1], DRESS2)
    along = (b - a).normalized(); down = (a - d).normalized(); x = 0.0; ang = math.atan2(-down.z, math.hypot(down.x, down.y))
    turn = math.atan2(along.y, along.x)
    while x < w - 0.1:
        k = R.uniform(0.2, 0.34)
        if R.random() < rag: o = a + along * (x + k / 2) + down * R.uniform(0.02, 0.1) + n * 0.02; p.box("paint", o, (k - 0.02, 0.3, 0.035), "#7c8d90", 0.01, rot=(ang, R.uniform(-0.05, 0.05), turn))
        x += k

def chimney(p, x, y, z, h=1.5, w=0.7):
    if FAR: p.box("paint", (x, y, z + h / 2), (w, w * 0.8, h), DRESS2); return
    p.box("paint", (x, y, z + h / 2), (w, w * 0.8, h), DRESS2, 0.03, rot=(0, R.uniform(-0.05, 0.05), 0), taper=0.92, wob=0.03); p.box("paint", (x, y, z + h), (w + 0.16, w * 0.8 + 0.16, 0.16), DRESS, 0.03, wob=0.02)
    for s in (-1, 1): p.lathe("paint", (x + s * w * 0.22, y, z + h + 0.05), [(0.11, 0), (0.09, 0.3 + R.uniform(0, 0.2)), (0.12, 0.42), (0.0, 0.42)], RUST, 6)

def roofed(p, x0, x1, top, deep, kind, rise):
    m = (x0 + x1) / 2; o = 0.35
    if kind == "gable":
        for s in (0, 1): pass
        n = 4; zs = [i / n for i in range(n + 1)]; w = (x1 - x0) / 2
        for a, b in zip(zs, zs[1:]):
            p.poly("stone", [(m - w * (1 - a), 0, top + rise * a), (m + w * (1 - a), 0, top + rise * a), (m + w * (1 - b), 0, top + rise * b), (m - w * (1 - b), 0, top + rise * b)][: 4 if b < 1 else 3], "#ffffff")
        p.poly("stone", [(x1, deep, top), (x0, deep, top), (m, deep, top + rise)], "#cfd8d6")
        k = o * rise / w * 0.6; e = 0.02
        roof(p, [(x0 - o * 0.6, deep + o, top - k), (x0 - o * 0.6, -o, top - k), (m + e, -o, top + rise + 0.06), (m + e, deep + o, top + rise + 0.06)]); roof(p, [(x1 + o * 0.6, -o, top - k), (x1 + o * 0.6, deep + o, top - k), (m - e, deep + o, top + rise + 0.06), (m - e, -o, top + rise + 0.06)])
        surround(p, m, top + rise * 0.2, 0.5, 0.75, 0.25); wx = m
        p.poly("inside", [(m - 0.25, -0.01, top + rise * 0.2), (m + 0.25, -0.01, top + rise * 0.2), (m + 0.25, -0.01, top + rise * 0.2 + 0.55), (m, -0.01, top + rise * 0.2 + 0.75), (m - 0.25, -0.01, top + rise * 0.2 + 0.55)], "#ffffff", [(1, 0), (1, 0), (1, 1), (1, 1), (1, 1)])
    else:
        h = deep / 2
        for x, s in ((x0 + 0.06, 1), (x1 - 0.06, -1)): q = [(x, 0, top), (x, h, top + rise), (x, deep, top)]; p.poly("stone", q if s > 0 else q[::-1], "#dfe6e4")
        k = o * rise / h
        roof(p, [(x0 - 0.08, -o, top - k), (x1 + 0.08, -o, top - k), (x1 + 0.08, h + 0.02, top + rise + 0.05), (x0 - 0.08, h + 0.02, top + rise + 0.05)]); roof(p, [(x1 + 0.08, deep + o, top - k), (x0 - 0.08, deep + o, top - k), (x0 - 0.08, h - 0.02, top + rise + 0.05), (x1 + 0.08, h - 0.02, top + rise + 0.05)], rag=0)
        for i in range(max(2, int((x1 - x0) / 0.5))): p.box("paint", (x0 + 0.25 + i * 0.5, h, top + rise + 0.08 - 0.16 * math.sin(math.pi * (i * 0.5 + 0.25) / (x1 - x0))), (0.46, 0.3, 0.14), DRESS2, 0.04, wob=0.015)

TOTAL = {}
def done(p): TOTAL[p.name] = p.build()

# ---------- house fronts: 5 m deep ----------
def bay(name, *a, **k):
    global R, FAR
    for FAR in (0, 2, 1): R = random.Random(name); front(name + ("", "_far", "_least")[FAR], *a, **k)  # 1 goes last: the pieces after go on with its dice
    FAR = 0
def front(name, w, floors, kind, rise, ground, lean, seed, cols=1, jut=0.0, chim=None, shut=0.45):
    p = Piece(name); x0, x1 = -w / 2, w / 2; top = floors[-1]; D = 5.0; holes = []
    if ground[0] == "arch": holes.append((ground[1], 0.0, 1.35, 2.55, 0.6))
    if ground[0] == "door": holes.append((ground[1], 0.0, 1.05, 2.15, 0.0))
    if ground[0] == "shop": holes.append((ground[1], 0.9, 1.7, 1.5, 0.0))
    if len(ground) > 2: holes.append((ground[2], 1.15, 0.75, 1.15, 0.0))
    low = list(holes); f0 = floors[0]; up = []
    if FAR:  # seen from behind too, when the sea goes down: dark windows on its back
        for a, b in zip(floors, floors[1:]):
            z = a + .62 + min(1.45, b - a - 1.0) / 2; hh = min(1.45, b - a - 1.0)
            for x in (-w * .24, w * .24): p.box("paint", (x, D + .002, z), (.85, .03, hh), "#1b2a31"); p.box("paint", (x, D + .01, z - hh / 2 - .06), (1.05, .06, .12), "#8fa09c")
    for a, b in zip(floors, floors[1:]):
        for i in range(cols): c = (i - (cols - 1) / 2) * w / cols * 0.95 + R.uniform(-0.12, 0.12); hh = min(1.55, b - a - 1.0); up.append((c, a + 0.62, 0.85, hh, R.choice((0.0, 0.0, 0.2))))
    wall(p, x0, x1, 0, f0, low); wall(p, x0, x1, f0, top, up, y=-jut)
    if jut:
        p.poly("stone", [(x0, 0, f0), (x0, -jut, f0), (x1, -jut, f0), (x1, 0, f0)][::-1], "#8fa09c")
        for s in (x0, x1): q = [(s, -jut, f0), (s, 0.1, f0), (s, 0.1, top), (s, -jut, top)]; p.poly("stone", q if s > 0 else q[::-1], "#dfe6e4")
        for i in range(4): p.box("paint", (x0 + w * (i + 0.5) / 4, -jut / 2, f0 - 0.13), (0.16, jut + 0.12, 0.24), WOOD2, 0.03, wob=0.01)
    for h in low:
        surround(p, *h, sill=h[1] > 0)
        if h[1] == 0: door(p, h[0], h[2], h[3], h[4])
        else: window(p, *h, cols=3 if h[2] > 1.2 else 2, rows=3, shutters=0 if h[2] > 1.2 else shut)
    for h in up: surround(p, *h, y=-jut); window(p, *h, y=-jut, shutters=shut)
    body(p, x0, x1, top, D); quoins(p, x0 + 0.03, -1, f0 if jut else top); quoins(p, x1 - 0.03, 1, f0 if jut else top)
    if not jut: cornice(p, x0, x1, f0 + 0.05)
    cornice(p, x0, x1, top - 0.1, y=-jut, out=0.16)
    if kind == "ruin":
        for i in range(9):
            hh = (0.35 + 1.15 * abs(math.sin(i * 0.75 + seed))) * (1 if len(floors) > 1 else 0.5); x = x0 + w * (i + 0.5) / 9; z = top
            while z < top + hh: k = R.uniform(0.3, 0.42); p.box("paint", (x, 0.2, z + k / 2), (w / 9 + 0.02, 0.42, k + 0.02), DRESS2, 0.02, wob=0.008); z += k
        p.poly("stone", [(x0, 0.4, top), (x1, 0.4, top), (x1, D, top - 0.8), (x0, D, top - 0.8)], "#5f7370")
        for i in range(3): p.box("paint", (x0 + w * (i + 0.7) / 3.5, 1.6, top + 0.2), (0.16, 3.2, 0.18), WOOD2, 0.03, rot=(R.uniform(0.1, 0.3), 0, R.uniform(-0.1, 0.1)))
    else: roofed(p, x0, x1, top, D, kind, rise)
    if chim: chimney(p, x0 + w * chim[0], chim[1], chim[2])
    p.crook(lean, seed); done(p)

bay("bayA", 3.2, [3.1, 6.3], "gable", 2.3, ("arch", 0.35), 0.012, 1.0, chim=(0.16, 2.4, 6.4), shut=0.6)
bay("bayB", 3.8, [2.9, 5.5, 8.3], "eaves", 1.9, ("door", -0.9, 0.9), -0.008, 2.3, cols=2, chim=(0.85, 2.5, 9.2))
bay("bayC", 3.0, [3.2, 6.0, 8.6], "gable", 2.6, ("shop", 0.0), 0.015, 3.7, jut=0.35)
bay("bayD", 3.6, [2.8, 5.2], "eaves", 1.7, ("arch", -0.4), -0.018, 4.1, cols=2, jut=0.4, chim=(0.2, 2.5, 6.2), shut=0.3)
bay("bayE", 3.4, [3.1, 5.8], "ruin", 0, ("arch", 0.0), 0.01, 5.9)
bay("bayF", 3.4, [3.0, 5.6, 8.0], "eaves", 2.3, ("shop", 0.1), 0.02, 6.4, cols=2, chim=(0.5, 2.5, 9.8), shut=0.7)

bay("bayG", 3.4, [2.8, 4.4], "eaves", 1.4, ("arch", -0.5, 0.95), -0.01, 7.7, cols=2, chim=(0.8, 2.5, 5.2), shut=0.5)
bay("bayH", 3.6, [2.75], "eaves", 0.95, ("door", -0.75, 0.75), 0.012, 8.3, chim=(0.2, 3.2, 3.5), shut=0.5)
bay("bayI", 3.3, [2.5], "ruin", 0, ("arch", 0.2), -0.01, 9.1)

# A strip to close what is left between two fronts.
p = Piece("pier"); wall(p, -0.5, 0.5, 0, 5.6, []); body(p, -0.5, 0.5, 5.6, 5.0); quoins(p, 0.47, 1, 5.6); quoins(p, -0.47, -1, 5.6)
for i in range(4): p.box("paint", (R.uniform(-0.25, 0.25), 0.3 + i * 1.3, 5.7), (0.7, 1.1, 0.3 + R.uniform(0, 0.3)), DRESS2, 0.05, wob=0.05)
done(p)

# ---------- a home: the room you walk into (x -2.3..2.3) and, beyond a low rail, the parlour behind the big window ----------
WX, WB, WW, WH = 3.75, 1.27, 2.8, 2.6
def outside(name, low):
    """low: no upper floor, for the side of the street where the sea must stand over the roofs."""
    p = Piece(name); t0, t1 = (3.7, 4.5) if low else (5.2, 6.5); ups = [] if low else [(-0.95, 3.75, 0.75, 1.0, 0), (0.75, 3.75, 0.75, 1.0, 0)]; high = [] if low else [(2.8, 4.75, 0.85, 1.25, 0.0), (4.7, 4.75, 0.85, 1.25, 0.0)]
    wall(p, -2.6, 1.7, 0, t0, [(0, 0, 1.5, 2.6, 0.55), *ups], deep=0.4); surround(p, 0, 0, 1.5, 2.6, 0.55, sill=False)
    for h in ups: surround(p, *h); window(p, *h[:4])
    wall(p, 1.66, 5.8, 0, t1, [(WX, WB, WW, WH, 0), *high], deep=0.4); surround(p, WX, WB, WW, WH, 0); window(p, WX, WB, WW, WH, cols=3, rows=3, shutters=0, pane=False)
    for h in high: surround(p, *h); window(p, *h, shutters=0.5)
    body(p, -2.6, 1.72, t0, 5.35, sides=(0, 9)); body(p, 1.68, 5.8, t1, 5.35, sides=(4.05, 0)); p.poly("stone", [(1.7, 0, t0), (1.7, 0, t1), (1.7, 5.35, t1), (1.7, 5.35, t0)], "#dfe6e4")
    quoins(p, -2.57, -1, t0); quoins(p, 5.77, 1, t1); cornice(p, 1.8, 5.8, t1 - 0.1, out=0.16); cornice(p, -2.6, 1.6, t0 - 0.1, out=0.16)
    if not low: cornice(p, -2.6, 1.6, 3.35); cornice(p, 1.8, 5.8, 4.25)
    roofed(p, -2.6, 1.7, t0, 5.35, "eaves", 0.8 if low else 1.7); roofed(p, 1.7, 5.8, t1, 5.35, "eaves" if low else "gable", 0.8 if low else 2.3); chimney(p, 0.9, 3.4, 4.1 if low else 6.0, 1.0 if low else 1.7)
    p.crook(0.0, 8.8, 0.02); return p
I = "inside"
def homes(end=""):
    p = outside("home" + end, False)
    q = Piece("")
    def face(pts, c, n=3):  # a wall of the room, in patches so its light has where to fall
        a, b, c2, d = [Vector(v) for v in pts]
        for i in range(n):
            for j in range(2): q.poly(I, [a.lerp(b, u).lerp(d.lerp(c2, u), v) for u, v in ((i / n, j / 2), ((i + 1) / n, j / 2), ((i + 1) / n, (j + 1) / 2), (i / n, (j + 1) / 2))], c)
    face([(-2.3, 0.4, 0), (-2.3, 5.2, 0), (-2.3, 5.2, 2.95), (-2.3, 0.4, 2.95)], PLASTER); face([(-2.3, 5.2, 0), (2.3, 5.2, 0), (2.3, 5.2, 2.95), (-2.3, 5.2, 2.95)], PLASTER)
    face([(2.3, 5.2, 0), (2.3, 3.6, 0), (2.3, 3.6, 2.95), (2.3, 5.2, 2.95)], PLASTER, 1); face([(2.3, 3.6, 0), (5.5, 3.6, 0), (5.5, 3.6, 4.0), (2.3, 3.6, 4.0)], PLASTER); face([(5.5, 3.6, 0), (5.5, 0.4, 0), (5.5, 0.4, 4.0), (5.5, 3.6, 4.0)], PLASTER)
    q.poly(I, [(-2.3, 0.4, 2.95), (-2.3, 5.2, 2.95), (2.3, 5.2, 2.95), (2.3, 0.4, 2.95)], PLASTER2); q.poly(I, [(2.3, 0.4, 4.0), (2.3, 3.6, 4.0), (5.5, 3.6, 4.0), (5.5, 0.4, 4.0)], PLASTER2); q.poly(I, [(2.3, 3.6, 2.95), (2.3, 0.4, 2.95), (2.3, 0.4, 4.0), (2.3, 3.6, 4.0)], PLASTER2)
    for a, b in ((-2.3, -0.75), (0.75, 2.3)): q.poly(I, [(b, 0.41, 0), (a, 0.41, 0), (a, 0.41, 2.95), (b, 0.41, 2.95)], PLASTER2)
    q.poly(I, [(0.75, 0.41, 2.6), (-0.75, 0.41, 2.6), (-0.75, 0.41, 2.95), (0.75, 0.41, 2.95)], PLASTER2)
    for x0, x1, z0, z1 in ((2.3, 2.35, 0, 4.0), (5.15, 5.5, 0, 4.0), (2.35, 5.15, 0, 1.27), (2.35, 5.15, 3.87, 4.0)): q.poly(I, [(x1, 0.41, z0), (x0, 0.41, z0), (x0, 0.41, z1), (x1, 0.41, z1)], PLASTER2)
    for y in (1.2, 2.4, 3.6, 4.7): q.box(I, (0, y, 2.87), (4.6, 0.18, 0.2), OAK, 0.02)
    for y in (1.2, 2.4): q.box(I, (3.9, y, 3.92), (3.2, 0.16, 0.18), OAK, 0.02)
    for i in range(8): q.box(I, (3.9, 0.6 + i * 0.4, 0.73), (3.2, 0.385, 0.1), OAK, 0.012)
    q.box(I, (2.32, 2.0, 0.39), (0.1, 3.2, 0.78), OAK, 0.02); q.box(I, (2.32, 2.0, 0.82), (0.2, 3.2, 0.09), CHAIR, 0.02)
    for y in (3.55,): q.box(I, (2.32, y, 1.48), (0.16, 0.16, 2.95), OAK, 0.03)
    for i in range(3): q.box(I, (2.1 - i * 0.26, 3.1, 0.27 - i * 0.09), (0.28, 0.8, 0.54 - i * 0.18), OAK, 0.02)
    q.box(I, (0, 5.16, 0.5), (4.6, 0.08, 1.0), OAK, 0.02); q.box(I, (3.9, 3.56, 1.45), (3.2, 0.08, 1.0), OAK, 0.02); q.box(I, (3.9, 3.53, 1.97), (3.2, 0.1, 0.06), CHAIR, 0.015)
    q.box(I, (3.45, 1.15, 0.84), (2.2, 2.0, 0.12), OAK, 0.01)
    # hearth
    for s in (-1, 1): q.box(I, (s * 0.72, 4.8, 0.55), (0.34, 0.8, 1.1), "#8c7a68", 0.03, wob=0.015)
    breast = Piece(""); q.box(I, (0, 4.78, 1.23), (1.95, 0.9, 0.14), "#6b4a34", 0.03, wob=0.01); breast.box(I, (0, 4.95, 2.1), (1.35, 0.55, 1.7), "#9a846a", 0.04, taper=0.82); breast.f = [(m, pts, c, [(0, 0.25)] * len(u), sm) for m, pts, c, u, sm in breast.f]; q.add(breast); q.box(I, (0, 5.05, 0.5), (1.1, 0.3, 1.0), "#2a1d1a", 0.02); q.box(I, (0, 4.7, 0.06), (1.7, 0.95, 0.12), "#6b5c50", 0.03)
    for i in range(3): q.tube(I, [(-0.32, 4.62 + i * 0.1, 0.2 + (i % 2) * 0.08), (0.32, 4.7 + i * 0.08, 0.22 + ((i + 1) % 2) * 0.08)], 0.055, "#3a2018", 6)
    for i in range(7): q.box(I, (R.uniform(-0.28, 0.28), 4.6 + R.uniform(0, 0.25), 0.22 + R.uniform(0, 0.14)), (0.13, 0.11, 0.1), "#ffb347", 0.03, rot=(R.random(), R.random(), 0), kind=2)
    for x, h in ((-0.16, 0.17), (0.02, 0.24), (0.17, 0.15)): q.lathe(I, (x, 4.7, 0.26), [(0.0, 0), (0.07, h * 0.3), (0.045, h * 0.6), (0.0, h)], "#ff9a35", 5, kind=2, smooth=False)
    for x, h, c in ((-0.84, 0.2, "#5f7a72"), (-0.7, 0.13, "#d9cdb4"), (0.8, 0.24, "#8fa39a")): q.lathe(I, (x, 4.5, 1.3), [(0.05, 0), (0.08, h * 0.22), (0.085, h * 0.45), (0.04, h * 0.78), (0.035, h * 0.88), (0.05, h), (0, h * 0.96)], c, 12)
    # The shelf of the embers, over the highest sea: 1.15 m, and some floors lie 0.4 m lower. It uses its own dice, so the rest of the room stays as it was.
    dice = R.getstate(); q.box(I, (0, 4.53, 1.6), (1.34, 0.34, 0.07), "#6b4a34", 0.02); [q.box(I, (s * 0.52, 4.6, 1.47), (0.07, 0.2, 0.2), CHAIR, 0.01) for s in (-1, 1)]; R.setstate(dice)
    # a picture, a coat on its nail, a shelf, curtains, a door left open
    q.box(I, (3.15, 3.54, 2.65), (0.95, 0.06, 0.72), CHAIR, 0.02); q.box(I, (3.15, 3.5, 2.65), (0.8, 0.02, 0.57), "#5f7a72", 0.005); q.box(I, (3.05, 3.485, 2.55), (0.3, 0.01, 0.2), "#d9cdb4", 0.004); q.box(I, (3.3, 3.485, 2.47), (0.4, 0.01, 0.1), "#31505f", 0.004)
    q.box(I, (4.75, 3.35, 1.95), (1.1, 0.4, 1.9), CHAIR, 0.03); q.box(I, (4.75, 3.14, 2.45), (0.95, 0.02, 0.7), "#3d2118", 0.01)
    for z in (2.2, 2.55):
        for i in range(4): q.lathe(I, (4.4 + i * 0.23, 3.12, z), [(0.02, 0), (0.08, 0.03), (0.09, 0.1), (0, 0.1)], CLOTH, 6)
    q.box(I, (-2.2, 2.4, 1.75), (0.16, 1.4, 0.05), OAK, 0.01)
    for i in range(4): q.lathe(I, (-2.18, 1.9 + i * 0.32, 1.78), [(0.07, 0), (0.09, 0.12), (0.05, 0.2), (0, 0.2)], (BRASS, "#8fa39a", CLOTH, "#6b4f42")[i], 7)
    q.box(I, (-2.24, 1.2, 1.3), (0.06, 0.5, 1.0), "#31505f", 0.05, taper=0.6)
    q.box(I, (-2.26, 3.9, 2.5), (0.06, 1.15, 0.85), CHAIR, 0.02); q.box(I, (-2.225, 3.9, 2.5), (0.02, 0.98, 0.68), "#5f7a72", 0.005); q.box(I, (-2.21, 3.75, 2.35), (0.01, 0.4, 0.22), "#d9cdb4", 0.004)
    for x, s in ((2.42, 1), (5.12, -1)):
        for i in range(3): q.box(I, (x + s * i * 0.085, 0.52 + (i % 2) * 0.05, 2.55), (0.1, 0.07, 2.65), "#c98f4e", 0.03)
    # The leaf lies flat on the wall beside the opening: standing out into the room it hid whoever was behind it, and the rules know nothing of it.
    for i in range(4): q.box(I, (-0.98 - i * 0.32, 0.45, 1.15), (0.305, 0.06, 2.25), "#9a7a58", 0.012)
    for z in (0.5, 1.7): q.box(I, (-1.42, 0.49, z), (1.1, 0.03, 0.08), CHAIR, 0.01)
    # The frame of the door, across the finger's width between the stone and the plaster: the street showed through it.
    for s in (-1, 1): q.box(I, (s * 0.812, 0.355, 1.33), (0.11, 0.17, 2.66), OAK, 0.008)
    q.box(I, (0, 0.355, 2.665), (1.72, 0.17, 0.11), OAK, 0.008)
    p.add(q); done(p); p = outside("homeLow" + end, True); p.add(q); done(p)
homes(); keep = R.getstate(); FAR, LIT = 2, True; homes("_least"); FAR, LIT = 0, False; R.setstate(keep)  # the pieces after them keep their dice

# ---------- what tells whose home it was: stands in the parlour, origin on its floor behind the window ----------
def chair(p, at, turn):
    c = Piece("")
    for x in (-0.19, 0.19):
        c.box(I, (x, -0.17, 0.22), (0.045, 0.045, 0.45), CHAIR, 0.008); c.box(I, (x, 0.19, 0.52), (0.05, 0.05, 1.05), CHAIR, 0.01, rot=(0.06, 0, 0))
    c.box(I, (0, 0, 0.46), (0.46, 0.44, 0.05), CHAIR, 0.015); c.box(I, (0, 0.21, 1.0), (0.46, 0.05, 0.12), CHAIR, 0.02)
    for x in (-0.09, 0, 0.09): c.box(I, (x, 0.2, 0.74), (0.035, 0.03, 0.5), CHAIR, 0.006)
    p.add(c, at, turn)
def candles(p, at, n=3):
    big = n > 1
    x, y, z = at; p.lathe(I, at, [(0.1, 0), (0.09, 0.03), (0.02, 0.06), (0.025, 0.2), (0.015, 0.3)], BRASS, 7)
    for i in range(n):
        dx = (i - (n - 1) / 2) * (0.2 if big else 0.15); h = z + (0.36 if big else 0.3) + (0.1 if dx == 0 else 0)
        p.tube(I, [(x, y, z + 0.24), (x + dx * 0.7, y, z + 0.2), (x + dx, y, h)], 0.02 if big else 0.012, CHAIR if big else BRASS, 5); p.tube(I, [(x + dx, y, h), (x + dx, y, h + 0.2)], 0.03 if big else 0.018, "#fff3d6", 6); p.lathe(I, (x + dx, y, h + 0.2), [(0, 0), (0.045, 0.06), (0.03, 0.12), (0, 0.22)], "#ffe2a0", 5, kind=2, smooth=False)
def table(p, w=1.6, d=0.8, cloth=True):
    for x in (-1, 1):
        for y in (-1, 1): p.box(I, (x * (w / 2 - 0.1), y * (d / 2 - 0.1), 0.38), (0.07, 0.07, 0.76), CHAIR, 0.01)
    p.box(I, (0, 0, 0.77), (w, d, 0.05), CLOTH if cloth else OAK, 0.015)
    if cloth:
        n = 14
        for s in (-1, 1):
            for i in range(n): a, b = (i / n - 0.5) * w, ((i + 1) / n - 0.5) * w; z = lambda k: 0.36 + 0.04 * math.sin(k * 2.3); y = lambda k: s * (d / 2 + 0.02 + 0.025 * (k % 2)); f = [(a, s * d / 2, 0.79), (b, s * d / 2, 0.79), (b, y(i + 1), z(i + 1)), (a, y(i), z(i))]; p.poly(I, f if s > 0 else f[::-1], shade(CLOTH, 1.0 if i % 2 else 0.88))
        for s in (-1, 1): f = [(s * w / 2, -d / 2, 0.79), (s * w / 2, d / 2, 0.79), (s * (w / 2 + 0.03), d / 2, 0.42), (s * (w / 2 + 0.03), -d / 2, 0.42)]; p.poly(I, f if s < 0 else f[::-1], shade(CLOTH, 0.85))
def small(name, w=1.0): p = Piece(name); table(p, w, 0.6, False); candles(p, (-w * 0.3, 0.05, 0.8), 1); return p
p = Piece("prop_table"); table(p); candles(p, (0.05, 0.05, 0.8))
for x, y in ((-0.5, -0.28), (0.5, -0.28), (-0.5, 0.28), (0.5, 0.28)): p.lathe(I, (x, y, 0.8), [(0.06, 0.0), (0.13, 0.015), (0.14, 0.03), (0, 0.02)], "#d9d2c0", 10); p.box(I, (x + 0.2, y, 0.8), (0.015, 0.18, 0.008), BRASS, 0.002)
p.lathe(I, (0.36, 0.0, 0.8), [(0.17, 0), (0.2, 0.03), (0, 0.03)], BRASS, 10); p.lathe(I, (0.36, 0, 0.83), [(0.15, 0), (0.14, 0.07), (0.07, 0.12), (0, 0.13)], "#c57a35", 9)
p.lathe(I, (-0.36, 0.08, 0.8), [(0.05, 0), (0.07, 0.08), (0.035, 0.17), (0.05, 0.2)], "#b8c4bc", 7)
for i in range(9): a = i * 0.7; p.lathe(I, (-0.36 + math.cos(a) * 0.1, 0.08 + math.sin(a) * 0.08, 1.04 + (i % 3) * 0.05), [(0, -0.04), (0.045, 0), (0, 0.04)], "#f1ead2" if i % 3 else "#7d8a4a", 5)
for x, y, t in ((-0.42, -0.5, math.pi), (0.5, -0.52, math.pi - 0.15), (-0.4, 0.62, 0), (0.45, 0.62, 0.1)): chair(p, (x, y, 0), t)
done(p)
p = Piece("prop_cradle"); 
for s in (-1, 1): p.slab(I, [(-0.32, 0.12), (0.32, 0.12), (0.4, 0.75 + (0.25 if s > 0 else 0)), (-0.4, 0.75 + (0.25 if s > 0 else 0))], s * 0.5 - 0.03, s * 0.5 + 0.03, OAK); p.slab(I, [(math.sin(a) * 0.55, 0.62 - math.cos(a) * 0.6) for a in (i * 0.2 - 0.8 for i in range(9))] + [(math.sin(a) * 0.55, 0.7 - math.cos(a) * 0.6) for a in (0.8 - i * 0.2 for i in range(9))], s * 0.52 - 0.03, s * 0.52 + 0.03, CHAIR)
for s in (-1, 1): p.box(I, (s * 0.35, 0, 0.42), (0.04, 1.0, 0.58), OAK, 0.01, rot=(0, s * 0.12, 0))
p.box(I, (0, -0.05, 0.6), (0.6, 0.85, 0.16), CLOTH, 0.06, wob=0.03); p.box(I, (0, 0.33, 0.72), (0.4, 0.22, 0.12), "#ffffff", 0.05); q = Piece(""); table(q, 0.6, 0.5, False); candles(q, (0, 0, 0.8), 1); p.add(q, (0.95, 0.35, 0)); chair(p, (-0.95, 0.2, 0), 1.2); done(p)
p = small("prop_net", 1.3)  # a net being mended, and its floats
for i in range(9): p.tube(I, [(-1.1 + i * 0.27, 1.32, 2.7 - 0.02 * i), (-0.95 + i * 0.23, 1.2, 1.9 - 0.25 * math.sin(i * 0.4)), (-0.7 + i * 0.17, 1.1, 1.0)], 0.012, "#a89a78", 4, cap=False)
for z, k in ((2.4, 0.98), (2.05, 0.88), (1.7, 0.78), (1.35, 0.68)): p.tube(I, [(-1.1 * k + 2.2 * k * t / 6, 1.28 - (2.7 - z) * 0.1, z - 0.12 * math.sin(math.pi * t / 6)) for t in range(7)], 0.012, "#a89a78", 4, cap=False)
for i in range(4): p.lathe(I, (0.1 + i * 0.13, -0.1 + (i % 2) * 0.12, 0.8), [(0, 0), (0.06, 0.03), (0.06, 0.09), (0, 0.12)], "#b5653a", 7)
chair(p, (0.2, -0.65, 0), math.pi - 0.3); done(p)
p = Piece("prop_letter"); table(p); candles(p, (-0.08, 0.12, 0.8))  # laid for one who did not come, and the letter that says why
p.lathe(I, (-0.5, -0.2, 0.8), [(0.06, 0), (0.14, 0.02), (0, 0.02)], "#d9d2c0", 10); p.lathe(I, (-0.5, -0.2, 0.82), [(0.1, 0), (0.09, 0.07), (0, 0.1)], "#c57a35", 8); p.box(I, (0.42, -0.22, 0.805), (0.22, 0.3, 0.006), "#fff4d8", 0.001, rot=(0, 0, 0.3)); p.box(I, (0.62, 0.0, 0.808), (0.2, 0.26, 0.006), "#e8d9b4", 0.001, rot=(0, 0, -0.3))
p.lathe(I, (-0.46, 0.14, 0.8), [(0.05, 0), (0.075, 0.09), (0.035, 0.18), (0.05, 0.21)], "#b8c4bc", 7)
for i in range(11): a = i * 0.7; p.lathe(I, (-0.46 + math.cos(a) * 0.11, 0.14 + math.sin(a) * 0.09, 1.06 + (i % 3) * 0.06), [(0, -0.05), (0.055, 0), (0, 0.05)], "#f1ead2" if i % 3 else "#7d8a4a", 5)
for x, y, t in ((-0.42, -0.5, math.pi), (0.5, -0.52, math.pi - 0.15), (0.05, 0.62, 0)): chair(p, (x, y, 0), t)
done(p)
p = Piece("prop_wax"); table(p, 1.6, 0.6, False)
for i in range(9): x = -0.68 + i * 0.17; h = R.uniform(0.12, 0.4); p.tube(I, [(x, (i % 2) * 0.16 - 0.08, 0.8), (x, (i % 2) * 0.16 - 0.08, 0.8 + h)], 0.035, CLOTH, 6); (i % 3 == 1) and p.lathe(I, (x, (i % 2) * 0.16 - 0.08, 0.81 + h), [(0, 0), (0.024, 0.04), (0, 0.13)], "#ffe2a0", 5, kind=2)
p.tube(I, [(-0.8, 0.5, 1.9), (0.8, 0.5, 1.9)], 0.02, OAK, 5); [p.tube(I, [(-0.7 + i * 0.14, 0.5, 1.9), (-0.7 + i * 0.14, 0.5, 1.45)], 0.022, "#e2cf9c", 5) for i in range(11)]; done(p)
p = small("prop_bread", 1.6)
for i in range(6): p.lathe(I, (-0.1 + (i % 3) * 0.27, -0.12 + (i // 3) * 0.25, 0.8), [(0.1, 0), (0.12, 0.05), (0.07, 0.1), (0, 0.12)], ("#c57a35", "#a85f2a")[i % 2], 8)
done(p)
p = small("prop_scales", 1.2); p.lathe(I, (0.2, 0, 0.8), [(0.12, 0), (0.1, 0.03), (0.02, 0.05), (0.02, 0.5), (0, 0.52)], BRASS, 7); p.tube(I, [(-0.08, 0, 1.2), (0.2, 0, 1.27), (0.48, 0, 1.33)], 0.014, BRASS, 5)
for x, z in ((-0.08, 0.95), (0.48, 1.08)): p.lathe(I, (x, 0, z), [(0, 0), (0.09, 0.02), (0.11, 0.05)], BRASS, 9); [p.tube(I, [(x + math.cos(a) * 0.1, math.sin(a) * 0.1, z + 0.05), (x, 0, z + 0.25)], 0.004, BRASS, 3) for a in (0, 2.1, 4.2)]
done(p)
p = small("prop_toy", 1.1); p.box(I, (0.2, 0, 0.98), (0.3, 0.1, 0.13), "#7fa8a3", 0.03); p.box(I, (0.37, 0, 1.12), (0.08, 0.08, 0.2), "#7fa8a3", 0.02, rot=(0, 0.3, 0)); p.box(I, (0.43, 0, 1.2), (0.15, 0.07, 0.07), "#7fa8a3", 0.02)
for x in (0.09, 0.31): p.box(I, (x, 0, 0.88), (0.04, 0.09, 0.12), OAK, 0.01); [p.lathe(I, (x, y, 0.84), [(0, -0.01), (0.045, -0.01), (0.045, 0.01), (0, 0.01)], "#5a3324", 8, M=Matrix.Rotation(math.pi / 2, 4, "X")) for y in (-0.07, 0.07)]
chair(p, (0.8, -0.3, 0), 2.2); done(p)
p = small("prop_oar", 1.0)
for x, l in ((0.75, 0.12), (1.0, 0.2)): p.tube(I, [(x, 0.7, 0), (x + l, 1.2, 2.2)], 0.03, OAK, 6); p.box(I, (x + l * 1.15, 1.25, 2.45), (0.16, 0.03, 0.6), OAK, 0.01, rot=(-0.22, l * 0.4, 0))
for i in range(4): p.lathe(I, (-0.95, 0.4, 0.03 + i * 0.06), [(0.2, -0.03), (0.27, 0), (0.2, 0.03)], "#b39a6c", 10)
done(p)
p = small("prop_dress", 0.8); p.lathe(I, (0.85, 0.1, 0), [(0.18, 0), (0.03, 0.05), (0.03, 0.4), (0.42, 0.32), (0.36, 0.55), (0.2, 0.95), (0.13, 1.1), (0.19, 1.32), (0.15, 1.45), (0.04, 1.5), (0.04, 1.6), (0, 1.62)], CLOTH, 12, cols=[CHAIR, CHAIR, "#c8b796"] + [CLOTH] * 6 + [CHAIR] * 2); done(p)
p = Piece("prop_slates")
for x in (-0.75, 0.05, 0.85): p.box(I, (x, 0, 0.66), (0.62, 0.42, 0.05), OAK, 0.01, rot=(0.15, 0, 0)); [p.box(I, (x + s * 0.26, 0, 0.32), (0.05, 0.36, 0.64), CHAIR, 0.01) for s in (-1, 1)]; p.box(I, (x, -0.02, 0.7), (0.28, 0.2, 0.015), "#2b3a40", 0.003, rot=(0.15, 0, 0))
p.box(I, (0, 1.3, 1.9), (1.7, 0.06, 0.95), OAK, 0.02); p.box(I, (0, 1.26, 1.9), (1.56, 0.02, 0.82), "#2b3a40", 0.005); [p.box(I, (-0.4 + (i % 2) * 0.1, 1.24, 2.1 - i * 0.18), (0.5 + (i % 2) * 0.2, 0.004, 0.025), "#cfd6cc", 0.001) for i in range(3)]; q = Piece(""); candles(q, (0, 0, 0), 1); p.add(q, (0.15, 0.12, 0.7)); done(p)
p = small("prop_glass", 1.5)
for i in range(7): x = -0.1 + i * 0.13; h = R.uniform(0.14, 0.34); p.lathe(I, (x, (i % 3) * 0.12 - 0.12, 0.8), [(0.045, 0), (0.05, h * 0.6), (0.018, h * 0.75), (0.02, h), (0, h)], ("#7fc0a8", "#d99a4e", "#8fb7c9")[i % 3], 7)
done(p)
p = Piece("prop_music")
for x in (-0.8, 0, 0.8): p.lathe(I, (x, 0, 0), [(0.16, 0), (0.02, 0.04), (0.015, 1.05)], BRASS, 6); p.box(I, (x, 0.02, 1.15), (0.42, 0.02, 0.3), CHAIR, 0.005, rot=(-0.4, 0, 0)); p.box(I, (x, 0, 1.16), (0.36, 0.01, 0.24), CLOTH, 0.002, rot=(-0.4, 0, 0))
candles(p, (0.4, 0.4, 0.0), 1); done(p)
p = small("prop_mirror", 0.8); p.lathe(I, (0.85, 0.5, 1.15), [(0, 0.02), (0.36, 0.02), (0.42, 0.03), (0.42, -0.03), (0, -0.03)], BRASS, 16, M=Matrix.Scale(1.7, 4, (0, 0, 1)) @ Matrix.Rotation(math.pi / 2, 4, "X"), smooth=False, cols=["#a9c4bd", BRASS, BRASS, CHAIR]); [p.box(I, (0.85 + s * 0.4, 0.55, 0.45), (0.05, 0.3, 0.9), CHAIR, 0.01) for s in (-1, 1)]; done(p)

# ---------- signs: origin on the wall, 1.25 m out ----------
def sign(name, draw):
    p = Piece(name); P = "paint"; S = Piece("")
    S.box(P, (0, 0, 0.0), (0.1, 0.05, 0.75), IRON, 0.015); S.tube(P, [(0, 0, 0.28), (1.28, 0, 0.36)], 0.028, IRON, 6); S.lathe(P, (1.3, 0, 0.37), [(0, -0.06), (0.05, 0), (0, 0.06)], RUST, 6)
    S.tube(P, [(0.02, 0, -0.32), (0.3, 0, -0.2), (0.5, 0, 0.05), (0.62, 0, 0.3)], 0.02, IRON, 5)
    for cx, cz, r, k in ((0.25, 0.08, 0.13, 1), (0.52, 0.16, 0.08, -1)): S.tube(P, [(cx + k * math.cos(a) * r * (1 - a / 9), 0, cz + math.sin(a) * r * (1 - a / 9)) for a in (i * 0.7 for i in range(10))], 0.014, RUST, 5)
    for x in (0.55, 1.0): S.tube(P, [(x, 0, 0.32), (x, 0, 0.12)], 0.012, IRON, 4)
    draw(S)
    M = Matrix.Rotation(-math.pi / 2, 4, "Z")
    for m, pts, c, u, sm in S.f: p.f.append((m, [M @ v for v in pts], c, u, sm))
    done(p)
def board(S, cx=0.78, cz=-0.32, w=0.42, h=0.46):
    o = [(-0.8, 1), (-0.3, 1.0), (0, 1.12), (0.3, 1.0), (0.8, 1), (1, 0.75), (0.93, 0), (1, -0.7), (0.7, -0.95), (0, -1.15), (-0.7, -0.95), (-1, -0.7), (-0.93, 0), (-1, 0.75)]
    S.slab("paint", [(cx + x * w * 1.06, cz + z * h * 1.06) for x, z in o[::-1]][::-1], -0.03, 0.03, RUST); S.slab("paint", [(cx + x * w * 0.92, cz + z * h * 0.92) for x, z in o], -0.042, 0.042, "#2a323a")
    for i in range(16): a = i * 0.39 + R.uniform(-0.1, 0.1); r = R.uniform(0.03, 0.055); S.lathe("paint", (cx + math.cos(a) * w * 1.02, R.choice((-0.04, 0.04)), cz + math.sin(a) * h * 1.05), [(0, -r), (r, 0), (r * 0.6, r), (0, r * 0.5)], R.choice((SHELL, SHELL2)), 5)
def on(S, shapes, cx=0.78, cz=-0.34, k=1.0, col="#c9b48c"):
    for o in shapes: S.slab("paint", [(cx + x * k, cz + z * k) for x, z in o], -0.056, 0.056, col)
def ship(S): board(S); on(S, [[(-0.3, -0.12), (-0.2, -0.26), (0.2, -0.26), (0.32, -0.08), (0.14, -0.13)], [(-0.2, -0.08), (-0.02, -0.08), (-0.01, 0.12), (-0.17, 0.14)], [(0.02, -0.09), (0.2, -0.06), (0.17, 0.18), (0.03, 0.2)], [(-0.17, 0.16), (-0.02, 0.15), (-0.03, 0.27), (-0.14, 0.28)], [(0.04, 0.22), (0.15, 0.21), (0.12, 0.33), (0.05, 0.34)]])
def shell(S):
    c = (0.78, -0.02)
    for i in range(9): a, b = -1.25 + i * 0.278, -1.25 + (i + 1) * 0.278; m = (a + b) / 2; S.slab("paint", [(c[0] + math.sin(m) * 0.03, c[1] - 0.62), (c[0] + math.sin(b) * 0.4, c[1] - 0.55 + math.cos(b) * 0.42), (c[0] + math.sin(m) * 0.46, c[1] - 0.53 + math.cos(m) * 0.48), (c[0] + math.sin(a) * 0.4, c[1] - 0.55 + math.cos(a) * 0.42)], -0.03 - 0.025 * (i % 2), 0.03 + 0.025 * (i % 2), ("#a58a68", "#8b7156")[i % 2])
    S.box("paint", (0.78, 0, -0.64), (0.3, 0.07, 0.08), "#8b7156", 0.02)
def trident(S):
    c = "#5d666a"; S.tube("paint", [(0.78, 0, 0.1), (0.78, 0, -0.95)], 0.026, c, 6)
    for s in (-1, 1): S.tube("paint", [(0.78, 0, -0.5), (0.78 + s * 0.2, 0, -0.45), (0.78 + s * 0.25, 0, -0.15)], 0.022, c, 6); S.lathe("paint", (0.78 + s * 0.25, 0, -0.17), [(0.06, 0), (0, 0.16)], c, 4, smooth=False)
    S.lathe("paint", (0.78, 0, 0.04), [(0.06, 0), (0, 0.16)], c, 4, smooth=False)
def candle(S): board(S, h=0.44); on(S, [[(-0.07, -0.2), (0.07, -0.2), (0.06, 0.06), (-0.06, 0.06)], [(-0.18, -0.27), (0.18, -0.27), (0.12, -0.2), (-0.12, -0.2)], [(0, 0.09), (0.055, 0.16), (0, 0.3), (-0.05, 0.16)]])
def fish(S): on(S, [[(-0.42, 0), (-0.25, 0.13), (0, 0.17), (0.24, 0.05), (0.4, 0.17), (0.36, 0), (0.4, -0.17), (0.24, -0.05), (0, -0.16), (-0.25, -0.12)]], cz=-0.12, col="#76878a"); on(S, [[(-0.28, 0.02), (-0.24, 0.06), (-0.2, 0.02), (-0.24, -0.02)]], cz=-0.1, col="#1c262e")
for n, f in (("ship", ship), ("shell", shell), ("trident", trident), ("candle", candle), ("fish", fish)): sign("sign_" + n, f)

# ---------- growths ----------
THIN = False  # building the version for the distance: the same shells and leaves in the same places, with fewer sides
def weed(name, w, h, n, seed):
    p = Piece(name + THIN * "_far"); r = random.Random(seed)
    for i in range(n):
        x = (int(r.random() * 5) / 4 - 0.5) * w * 0.9 + r.gauss(0, 0.055); l = h * r.uniform(0.18, 1) ** 1.2; y = -r.uniform(0.02, 0.16); b = r.uniform(0.028, 0.065); z0 = r.uniform(-0.12, 0.05); c = shade(r.choice((WEED, WEED, WEED2, "#6d7348")), r.uniform(0.7, 1.3)); ph = r.random() * 6; k = 7
        pts = [(x + math.sin(ph + j * 1.1) * 0.05, y - 0.06 * math.sin(j / k * 3.1), z0 - l * j / k, b * (1 + 0.5 * math.sin(ph + j * 2.2) + r.uniform(-0.25, 0.35)) * (1 - 0.8 * (j / k) ** 2.5)) for j in range(k + 1)]
        for j in range(k):
            m = {0: 3, 3: 5, 5: 7}.get(j) if THIN else j + 1; A, B = pts[j], pts[m or j]; u = lambda q: 1 - q / k * 0.9
            for s, sh in ((-1, 0.72), (1, 1.1)): f = [(A[0], A[1] - 0.01, A[2]), (B[0], B[1] - 0.01, B[2]), (B[0] + s * B[3], B[1], B[2]), (A[0] + s * A[3], A[1], A[2])]; v = [(0, u(j)), (0, u(m or j)), (0, u(m or j)), (0, u(j))]; c2 = shade(c, sh * r.uniform(0.92, 1.05)); m and p.poly("paint", f if s > 0 else f[::-1], c2, v if s > 0 else v[::-1], True)
    done(p)
def weeds(): weed("weedA", 1.5, 2.4, 19, 1); weed("weedB", 0.8, 1.4, 11, 2); weed("weedC", 2.2, 3.4, 19, 3)
weeds()
def barnacles(p, n, w, h, r, size=1.0):
    for i in range(n):
        a = r.random() * 6.28; d = math.sqrt(r.random()); x, z = math.cos(a) * d * w, math.sin(a) * d * h; k = r.uniform(0.026, 0.062) * size * (1.25 - d * 0.6); M = Matrix.Rotation(math.pi / 2 + r.uniform(-0.45, 0.45), 4, "X") @ Matrix.Rotation(r.uniform(-0.45, 0.45), 4, "Y")
        if THIN: p.lathe("paint", (x, 0.01, z), [(k * 1.05, 0), (k * 0.6, k * 1.2), (0, k * 0.55)], SHELL, 6, kind=1, M=M, smooth=True, cols=[SHELL, "#4a4b48"]); continue
        p.lathe("paint", (x, 0.01, z), [(k * 1.05, 0), (k * 0.95, k * 0.7), (k * 0.62, k * 1.2), (k * 0.45, k * 0.9), (0, k * 0.55)], SHELL, 8, kind=1, M=M, smooth=True, cols=[SHELL2, SHELL, "#f3ead6", "#232b2f"])
def coral(p, at, h, r, M=None, col=SHELL):
    def grow(a, d, l, w, k):
        b = a + d * l; mid = (a + b) / 2 + Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))) * l * 0.12; p.tube("paint", [a, b] if THIN else [a, mid, b], w, col, 3 if THIN else 4, kind=1, r2=w * 0.72, cap=not k)
        if k:
            for _ in range(r.choice((2, 2, 3))): grow(b, (d + Vector((r.uniform(-1, 1), r.uniform(-0.8, 0.5), r.uniform(-0.2, 1))) * 0.75).normalized(), l * r.uniform(0.6, 0.8), w * 0.7, k - 1)
    grow(Vector(at), Vector((0, -0.45, 0.9)).normalized(), h * 0.3, h * 0.07, 3)
def shells(far=""):
    p = Piece("shellsA" + far); barnacles(p, 22, 0.4, 0.26, random.Random(4)); done(p)
    p = Piece("shellsB" + far); r = random.Random(5); barnacles(p, 15, 0.2, 0.42, r); coral(p, (0.05, 0, 0.0), 0.4, r); coral(p, (-0.08, 0, -0.2), 0.3, r); done(p)
    p = Piece("coral" + far); r = random.Random(8); coral(p, (0, 0, 0), 0.7, r); coral(p, (0.25, -0.05, 0), 0.45, r, col=SHELL2); coral(p, (-0.22, -0.1, 0), 0.4, r); done(p)
shells()
def rubble(name, n, w, seed):
    global R
    keep, R = R, random.Random(seed); p = Piece(name)
    for i in range(n): k = R.uniform(0.16, 0.42) * (1.2 - i / n * 0.6); p.box("paint", (R.uniform(-w, w) * 0.5, R.uniform(-0.25, 0.25), k * 0.28 + (0.2 if i < n // 4 else 0)), (k * 1.3, k, k * 0.75), R.choice((DRESS, DRESS2, "#5d726f")), k * 0.12, rot=(R.uniform(-0.4, 0.4), R.uniform(-0.4, 0.4), R.random() * 3), wob=k * 0.09)
    done(p); R = keep
rubble("rubbleA", 13, 1.7, 1); rubble("rubbleB", 7, 0.9, 2)
p = Piece("mound"); r = random.Random(3)  # weed and shell on a stone that breaks the water
p.lathe("paint", (0, 0, -0.05), [(0.62, 0), (0.5, 0.1), (0.3, 0.17), (0, 0.2)], "#58653a", 9, M=Matrix.Scale(0.6, 4, (0, 1, 0)))
for i in range(14): a = i * 0.45; k = r.uniform(0.35, 0.7); p.poly("paint", [(math.cos(a) * 0.2, math.sin(a) * 0.12, 0.15), (math.cos(a - 0.15) * k, math.sin(a - 0.15) * k * 0.6, 0.02), (math.cos(a + 0.12) * k * 1.1, math.sin(a + 0.12) * k * 0.65, 0.0), (math.cos(a + 0.25) * 0.25, math.sin(a + 0.25) * 0.15, 0.14)], r.choice((WEED, WEED2)))
done(p)

# ---------- what stands in the streets ----------
p = Piece("stall")  # 3.5 x 2
for x in (-1.6, 1.6):
    for y in (-0.85, 0.85): p.box("paint", (x, y, 1.25), (0.1, 0.1, 2.5 + (0.3 if y > 0 else 0)), WOOD, 0.02, rot=(R.uniform(-0.03, 0.03), R.uniform(-0.04, 0.04), 0))
for i in range(5): p.box("paint", (0, -0.75 + i * 0.36, 0.92), (3.4, 0.34, 0.06), WOOD, 0.015, wob=0.012)
p.box("paint", (0, -0.88, 0.5), (3.3, 0.05, 0.7), WOOD2, 0.015)
for i in range(9):
    x = -1.68 + i * 0.4; c = "#8fa39a" if i % 2 else "#5b7476"; e = R.uniform(0.0, 0.28)
    if i == 6: continue
    p.poly("paint", [(x, 0.95, 2.72), (x, -0.95, 2.4), (x + 0.4, -0.95, 2.4), (x + 0.4, 0.95, 2.72)], c); p.poly("paint", [(x, -0.95, 2.4), (x + 0.05, -1.0, 2.12 - e), (x + 0.33, -1.0, 2.15 - e * 0.5), (x + 0.4, -0.95, 2.4)], c, [(0, 1), (0, 0.4), (0, 0.4), (0, 1)])
for i in range(4): p.box("paint", (-1.2 + i * 0.75, 0, 1.08), (0.55, 0.5, 0.26), WOOD, 0.02, rot=(0, 0, R.uniform(-0.2, 0.2)))
barn = Piece(""); barnacles(barn, 10, 0.5, 0.2, random.Random(9)); p.add(barn, (-0.8, -0.92, 0.6)); done(p)
def ring(p, r0, r1, z0, z1, n, col, cx=0, cy=0):
    for i in range(n): a = (i + 0.5) * math.tau / n; m = (r0 + r1) / 2; p.box("paint", (cx + math.cos(a) * m, cy + math.sin(a) * m, (z0 + z1) / 2), (math.tau * m / n * 0.99, r1 - r0, z1 - z0), col, 0.03, rot=(0, 0, a + math.pi / 2), wob=0.015)
p = Piece("well")  # 2 x 2
ring(p, 0.68, 0.98, 0, 0.42, 11, DRESS2); ring(p, 0.66, 1.0, 0.42, 0.8, 10, DRESS); p.lathe("paint", (0, 0, 0.45), [(0.7, 0), (0, 0)], "#0b1622", 11)
for s in (-1, 1): p.box("paint", (s * 0.85, 0, 1.45), (0.12, 0.14, 1.4), WOOD, 0.02)
p.tube("paint", [(-1, 0, 2.05), (1, 0, 2.05)], 0.06, WOOD, 7); p.tube("paint", [(0.1, 0, 2.0), (0.1, 0, 1.1)], 0.015, SHELL2, 4); p.lathe("paint", (0.1, 0, 0.85), [(0.1, 0), (0.14, 0.26), (0.1, 0.26)], WOOD2, 8)
roof(p, [(-1.05, -0.8, 2.15), (1.05, -0.8, 2.15), (1.05, 0.02, 2.75), (-1.05, 0.02, 2.75)], 0.06); roof(p, [(1.05, 0.8, 2.15), (-1.05, 0.8, 2.15), (-1.05, -0.02, 2.75), (1.05, -0.02, 2.75)], 0.06); done(p)
p = Piece("fountain")  # 5.2 x 5.2
ring(p, 2.2, 2.58, 0, 0.55, 20, DRESS2); ring(p, 2.15, 2.6, 0.55, 0.7, 18, DRESS); p.lathe("paint", (0, 0, 0.4), [(2.2, 0), (0, 0)], "#12303c", 18)
p.lathe("paint", (0, 0, 0), [(0.6, 0.3), (0.42, 0.7), (0.3, 1.5), (0.4, 1.7), (1.25, 1.95), (1.3, 2.08), (1.1, 2.05), (0.25, 1.95), (0.2, 2.6), (0.3, 2.75), (0.65, 2.9), (0.68, 3.0), (0.2, 2.95), (0.13, 3.4), (0, 3.6)], DRESS, 12); w = Piece(""); barnacles(w, 14, 0.5, 0.3, random.Random(10)); p.add(w, (0, -0.42, 1.0)); p.add(w, (-1.3, -2.25, 0.4)); done(p)
p = Piece("cart")  # 2.1 x 3, tipped on its shaft
q = Piece("")
for i in range(5): q.box("paint", (-0.6 + i * 0.3, 0, 0), (0.28, 2.2, 0.06), WOOD, 0.015, wob=0.01)
for s in (-1, 1): q.box("paint", (s * 0.76, 0, 0.25), (0.06, 2.2, 0.4), WOOD2, 0.02, wob=0.02); q.box("paint", (s * 0.6, 1.5, -0.02), (0.08, 1.4, 0.09), WOOD, 0.02)
q.box("paint", (0, -1.1, 0.25), (1.5, 0.06, 0.4), WOOD2, 0.02)
for m, pts, *_ in q.f:
    for v in pts: v.rotate(Matrix.Rotation(-0.2, 3, "X"))
p.add(q, (0, -0.15, 0.78))
for s in (-1, 1):
    x = s * 0.92; n = 12; pts = [(x, -0.2 + math.cos(i * math.tau / n) * 0.66, 0.66 + math.sin(i * math.tau / n) * 0.66) for i in range(n + 1)]; p.tube("paint", pts, 0.055, WOOD2, 5, cap=False); p.lathe("paint", (x, -0.2, 0.66), [(0, -0.1), (0.11, -0.1), (0.09, 0.1), (0, 0.1)], IRON, 7, M=Matrix.Rotation(math.pi / 2, 4, "Y"))
    for i in range(6): a = i * math.pi / 3 + 0.2; p.tube("paint", [(x, -0.2, 0.66), (x, -0.2 + math.cos(a) * 0.62, 0.66 + math.sin(a) * 0.62)], 0.024, WOOD, 4, cap=False)
for x, y, z in ((-0.3, -0.6, 1.2), (0.3, -0.2, 1.08)): p.box("paint", (x, y, z), (0.55, 0.6, 0.5), WOOD, 0.03, rot=(-0.2, 0, 0.1), wob=0.02)
done(p)
p = Piece("boat")  # 2.2 x 4.5, heeled over
q = Piece(""); n = 9; rows = []
for j in range(n + 1):
    t = j / n * 2 - 1; w = 0.95 * (1 - abs(t) ** 2.6) + 0.03; k = 0.15 + 0.45 * abs(t) ** 2.5; rows.append([(s * w * f, t * 2.2 * (1 + 0.03 * f), z * 0.75 + k * (0.4 + z)) for s, f, z in ((-1, 1, 1), (-1, 0.86, 0.5), (-1, 0.5, 0.1), (0, 0, 0), (1, 0.5, 0.1), (1, 0.86, 0.5), (1, 1, 1))])
for A, B in zip(rows, rows[1:]):
    for i in range(6): f = [A[i], B[i], B[i + 1], A[i + 1]]; c = shade("#7b7266" if i not in (0, 5) else "#6d8f8e", R.uniform(0.85, 1.1)); q.poly("paint", f, c); q.poly("paint", [(x * 0.94, y * 0.98, z + 0.03) for x, y, z in f[::-1]], shade(WOOD2, R.uniform(0.85, 1.1)))
for s in (0, 6): q.tube("paint", [r[s] for r in rows], 0.045, WOOD2, 5)
for y in (-0.9, 0.3, 1.2): q.box("paint", (0, y, 0.62), (1.6, 0.26, 0.05), WOOD, 0.015)
for m, pts, *_ in q.f:
    for v in pts: v.rotate(Matrix.Rotation(0.07, 3, "Y")); v.z *= 0.62
for s in (-1, 1): q.tube("paint", [(s * 0.25, -1.5, 0.52), (s * 0.45, 1.6, 0.6)], 0.03, WOOD, 5); q.box("paint", (s * 0.47, 1.85, 0.61), (0.16, 0.55, 0.03), WOOD, 0.01)
p.add(q, (0.05, 0, 0.04)); w = Piece(""); barnacles(w, 18, 0.7, 0.18, random.Random(12)); p.add(w, (-0.92, 0.3, 0.32), -math.pi / 2); done(p)
p = Piece("curb")  # 1 m of canal edge: its face looks at the water, down to 1.6 m
for i in range(2): p.box("paint", (-0.25 + i * 0.5, 0.17, 0.1), (0.49, 0.4, 0.3), DRESS, 0.04, wob=0.015)
p.poly("stone", [(-0.5, 0.02, -1.6), (0.5, 0.02, -1.6), (0.5, 0.02, 0), (-0.5, 0.02, 0)], "#9fb0ac"); done(p)
p = Piece("parapet")  # a side of the bridge, 4.4 long, with its arch under it
for i in range(8): p.box("paint", (-1.93 + i * 0.55, 0.0, 0.42), (0.54, 0.34, 0.84), DRESS2, 0.03, wob=0.015); 
for i in range(6): p.box("paint", (-1.85 + i * 0.74, 0.0, 0.9), (0.73, 0.46, 0.16), DRESS, 0.035, wob=0.015)
for x in (-2.25, 2.25): p.box("paint", (x, 0, 0.6), (0.44, 0.5, 1.25), DRESS, 0.05, wob=0.02); p.lathe("paint", (x, 0, 1.2), [(0.16, 0), (0.24, 0.16), (0.16, 0.36), (0, 0.42)], DRESS, 8)
for i in range(9): a = math.pi * (i + 0.5) / 9; p.box("paint", (-math.cos(a) * 1.95, -0.1, -1.35 + math.sin(a) * 1.15), (0.6, 0.3, 0.36), DRESS, 0.03, rot=(0, math.atan2(-math.cos(a), math.sin(a)), 0), wob=0.015)
done(p)
p = Piece("post"); p.box("paint", (0, 0, 0.55), (0.2, 0.2, 1.3), WOOD2, 0.05, rot=(0.06, 0.08, 0.2), taper=0.85); p.lathe("paint", (0.04, 0.0, 0.85), [(0.12, -0.05), (0.17, 0), (0.12, 0.05)], SHELL2, 8); done(p)
p = Piece("step")  # 3 m wide, half a metre deep, 0.3 high: worn in the middle
x = -1.5
while x < 1.49: k = min(R.uniform(0.6, 1.0), 1.5 - x); k = 1.5 - x if 1.5 - x - k < 0.3 else k; p.box("paint", (x + k / 2, 0.29, -0.04), (k - 0.012, 0.64, 0.38), R.choice((DRESS, DRESS2)), 0.035, wob=0.014); x += k
# Seen from the street a flight shows only its fronts: a dark riser drawn back under a pale worn edge is what makes it stairs. The dice above are thrown as before, so nothing else in the city changes.
keep, R = R, random.Random("step"); p = Piece("step"); x = -1.5
while x < 1.49:
    k = min(R.uniform(0.6, 1.0), 1.5 - x); k = 1.5 - x if 1.5 - x - k < 0.3 else k
    p.box("paint", (x + k / 2, 0.32, -0.075), (k + 0.012, 0.58, 0.31), shade(DRESS2, R.uniform(0.40, 0.50)), 0); p.box("paint", (x + k / 2, 0.28, 0.1), (k - 0.012, 0.68, 0.1), shade("#cfdcd6", R.uniform(0.92, 1.0)), 0.03, wob=0.01); x += k
done(p)
p = Piece("coping"); a = math.atan2(0.9, 1.5); n = 1.5 / math.cos(a)  # 1.5 m of the wall beside the steps, going up with them towards -x (0.9 m): a pale cap on dark stone
p.box("paint", (0, 0, -0.95), (n + 0.5, 0.42, 1.5), shade(DRESS2, 0.62), 0, rot=(0, a, 0)); p.box("paint", (0, 0, 0), (n - 0.02, 0.62, 0.17), "#cfdcd6", 0.03, rot=(0, a, 0), wob=0.012); done(p)
p = Piece("waylamp")  # the light Vesper keeps at the top of the steps. Its lantern hangs 1.25 m out to +x, its flame 3.1 m up
p.box("paint", (0, 0, 0.18), (0.62, 0.62, 0.5), DRESS2, 0.05, wob=0.02); p.tube("paint", [(0, 0, 0.3), (0, 0, 4.15)], 0.09, IRON, 7, r2=0.07); p.tube("paint", [(0, 0, 3.75), (0.35, 0, 4.25), (0.95, 0, 4.3), (1.25, 0, 4.05)], 0.055, IRON, 6); p.tube("paint", [(0, 0, 3.1), (0.4, 0, 3.6), (0.55, 0, 4.2)], 0.035, IRON, 5)
p.lathe("paint", (1.25, 0, 3.55), [(0.42, 0), (0.42, 0.05), (0.2, 0.28), (0.07, 0.36), (0.05, 0.5)], RUST, 8, smooth=False); p.lathe("paint", (1.25, 0, 2.62), [(0, 0), (0.33, 0), (0.36, 0.09), (0.28, 0.12)], RUST, 8, smooth=False)
for i in range(6): a = (i + 0.5) * math.tau / 6; p.box("paint", (1.25 + math.cos(a) * 0.33, math.sin(a) * 0.33, 3.14), (0.035, 0.035, 0.86), IRON, 0.004)
p.lathe(I, (1.25, 0, 2.74), [(0, 0), (0.25, 0.02), (0.27, 0.4), (0.25, 0.78), (0, 0.8)], "#ffb648", 8, kind=3); done(p)
p = Piece("rope")  # the ropewalkers' way out: a beam from the wall, the lamp at its end as over the steps, and a thick pale rope down to the hand. Origin at the foot of the wall, -y out of it
HEMP, HEMP2 = "#eadfc4", "#b9ab8b"
p.box("paint", (0, -0.45, 5.25), (0.2, 1.75, 0.2), WOOD, 0.03, wob=0.01); p.tube("paint", [(0, 0.02, 4.45), (0, -0.62, 5.2)], 0.06, WOOD2, 6); p.box("paint", (0, -0.03, 4.95), (0.36, 0.12, 1.2), WOOD2, 0.03); p.lathe("paint", (0, -0.5, 5.02), [(0.13, 0), (0.15, 0.05), (0.13, 0.1)], IRON, 8)
p.tube("paint", [(0, -0.5, 5.12), (0.02, -0.5, 4.2), (-0.03, -0.49, 3.2), (0.02, -0.5, 2.2), (0.0, -0.5, 1.45)], 0.062, HEMP, 7)
for z in (3.95, 3.1, 2.35, 1.62): p.lathe("paint", (-0.01, -0.5, z), [(0.05, -0.12), (0.125, -0.05), (0.13, 0.05), (0.05, 0.12)], HEMP, 8)
p.tube("paint", [(math.sin(a * math.tau / 12) * 0.19, -0.5 + math.sin(a * math.tau / 12) * 0.03, 1.26 - math.cos(a * math.tau / 12) * 0.24) for a in range(13)], 0.052, HEMP, 6, cap=False)  # the loop for the hand
p.tube("paint", [(0.03, -0.5, 1.5), (0.10, -0.52, 1.0), (0.05, -0.55, 0.4), (0.2, -0.6, 0.06)], 0.05, HEMP2, 6)
for i in range(4): k = 0.34 - 0.03 * (i % 2); p.tube("paint", [(0.12 + math.cos(a * math.tau / 14) * k, -0.55 + math.sin(a * math.tau / 14) * k * 0.9, 0.05 + i * 0.085) for a in range(15)], 0.05, HEMP if i % 2 else HEMP2, 6, cap=False)
p.box("paint", (0.62, -0.08, 1.95), (0.07, 0.22, 0.07), WOOD2, 0.01)  # and one more on its peg
for i in range(3): p.tube("paint", [(0.62 + math.sin(a * math.tau / 14) * (0.2 + 0.02 * i), -0.10 - 0.05 * i, 1.62 + math.cos(a * math.tau / 14) * (0.33 + 0.02 * i)) for a in range(15)], 0.042, HEMP2 if i % 2 else HEMP, 6, cap=False)
L = Vector((0, -1.2, 4.05)); p.tube("paint", [(0, -1.2, 5.2), (0, -1.2, 4.98)], 0.025, IRON, 5)
p.lathe("paint", L + Vector((0, 0, 0.66)), [(0.30, 0), (0.30, 0.04), (0.14, 0.20), (0.05, 0.27)], RUST, 8, smooth=False); p.lathe("paint", L, [(0, 0), (0.24, 0), (0.26, 0.06), (0.20, 0.09)], RUST, 8, smooth=False)
for i in range(6): a = (i + 0.5) * math.tau / 6; p.box("paint", L + Vector((math.cos(a) * 0.24, math.sin(a) * 0.24, 0.37)), (0.03, 0.03, 0.62), IRON, 0.004)
p.lathe(I, L + Vector((0, 0, 0.08)), [(0, 0), (0.18, 0.02), (0.195, 0.29), (0.18, 0.56), (0, 0.57)], "#ffb648", 8, kind=3); done(p)
def shut(name, own, wide=False):
    """The door of a home in the living city, shut: painted planks, iron, a knocker, and the light of the room round its edge. Fills the opening of `outside`, 1.5 wide and 2.6 high; own: hers, with a lantern over it and a red sash on the knocker; wide: standing open, turned in on its hinges."""
    p = Piece(name); arc = lambda x, w=0.75, r=0.55: 2.05 + r * math.sqrt(max(0.0, 1 - (x / w) ** 2)); xs = [-0.75 + i * 0.125 for i in range(13)]
    p.poly(I, [(-0.75, 0.24, 0), (0.75, 0.24, 0)] + [(x, 0.24, arc(x)) for x in xs[::-1]], "#ffb95c", [(2, 1)] * 15)  # the light: seen only where the leaf does not reach
    p.poly("paint", [(-0.695, 0.2, 0.06), (0.69, 0.2, 0.06)] + [(x * 0.925, 0.2, arc(x) - 0.035) for x in xs[::-1]], "#1b1f22")
    for i in range(6):
        a, b = -0.70 + i * 0.2325 + 0.005, -0.70 + (i + 1) * 0.2325 - 0.005; m = (a + b) / 2; c = shade("#4d8496" if own else "#8fb0ad", R.uniform(0.9, 1.08)); top = [(x, arc(x, 0.735, 0.525) - 0.015) for x in (b, m, a)]
        p.poly("paint", [(a, 0.15, 0.055), (b, 0.15, 0.055)] + [(x, 0.15, z) for x, z in top], c)
        for x in (a, b): p.poly("paint", [(x, 0.15, 0.055), (x, 0.2, 0.055), (x, 0.2, arc(x) - 0.05), (x, 0.15, arc(x) - 0.05)], shade("#4b5c5e", 1.0))
    p.box("paint", (0, 0.135, 0.17), (1.38, 0.035, 0.17), "#3f7082" if own else "#7a9996", 0.012)
    for z in (0.52, 1.86):  # hinges: a strap that ends in a leaf, with its nails
        p.box("paint", (-0.26, 0.135, z), (0.86, 0.025, 0.075), IRON, 0.008); p.box("paint", (0.20, 0.135, z), (0.13, 0.024, 0.13), IRON, 0.02, rot=(0, math.pi / 4, 0)); p.tube("paint", [(-0.70, 0.12, z - 0.09), (-0.70, 0.12, z + 0.09)], 0.028, IRON, 6)
        for x in (-0.56, -0.30, -0.04): p.lathe("paint", (x, 0.12, z), [(0.02, 0), (0.014, 0.012), (0, 0.016)], "#7b858a", 6, M=Matrix.Rotation(math.pi / 2, 3, "X"))
    p.lathe("paint", (0.0, 0.14, 1.42), [(0.075, 0), (0.07, 0.02), (0.035, 0.035), (0.03, 0.06), (0, 0.07)], BRASS, 10, M=Matrix.Rotation(math.pi / 2, 3, "X"))
    p.tube("paint", [(math.sin(a * math.tau / 14) * 0.095, 0.075, 1.335 - math.cos(a * math.tau / 14) * 0.095) for a in range(15)], 0.017, BRASS, 6, cap=False)
    p.tube("paint", [(0.55, 0.14, 1.16), (0.55, 0.07, 1.14), (0.55, 0.07, 1.00), (0.55, 0.14, 0.98)], 0.016, IRON, 5); p.box("paint", (0.55, 0.14, 0.86), (0.08, 0.02, 0.13), IRON, 0.01)
    if own:
        RED, RED2 = "#e0405a", "#b32c44"  # the moon takes most of it: on the screen it is the red of look.md
        p.tube("paint", [(-0.05, 0.05, 1.245), (-0.02, 0.03, 1.215), (0.03, 0.03, 1.22), (0.06, 0.055, 1.25)], 0.032, RED, 6); p.lathe("paint", (0.005, 0.035, 1.17), [(0, 0), (0.045, 0.02), (0.05, 0.05), (0.03, 0.085), (0, 0.09)], RED2, 7)
        for s, long, c in ((-1, 0.62, RED), (1, 0.50, RED2)):
            rows = [((s * (0.02 + 0.10 * t) , 0.045 - 0.02 * math.sin(t * 5), 1.19 - long * t), 0.045 + 0.055 * t, 1 - t) for t in (0, 0.25, 0.5, 0.75, 1)]
            for (a, w, u), (b, k, v) in zip(rows, rows[1:]): p.poly("paint", [(a[0] - w, a[1], a[2]), (b[0] - k, b[1], b[2] - (0.05 if v == 0 and s < 0 else 0)), (b[0] + k, b[1] - 0.01, b[2] - (0.05 if v == 0 and s > 0 else 0)), (a[0] + w, a[1] - 0.01, a[2])], c, [(0, u * 0.99), (0, v * 0.99), (0, v * 0.99), (0, u * 0.99)])
            p.tube("paint", [(s * 0.02, 0.04, 1.19), (s * 0.13, 0.03, 1.25), (s * 0.15, 0.03, 1.17), (s * 0.02, 0.04, 1.17)], 0.022, c, 5)
        if wide:
            del p.f[0]
            for _, pts, *_ in p.f:
                for v in pts: v -= Vector((-0.72, 0.2, 0)); v.rotate(Matrix.Rotation(1.25, 3, "Z")); v += Vector((-0.72, 0.2, 0))
        L = Vector((0, -0.62, 2.72)); p.tube("paint", [(0, 0.05, 3.36), (0, -0.35, 3.52), (0, -0.62, 3.46), (0, -0.62, 3.30)], 0.026, IRON, 6); p.tube("paint", [(0, 0.0, 3.12), (0, -0.2, 3.24), (0, -0.33, 3.5)], 0.018, IRON, 5); p.box("paint", (0, 0.0, 3.24), (0.12, 0.05, 0.40), IRON, 0.01)
        p.lathe("paint", L + Vector((0, 0, 0.44)), [(0.20, 0), (0.20, 0.03), (0.09, 0.13), (0.03, 0.18)], RUST, 8, smooth=False); p.lathe("paint", L, [(0, 0), (0.16, 0), (0.17, 0.04), (0.13, 0.06)], RUST, 8, smooth=False)
        for i in range(6): a = (i + 0.5) * math.tau / 6; p.box("paint", L + Vector((math.cos(a) * 0.155, math.sin(a) * 0.155, 0.25)), (0.02, 0.02, 0.41), IRON, 0.004)
        p.lathe(I, L + Vector((0, 0, 0.055)), [(0, 0), (0.115, 0.01), (0.125, 0.19), (0.115, 0.37), (0, 0.38)], "#ffb648", 8, kind=3)
    done(p)
shut("shut", False); shut("shut_own", True); shut("open_own", True, True); R = keep
# ---------- the edge of the canal, for when the sea hides it ----------
keep, R = R, random.Random("quay"); LIME, LINE = "#aeaf9f", "#a0957a"
for name, lean in (("moor", 0.03), ("moor2", -0.05)):  # a mooring post in the water, its head painted white as on any quay: it stands over the highest sea
    p = Piece(name); p.tube("paint", [(0, 0, -0.85), (lean * 0.6, 0, 0.7), (lean, 0.0, 1.48)], 0.105, WOOD2, 8, r2=0.095, cap=False)
    p.tube("paint", [(lean, 0, 1.48), (lean * 1.2, 0, 1.8)], 0.105, LIME, 8, r2=0.1, cap=False); p.lathe("paint", (lean * 1.2, 0, 1.8), [(0.125, -0.02), (0.125, 0.04), (0.07, 0.08), (0, 0.09)], LIME, 8, smooth=False)
    for z in (1.43, 1.5): p.lathe("paint", (lean, 0, z), [(0.10, -0.045), (0.145, 0), (0.10, 0.045)], LINE, 8)
    w = Piece(""); barnacles(w, 3, 0.09, 0.3, R, 1.3); p.add(w, (0, -0.12, 0.35)); done(p)
p = Piece("moorline")  # 3 m of rope from post to post, never under the sea, with cork floats that knock on it
pt = lambda t: (t * 1.5, 0, 1.36 + 0.13 * t * t); p.tube("paint", [pt(-1 + i / 4) for i in range(9)], 0.036, LINE, 6, cap=False)
for t in (-0.45, 0.1, 0.52): x, _, z = pt(t); p.lathe("paint", (x, 0, z - 0.02), [(0, -0.17), (0.07, -0.13), (0.085, -0.04), (0.05, 0.05), (0, 0.06)], LIME if t == 0.1 else "#b98f5c", 7)
done(p)
p = Piece("quaylamp")  # smaller and lower than the lamp of the way out: a cage on a post, at the corners of the bridge
p.tube("paint", [(0, 0, -0.85), (0, 0, 1.72)], 0.06, IRON, 7, r2=0.05); p.lathe("paint", (0, 0, 1.72), [(0.05, -0.05), (0.15, 0), (0.17, 0.05), (0.13, 0.06)], RUST, 8, smooth=False); p.lathe("paint", (0, 0, 2.08), [(0.2, 0), (0.2, 0.03), (0.09, 0.13), (0.03, 0.17), (0.03, 0.23), (0, 0.24)], RUST, 8, smooth=False)
for i in range(5): a = (i + 0.5) * math.tau / 5; p.box("paint", (math.cos(a) * 0.145, math.sin(a) * 0.145, 1.92), (0.02, 0.02, 0.34), IRON, 0.003)
p.lathe(I, (0, 0, 1.78), [(0, 0), (0.105, 0.01), (0.115, 0.14), (0.105, 0.28), (0, 0.29)], "#ffb648", 7, kind=3); done(p)
p = Piece("canalbed")  # 3 x 4.4 m of the bottom: silt in ridges, stones that fell in, weed, a jar, a plank
n, m = 8, 10; h = [[0.11 * math.sin(j * 1.1 + math.sin(i * math.tau / n) * 1.2) * (0 < j < m) + (R.uniform(-0.03, 0.03) if 0 < i < n else 0) for j in range(m + 1)] for i in range(n + 1)]; at = lambda i, j: (-1.5 + 3 * i / n, -2.2 + 4.4 * j / m, h[i][j])
for i in range(n):
    for j in range(m): k = (h[i][j] + h[i + 1][j + 1]) / 2; p.poly("paint", [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], "#56645a" if k > 0.05 else "#33443f" if k < -0.05 else "#445449", None, True)
p.poly("paint", [(-1.5, -2.2, -0.16), (1.5, -2.2, -0.16), (1.5, 2.2, -0.16), (-1.5, 2.2, -0.16)], "#33443f")  # under the ridges, so no gap shows the far bed of the sea
for i in range(9): x, y = R.uniform(-1.3, 1.3), R.uniform(-2, 2); k = R.uniform(0.18, 0.42); p.box("paint", (x, y, 0.06), (k, k * R.uniform(0.6, 1), k * 0.6), R.choice((DRESS, DRESS2, "#5d6b66")), 0.05, rot=(R.uniform(-0.3, 0.3), R.uniform(-0.3, 0.3), R.uniform(0, 3)), wob=0.03)
for i in range(22):
    x, y, a, k = R.uniform(-1.4, 1.4), R.uniform(-2.1, 2.1), R.uniform(0, 6.28), R.uniform(0.35, 0.75); c, s = math.cos(a), math.sin(a); p.poly("paint", [(x - 0.05 * s, y + 0.05 * c, 0), (x + 0.05 * s, y - 0.05 * c, 0), (x + 0.07 * s + c * k * 0.5, y - 0.07 * c + s * k * 0.5, k * 0.45), (x + c * k, y + s * k, k * 0.6)], R.choice((WEED, WEED2)))
p.box("paint", (0.3, 0.7, 0.14), (1.9, 0.24, 0.06), WOOD2, 0.015, rot=(0.1, 0.08, 0.7)); p.lathe("paint", (-0.75, -1.0, 0.18), [(0, -0.3), (0.13, -0.28), (0.2, 0), (0.1, 0.24), (0.12, 0.3)], "#7d5a47", 9, M=Matrix.Rotation(1.35, 4, "X")); w = Piece(""); barnacles(w, 8, 0.5, 0.5, R, 1.5); [v.rotate(Matrix.Rotation(-math.pi / 2, 3, "X")) for _, pts, *_ in w.f for v in pts]; p.add(w, (0.8, -0.9, 0.1)); done(p); R = keep
def archway(name, w, h, top, ruin):
    p = Piece(name); leg = 1.0; D = 0.9
    for s in (-1, 1):
        z = 0
        while z < h: k = R.uniform(0.4, 0.6); p.box("paint", (s * (w / 2 + leg / 2), 0, z + k / 2), (leg + R.uniform(-0.05, 0.05), D, k - 0.02), R.choice((DRESS, DRESS2)), 0.04, wob=0.03); z += k
    n = 11; r = w / 2
    for i in range(n): a = math.pi * (i + 0.5) / n; p.box("paint", (-math.cos(a) * (r + 0.28), 0, h + math.sin(a) * (r * 0.8 + 0.28)), (math.pi * r / n + 0.12, D + 0.06, 0.6), DRESS, 0.04, rot=(0, math.atan2(-math.cos(a), math.sin(a)), 0), wob=0.03)
    cols = int((w + 2 * leg) / 0.7)
    for i in range(cols):
        x = -(w / 2 + leg) + (w + 2 * leg) * (i + 0.5) / cols; u = min(1, abs(x) / r); z = h + (math.sqrt(1 - u * u) * r * 0.8 + 0.5 if abs(x) < r else 0); t = h + r * 0.8 + top * (R.uniform(0.1, 1.0) if ruin else 1)
        while z < t: k = R.uniform(0.4, 0.55); p.box("paint", (x, 0, z + k / 2), (0.72, D, k), DRESS2, 0.04, wob=0.03); z += k
    done(p)
archway("arch", 4.2, 3.4, 1.4, True); archway("gate", 3.2, 3.0, 1.8, False)
p = Piece("tower")  # the bell tower, at the end of its street
wall(p, -3.5, 3.5, 0, 9, [(0, 0, 2.4, 4.2, 1.2)], deep=0.8, step=2); surround(p, 0, 0, 2.4, 4.2, 1.2, sill=False); door(p, 0, 2.4, 4.1, 0); body(p, -3.5, 3.5, 9, 7)
for x0, x1, z0, z1, y in ((-3.2, 3.2, 9, 20, 0.3), (-3.0, 3.0, 20, 26, 0.5)):
    arch = [(0, 13.5, 0.9, 2.4, 0.45)] if z0 == 9 else [(-1.3, 21, 1.3, 3.6, 0.65), (1.3, 21, 1.3, 3.6, 0.65)]
    wall(p, x0, x1, z0, z1, arch, y=y, step=2); [surround(p, *a, y=y) for a in arch]
    b = 7 - y; [p.poly("stone", f, "#dfe6e4") for f in ([(x0, y, z0), (x0, y, z1), (x0, b, z1), (x0, b, z0)], [(x1, y, z0), (x1, b, z0), (x1, b, z1), (x1, y, z1)], [(x1, b, z0), (x0, b, z0), (x0, b, z1), (x1, b, z1)])]
    [quoins(p, s * x1, s, z1, y=y, base=z0) for s in (-1, 1)]; cornice(p, x0 - 0.2, x1 + 0.2, z0 + 0.1, y=y, out=0.35); cornice(p, x0 - 0.2, x1 + 0.2, z1, y=y, out=0.35)
p.poly("paint", [(-3, 1.2, 20), (3, 1.2, 20), (3, 1.2, 26), (-3, 1.2, 26)], "#0b1622"); p.lathe("paint", (0, 3.5, 22), [(1.3, 0), (1.05, 0.5), (0.8, 1.4), (0.4, 1.9), (0, 2)], RUST, 12)
for a, b in (((-3.3, 0.2), (3.3, 0.2)), ((3.3, 0.2), (3.3, 6.8)), ((3.3, 6.8), (-3.3, 6.8)), ((-3.3, 6.8), (-3.3, 0.2))): p.poly("roof", [(*a, 26), (*b, 26), (0, 3.5, 32)], "#ffffff", [(0, 0), (2.2, 0), (1.1, 2.2)])
done(p)

# ---------- a bowl of embers: what one goes down for. Origin at its foot; the game lights as many as there are embers ----------
keep, R = R, random.Random("bowl"); p = Piece("bowl"); p.lathe(I, (0, 0, 0), [(0.07, 0), (0.075, 0.025), (0.13, 0.06), (0.165, 0.12), (0.175, 0.135), (0.15, 0.135), (0.12, 0.10), (0, 0.10)], "#5b6468", 12)
for i in range(9): a = i * 2.4; d = 0.035 + 0.075 * (i / 9); p.box(I, (math.cos(a) * d, math.sin(a) * d, 0.125 + R.uniform(0, 0.025)), (0.06, 0.05, 0.045), "#ff8a2e" if i % 3 else "#ffc864", 0.02, rot=(R.random(), R.random(), a), kind=2)
for x, y, h, r, c in ((0.0, 0.0, 0.42, 0.085, "#ff9426"), (-0.07, 0.02, 0.22, 0.05, "#ff7a1c"), (0.075, 0.01, 0.26, 0.05, "#ff8420"), (0.0, -0.04, 0.23, 0.045, "#ffd27a")): p.lathe(I, (x, y, 0.13), [(0, 0), (r, h * 0.25), (r * 0.62, h * 0.6), (0, h)], c, 6, kind=2, smooth=False)
done(p); R = keep  # places.build.py goes on with the same dice

# ---------- the growths again for the distance, last: those before them keep their dice ----------
keep = R.getstate(); THIN = True; weeds(); shells("_far"); THIN = False; R.setstate(keep)

for k, v in TOTAL.items(): print(f"  {k:14} {v}")
print("PIECES", len(TOTAL), "TRIANGLES", sum(TOTAL.values()))
bpy.data.objects.remove(bpy.data.objects["Cube"]) if "Cube" in bpy.data.objects else None
for n in ("Camera", "Light"):
    if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
RAW = os.path.join(tempfile.gettempdir(), "city-raw.glb")
bpy.ops.export_scene.gltf(filepath=RAW, export_format="GLB", export_yup=True, export_vertex_color="ACTIVE", export_active_vertex_color_when_no_material=True, export_animations=False)
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
subprocess.run([os.path.join(HERE, "node_modules/.bin/gltfpack"), "-c", "-kn", "-km", "-kv", "-vtf", "-i", RAW, "-o", OUT], check=True)
print("SIZE", os.path.getsize(OUT))

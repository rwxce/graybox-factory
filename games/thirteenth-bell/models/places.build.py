"""The places that are not streets: the five districts of Vesper, the top of the bell tower, the great bell, the room with the table, the lanterns.
Blender --background --python-exit-code 1 --python models/places.build.py -- src/assets/models/places.glb

It borrows the hand of city.build.py (its Piece, wall, window, roof, table...) by running it as far as its export, then builds its own.
Same rules: metres, z up, fronts look at -y, and the same four materials (stone, roof, paint, inside)."""
import os
HERE_ = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE_, "city.build.py")).read().split("for k, v in TOTAL.items()")[0], "city.build.py", "exec"))
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
TOTAL = {}; R = random.Random(41); FAR = False
WHITE, ROPE, SOOT, BRICK, COPPER, COPPER2, BRONZE, BRONZE2 = "#f4f1e6", "#d8bd8a", "#454a50", "#93695a", "#5f9488", "#477a72", "#77836a", "#56695c"

def pane(p, x0, x1, z0, z1, y, arch=0.0, kind=1):
    n = 8; c, w = (x0 + x1) / 2, (x1 - x0) / 2; top = [(c - w * math.cos(math.pi * i / n), z1 - arch + arch * math.sin(math.pi * i / n)) for i in range(n + 1)] if arch else [(x0, z1), (x1, z1)]
    p.poly("inside", [(x0, y, z0), (x1, y, z0)] + [(x, y, z) for x, z in top[::-1]], "#ffffff", [(kind, 0)] * 2 + [(kind, 1)] * len(top))
def boards(name, spots, y=-0.22):
    """What closes a district that has emptied: planks nailed across every opening. spots: centre, foot, wide, high."""
    p = Piece(name)
    for c, b, w, h in spots:
        n = max(2, round(h / 0.6))
        for i in range(n): p.box("paint", (c, y, b + h * (i + 0.5) / n), (w + 0.5, 0.08, h / n - 0.05), R.choice((WOOD, WOOD2)), 0.012, rot=(0, R.uniform(-0.06, 0.06), 0))
        p.box("paint", (c, y - 0.08, b + h / 2), (0.24, 0.08, math.hypot(w, h) * 0.98), WOOD2, 0.012, rot=(0, math.atan2(w, h), 0))
    done(p)
def cloth(p, x, y, z, w, h, col, n=4):
    """Hangs from a line: uv.y 1 is held, 0 swings free."""
    pts = [[(x + w * (i / n - 0.5), y + 0.10 * math.sin(i * 1.9 + x) * j, z - h * j / 2 * (1 + 0.04 * math.sin(i * 2 + x))) for i in range(n + 1)] for j in range(3)]
    for j in range(2):
        for i in range(n): p.poly("paint", [pts[j + 1][i], pts[j + 1][i + 1], pts[j][i + 1], pts[j][i]], shade(col, 0.86 if i % 2 else 1.0), [(1, 1 - (j + 1) * 0.5)] * 2 + [(1, 1 - j * 0.5 - (0 if j else 0.004))] * 2)
def line(p, a, b, sag, r, col, n=10, m=5):
    a, b = Vector(a), Vector(b); p.tube("paint", [a.lerp(b, i / n) - Vector((0, 0, sag * (1 - (2 * i / n - 1) ** 2))) for i in range(n + 1)], r, col, m, cap=False)

# ---------- Forge: a black hall with fire in its mouths and three great chimneys ----------
p = Piece("forge"); doors = [(-4.4, 0, 3.0, 4.6, 1.5), (0, 0, 3.0, 4.6, 1.5), (4.4, 0, 3.0, 4.6, 1.5)]
wall(p, -7.5, 7.5, 0, 6.6, doors, step=2.5, deep=0.8)
for d in doors: surround(p, *d, sill=False); pane(p, d[0] - 1.5, d[0] + 1.5, 0, 4.6, 0.7, 1.5); [p.box("paint", (d[0] + s, 0.35, 2.2), (0.12, 0.12, 4.4), IRON, 0.01) for s in (-0.7, 0.7)]
body(p, -7.5, 7.5, 6.6, 11); quoins(p, -7.4, -1, 6.6); quoins(p, 7.4, 1, 6.6); cornice(p, -7.5, 7.5, 6.5, out=0.25); roofed(p, -7.5, 7.5, 6.6, 11, "gable", 4.2)
for x, y, h, r in ((-9.4, 5, 21, 1.35), (9.2, 3.5, 17.5, 1.2), (5.0, 9.5, 24, 1.4)):
    p.lathe("paint", (x, y, 0), [(r * 1.5, 0), (r * 1.45, 3), (r * 1.1, 3.4), (r * 0.92, h * 0.55), (r * 0.8, h - 1.6)], BRICK, 10); p.lathe("paint", (x, y, 0), [(r * 0.8, h - 1.6), (r * 1.02, h - 1.3), (r * 1.02, h - 0.2), (r * 0.8, h), (r * 0.5, h), (0, h - 0.4)], SOOT, 10)
    for k in (0.3, 0.5, 0.7): p.lathe("paint", (x, y, h * k), [(r * (1.17 - 0.35 * k), 0), (r * (1.2 - 0.35 * k), 0.12), (r * (1.17 - 0.35 * k), 0.34)], IRON, 10)
q = Piece(""); wall(q, -2.6, 2.6, 0, 3.4, [(0, 1, 2.6, 1.6, 0)], step=2.5); surround(q, 0, 1, 2.6, 1.6, 0); window(q, 0, 1, 2.6, 1.6, cols=4, rows=2, shutters=0); body(q, -2.6, 2.6, 3.4, 5); roofed(q, -2.6, 2.6, 3.4, 5, "eaves", 1.4); p.add(q, (-12.2, 1.0, 0))
p.box("paint", (10.6, -1.2, 3.2), (0.4, 0.4, 6.4), WOOD2, 0.04); p.box("paint", (9.4, -1.2, 6.1), (3.6, 0.36, 0.36), WOOD2, 0.04); p.box("paint", (9.6, -1.2, 5.2), (0.2, 0.2, 2.4), WOOD, 0.02, rot=(0, 0.8, 0)); p.tube("paint", [(8.0, -1.2, 6), (8.0, -1.2, 2.6)], 0.05, IRON, 5); p.box("paint", (8.0, -1.2, 2.2), (0.9, 0.7, 0.8), SOOT, 0.05)
for i in range(12): k = R.uniform(0.5, 1.1); p.box("paint", (11.5 + R.uniform(-1.6, 1.6), 0.4 + R.uniform(-1, 1), k * 0.3 + (0.5 if i < 4 else 0)), (k, k, k * 0.8), SOOT, 0.08, rot=(R.random(), R.random(), R.random()))
done(p); boards("forge_shut", [(d[0], 0.1, 3.0, 4.2) for d in doors])

# ---------- Infirmary: a white arcade, a gallery over it, and the sheets drying ----------
p = Piece("infirmary"); W = 11.0; arcs = [(-8.75 + i * 3.5, 0, 2.6, 4.0, 1.3) for i in range(6)]; ups = [(-8.75 + i * 3.5, 6.2, 1.3, 2.4, 0.65) for i in range(6)]
wall(p, -W, W, 0, 5.2, arcs, step=2.5, deep=1.0); wall(p, -W, W, 5.2, 9.6, ups, step=2.5)
p.poly("paint", [(-W, 2.6, 0), (W, 2.6, 0), (W, 2.6, 5), (-W, 2.6, 5)], "#3d5358")
for a in arcs: surround(p, *a, sill=False); pane(p, a[0] - 0.55, a[0] + 0.55, 1.0, 3.0, 2.5, 0.5)
for a in ups: surround(p, *a); window(p, *a, shutters=0)
body(p, -W, W, 9.6, 8); [quoins(p, s * (W - 0.05), s, 9.6) for s in (-1, 1)]; cornice(p, -W, W, 5.3, out=0.3); cornice(p, -W, W, 9.5, out=0.25); roofed(p, -W, W, 9.6, 8, "eaves", 2.8)
q = Piece(""); wall(q, -1.6, 1.6, 0, 5.2, [(0, 1.6, 1.4, 2.6, 0.7)], step=2.5); surround(q, 0, 1.6, 1.4, 2.6, 0.7); pane(q, -0.7, 0.7, 1.6, 4.2, 0.3, 0.7); body(q, -1.6, 1.6, 5.2, 3.2); roofed(q, -1.6, 1.6, 5.2, 3.2, "gable", 2.4); p.add(q, (0, 0.6, 9.6))
for y, z, xs in ((-2.6, 3.4, (-9.5, -4.7)), (-3.4, 3.6, (-3.6, 3.6)), (-2.6, 3.4, (4.7, 9.5))):
    for x in xs: p.box("paint", (x, y, z / 2), (0.14, 0.14, z), WOOD2, 0.02)
    line(p, (xs[0], y, z), (xs[1], y, z), 0.12, 0.025, ROPE, 6, 4); n = round((xs[1] - xs[0]) / 1.75)
    for i in range(n): cloth(p, xs[0] + (i + 0.5) * (xs[1] - xs[0]) / n, y, z - 0.1, 1.45, R.uniform(1.8, 2.4), WHITE)
for i in (0, 2, 3, 5): cloth(p, -8.75 + i * 3.5 + 1.75, -0.42, 8.9, 1.5, 3.0, WHITE)
done(p); boards("infirmary_shut", [(a[0], 0.2, 2.5, 3.2) for a in arcs] + [(a[0], 6.3, 1.3, 2.0) for a in ups])

# ---------- Ropewalk: one endless shed, open in front, and ropes in the air ----------
p = Piece("ropewalk"); W = 17.0
for i in range(12): x = -W + i * 2 * W / 11; p.box("paint", (x, 0.2, 2.1), (0.3, 0.3, 4.2), WOOD2, 0.03); p.box("paint", (x + 0.45, 0.2, 3.6), (0.16, 0.16, 1.3), WOOD, 0.02, rot=(0, 0.8, 0))
p.box("paint", (0, 0.2, 4.25), (2 * W + 0.6, 0.34, 0.34), WOOD, 0.03); wall(p, -W, W, 0, 4.2, [], y=4.8, step=5); body(p, -W, W, 4.2, 5.2, sides=(0, 0))
for i in range(11): x = -W + (i + 0.5) * 2 * W / 11; pane(p, x - 0.55, x + 0.55, 1.5, 2.9, 4.72)
roofed(p, -W, W, 4.35, 5.2, "eaves", 1.9)
for k in range(5): line(p, (-W, 0.9 + k * 0.7, 1.15 + 0.15 * (k % 2)), (W, 0.9 + k * 0.7, 1.15), 0.16, 0.07, ROPE, 16, 5)
for x in (-W - 2.2, -W / 3, W / 3, W + 2.2):  # the frames where the long ropes hang to dry
    h = 11.5 if abs(x) > W else 10
    for s in (-1, 1): p.box("paint", (x, -2.2 + s * 1.2, h / 2), (0.34, 0.34, h * 1.02), WOOD2, 0.03, rot=(s * 0.16, 0, 0))
    p.box("paint", (x, -2.2, h - 0.6), (0.5, 2.0, 0.34), WOOD, 0.03); p.lathe("paint", (x, -2.2, h - 0.2), [(0.5, 0), (0.5, 0.3), (0, 0.3)], IRON, 8)
xs = (-W - 2.2, -W / 3, W / 3, W + 2.2)
for a, b in zip(xs, xs[1:]):
    for k in range(4): line(p, (a, -2.9 + k * 0.5, 10.4 - k * 0.6 + (0.8 if abs(a) > W else 0)), (b, -2.9 + k * 0.5, 10.4 - k * 0.6 + (0.8 if abs(b) > W else 0)), 1.6 + 0.6 * k, 0.085, shade(ROPE, 1 - 0.07 * k), 12, 5)
for i in range(9):  # hanks
    x = -14 + i * 3.5; p.tube("paint", [(x + 0.42 * math.sin(a), -0.15, 2.9 + 0.95 * math.cos(a)) for a in (j * math.tau / 10 for j in range(11))], 0.13, ROPE, 6, cap=False)
for x in (-12.5, 11, 13.4): p.lathe("paint", (x, -3.4, 1.05), [(1.05, -0.8), (1.05, -0.62), (0.6, -0.6), (0.72, 0), (0.6, 0.6), (1.05, 0.62), (1.05, 0.8), (0, 0.8)], WOOD, 12, M=Matrix.Rotation(math.pi / 2, 4, "Y"), cols=[WOOD, WOOD, ROPE, ROPE, WOOD, WOOD, WOOD])
done(p); boards("ropewalk_shut", [(-W + (i * 2 + 1) * W / 11, 0.2, 2 * W / 11 - 0.6, 3.6) for i in range(11)], y=0.0)

# ---------- Archive: a drum of columns under a green dome ----------
p = Piece("archive"); C = (0, 7.5)
for i, (r, h) in enumerate(((9.4, 0.5), (8.9, 1.0), (8.4, 1.5))): p.lathe("paint", (*C, 0), [(r, 0), (r, h), (0, h)], DRESS if i % 2 else DRESS2, 24, smooth=False)
p.lathe("stone", (*C, 1.5), [(6.2, 0), (6.2, 8.2)], "#ffffff", 24)
for i in range(16):
    a = (i + 0.5) * math.tau / 16; x, y = C[0] + math.cos(a) * 7.5, C[1] + math.sin(a) * 7.5
    if math.sin(a) < 0.5: p.lathe("paint", (x, y, 1.5), [(0.62, 0), (0.62, 0.35), (0.44, 0.5), (0.38, 6.9), (0.6, 7.3), (0.6, 7.7)], "#a9b5ad", 8)
    b = i * math.tau / 16
    if math.sin(b) < 0.35:
        c, s = math.cos(b), math.sin(b); at = lambda u, z: (C[0] + c * 6.26 - s * u, C[1] + s * 6.26 + c * u, z)
        p.poly("inside", [at(-0.6, 3), at(0.6, 3), at(0.6, 7), at(0.3, 7.6), at(-0.3, 7.6), at(-0.6, 7)], "#ffffff", [(1, 0), (1, 0), (1, 1), (1, 1), (1, 1), (1, 1)])
p.lathe("paint", (*C, 9.2), [(8.1, 0), (8.2, 0.5), (8.4, 0.9), (7.2, 1.0), (6.7, 1.3), (6.7, 2.7), (7.0, 2.9), (7.0, 3.2)], DRESS, 24, smooth=False)
for i in range(12):
    a = i * math.tau / 12
    if math.sin(a) < 0.4: c, s = math.cos(a), math.sin(a); at = lambda u, z: (C[0] + c * 6.78 - s * u, C[1] + s * 6.78 + c * u, z); p.poly("inside", [at(-0.5, 10.7), at(0.5, 10.7), at(0.5, 11.7), at(-0.5, 11.7)], "#ffffff", [(1, 0), (1, 0), (1, 1), (1, 1)])
dome = [(6.8 * math.cos(t), 6.4 * math.sin(t)) for t in (i * 1.36 / 7 for i in range(8))]; p.lathe("paint", (*C, 12.4), dome, COPPER, 24)
for i in range(12): a = (i + 0.5) * math.tau / 12; p.tube("paint", [(C[0] + math.cos(a) * r * 1.01, C[1] + math.sin(a) * r * 1.01, 12.45 + z) for r, z in dome], 0.13, COPPER2, 4, cap=False)
p.lathe("paint", (*C, 18.6), [(1.7, 0), (1.7, 0.4), (1.2, 0.5)], DRESS, 10); p.lathe("inside", (*C, 19.1), [(1.05, 0), (1.05, 1.7)], "#ffffff", 8, kind=1); p.lathe("paint", (*C, 20.8), [(1.4, 0), (1.35, 0.25), (0.8, 1.0), (0.2, 1.4), (0.1, 3.2), (0, 3.2)], COPPER, 10)
for s in (-1, 1):
    q = Piece(""); hs = [(-1.3, 1.2, 1.1, 2.2, 0.55), (1.3, 1.2, 1.1, 2.2, 0.55)]; wall(q, -2.8, 2.8, 0, 5, hs, step=2.5)
    for h in hs: surround(q, *h); window(q, *h, shutters=0)
    body(q, -2.8, 2.8, 5, 7); cornice(q, -2.8, 2.8, 4.9, out=0.25); roofed(q, -2.8, 2.8, 5, 7, "eaves", 1.8); p.add(q, (s * 10.6, 4.0, 0))
done(p); boards("archive_shut", [(-10.6 - 1.3, 1.2, 1.2, 2.2), (-10.6 + 1.3, 1.2, 1.2, 2.2), (10.6 - 1.3, 1.2, 1.2, 2.2), (10.6 + 1.3, 1.2, 1.2, 2.2)], y=3.7)
p = Piece("archive_shut2"); [p.box("paint", (x, -0.05 + abs(x) * 0.12, 5.0), (0.24, 0.1, 6.0), WOOD2, 0.012, rot=(0, r, 0)) for x, r in ((-1.6, 0.3), (-1.2, -0.35), (1.6, -0.3), (1.2, 0.35), (0, 0.4))]; done(p)

# ---------- Harbour: masts over the quay, boats hung from their cranes ----------
def hull(p, at, L, col, turn=0.0, roll=0.0, n=8):
    q = Piece(""); rows = []
    for j in range(n + 1): t = j / n * 2 - 1; w = L * 0.19 * (1 - abs(t) ** 2.4) + 0.03; k = L * 0.07 * abs(t) ** 2.2; rows.append([(t * L / 2, s * w * f, z * L * 0.19 + k) for s, f, z in ((-1, 1, 1), (-1, 0.8, 0.45), (0, 0, 0), (1, 0.8, 0.45), (1, 1, 1))])
    for A, B in zip(rows, rows[1:]):
        for i in range(4): f = [A[i], B[i], B[i + 1], A[i + 1]]; q.poly("paint", f, shade(col, 1.0 if i in (0, 3) else 0.7)); q.poly("paint", [(x, y * 0.94, z + 0.04) for x, y, z in f[::-1]], WOOD2)
    for s in (0, 4): q.tube("paint", [r[s] for r in rows], L * 0.014, SHELL2, 5)
    for m, pts, *_ in q.f:
        for v in pts: v.rotate(Matrix.Rotation(roll, 3, "X"))
    p.add(q, at, turn)
p = Piece("harbour")
for i in range(11): p.box("paint", (-13 + i * 2.6, 1.6, -0.6), (2.56, 3.2, 1.2), R.choice((DRESS, DRESS2)), 0.06, wob=0.03)
p.poly("stone", [(-14.3, 0.02, -7), (14.3, 0.02, -7), (14.3, 0.02, -1.1), (-14.3, 0.02, -1.1)], "#9fb0ac")
for x, y, h, L in ((-7.5, 8.5, 21, 15), (3.0, 11, 25, 17), (11.5, 7.5, 18, 11)):
    hull(p, (x, y, -3.4), L, "#6b4a44" if x > 5 else "#4a5f66"); p.tube("paint", [(x, y, -2.5), (x + 0.2, y, h)], 0.3, WOOD, 7, r2=0.12); p.tube("paint", [(x + L * 0.5, y, 0.4), (x + L * 0.72, y, 2.6)], 0.16, WOOD, 6, r2=0.08)
    for k, w in ((0.45, 0.36), (0.68, 0.27), (0.86, 0.18)): p.box("paint", (x + 0.1, y - 0.3, h * k), (L * w * 1.5, 0.2, 0.2), WOOD, 0.02, rot=(0, R.uniform(-0.05, 0.05), 0)); [p.lathe("paint", (x + 0.1 + (i - 2) * L * w * 0.28, y - 0.35, h * k + 0.25), [(0.05, -L * w * 0.15), (0.3, -L * w * 0.05), (0.32, L * w * 0.06), (0.05, L * w * 0.15)], "#d9d0bd", 6, M=Matrix.Rotation(math.pi / 2, 4, "Y")) for i in range(5)]
    for s in (-1, 1): line(p, (x + s * L * 0.42, y, 0), (x + 0.2, y, h * 0.9), 0, 0.045, SOOT, 2, 4); line(p, (x + s * L * 0.2, y - 1, 0), (x + 0.1, y, h * 0.7), 0, 0.04, SOOT, 2, 4)
for x, s, z in ((-11.5, 1, 6.4), (-2.6, -1, 7.4), (7.6, 1, 6.8)):  # cranes, each with its boat out of the water
    p.box("paint", (x, 2.0, z / 2 + 0.6), (0.5, 0.5, z + 1.2), WOOD2, 0.05); p.box("paint", (x + s * 2.1, 2.0, z + 1.0), (5.6, 0.42, 0.42), WOOD, 0.04, rot=(0, -s * 0.16, 0)); p.box("paint", (x + s * 1.0, 2.0, z - 0.2), (0.28, 0.28, 3.0), WOOD, 0.03, rot=(0, s * 0.72, 0))
    c = x + s * 4.0; [p.tube("paint", [(c, 2.0, z + 1.4), (c + k * 1.6, 2.0, z - 2.1)], 0.045, ROPE, 5) for k in (-1, 1)]; hull(p, (c, 2.0, z - 3.1), 4.6, ("#a08f6c", "#5f8f92", "#8f6a55")[int(z * 10) % 3], roll=0.12)
q = Piece(""); hs = [(-1.2, 0, 1.2, 2.3, 0), (1.1, 1.0, 1.3, 1.3, 0)]; us = [(-1.1, 3.7, 1.0, 1.4, 0), (1.1, 3.7, 1.0, 1.4, 0)]; wall(q, -2.6, 2.6, 0, 3, hs, step=2.5); wall(q, -2.6, 2.6, 3, 5.8, us, step=2.5); surround(q, *hs[0], sill=False); door(q, -1.2, 1.2, 2.3, 0)
for h in [hs[1]] + us: surround(q, *h); window(q, *h, shutters=0)
body(q, -2.6, 2.6, 5.8, 5); roofed(q, -2.6, 2.6, 5.8, 5, "gable", 2.4); p.add(q, (-15.6, 1.0, 0)); p.add(q, (14.4, 1.5, 0))
for i in range(7): x = -4 + R.uniform(-3, 10); p.lathe("paint", (x, 0.9, 0), [(0.42, 0), (0.52, 0.45), (0.42, 0.9), (0, 0.9)], WOOD, 8)
done(p); boards("harbour_shut", [(-14.5, 1.0, 1.3, 1.3), (-16.7, 3.7, 1.0, 1.4), (-14.5, 3.7, 1.0, 1.4), (15.5, 1.0, 1.3, 1.3), (13.3, 3.7, 1.0, 1.4), (15.5, 3.7, 1.0, 1.4)], y=1.0)

p = Piece("lighthouse"); p.lathe("stone", (0, 0, 0), [(4.2, 0), (3.6, 4), (2.6, 22)], "#ffffff", 16); p.lathe("paint", (0, 0, 22), [(2.6, 0), (3.5, 0.5), (3.5, 0.9), (2.2, 1.0)], DRESS, 16); p.lathe("inside", (0, 0, 23), [(1.8, 0), (1.8, 3)], "#ffffff", 10, kind=1); p.lathe("paint", (0, 0, 26), [(2.4, 0), (2.2, 0.4), (0.9, 1.8), (0.15, 2.3), (0.08, 4), (0, 4)], COPPER, 12)
for i in range(8): a = i * math.tau / 8; p.box("paint", (math.cos(a) * 1.85, math.sin(a) * 1.85, 24.5), (0.14, 0.14, 3), IRON, 0.01)
done(p)

# ---------- the great wall's walk: where one stands at dawn ----------
p = Piece("walk"); x = -11.0
while x < 11: k = R.uniform(0.9, 1.4); [p.box("paint", (x + k / 2, 0.55 + j * 1.05, -0.15), (k - 0.02, 1.03, 0.3), R.choice((DRESS, DRESS2)), 0.03, wob=0.012) for j in range(6)]; x += k
for i in range(8): x = -9.8 + i * 2.8; p.box("paint", (x, 6.0, 0.3), (2.76, 0.7, 0.62), DRESS2, 0.05, wob=0.02); p.box("paint", (x, 6.0, 0.68), (2.72, 0.86, 0.16), DRESS, 0.04, wob=0.015)
p.box("paint", (0, 6.12, 0.3), (22, 0.3, 0.6), shade(DRESS2, 0.4), 0); p.poly("stone", [(-11, 6.3, -20), (11, 6.3, -20), (11, 6.3, 0), (-11, 6.3, 0)][::-1], "#dfe6e4"); done(p)

# ---------- the top of the bell tower ----------
p = Piece("belfry"); n = 10
for i in range(n):
    x = -7.4
    while x < 7.3:
        k = min(R.uniform(1.0, 1.9), 7.4 - x); k = 7.4 - x if 7.4 - x - k < 0.5 else k; y = -7.4 + (i + 0.5) * 14.8 / n; c = shade(R.choice((DRESS, DRESS2, "#7c918e")), R.uniform(0.62, 0.85))
        p.poly("paint", [(x + 0.03, y - 0.71, 0), (x + k - 0.03, y - 0.71, 0), (x + k - 0.03, y + 0.71, 0), (x + 0.03, y + 0.71, 0)], c); x += k
p.poly("paint", [(-7.5, -7.5, -0.03), (7.5, -7.5, -0.03), (7.5, 7.5, -0.03), (-7.5, 7.5, -0.03)], "#1b2f38")
for side in range(4):
    q = Piece("")
    for i in range(8):
        x = -6.1 + i * 1.74; broken = side == 0 and i in (5, 6) or side == 1 and i == 2; q.box("paint", (x, 7.5, 0.2 if broken else 0.36), (1.72, 0.62, 0.4 if broken else 0.72), DRESS2, 0.05, wob=0.03)
        if not broken: q.box("paint", (x, 7.5, 0.8), (1.76, 0.8, 0.18), DRESS, 0.04, wob=0.02)
    p.add(q, (0, 0, 0), side * math.pi / 2)
    z = 0; h = (7.4, 7.4, 3.1, 6.4)[side]; q = Piece("")  # a pier in every corner, one of them fallen
    while z < h: k = R.uniform(0.55, 0.85); q.box("paint", (7.4, 7.4, z + k / 2), (1.35 + R.uniform(-0.06, 0.06), 1.35, k - 0.02), R.choice((DRESS, DRESS2)), 0.06, wob=0.03); z += k
    if h > 7: q.box("paint", (7.4, 7.4, z + 0.12), (1.7, 1.7, 0.26), DRESS, 0.05, wob=0.02)
    p.add(q, (0, 0, 0), side * math.pi / 2)
def beam(p, a, b, w, col): a, b = Vector(a), Vector(b); d = b - a; q = Piece(""); q.box("paint", (0, 0, 0), (d.length, w, w), col, 0.05, wob=0.02); M = Matrix.Translation((a + b) / 2) @ d.to_track_quat("X", "Z").to_matrix().to_4x4(); [p.f.append((m, [M @ v for v in pts], c, u, sm)) for m, pts, c, u, sm in q.f]
beam(p, (-7.4, 7.2, 7.2), (7.4, 7.2, 7.2), 0.5, WOOD2); beam(p, (1.0, 7.4, 7.7), (1.0, -1.5, 7.7), 0.62, WOOD2); beam(p, (-7.4, 7.4, 7.7), (-7.4, -7.4, 7.0), 0.5, WOOD2); beam(p, (-7.2, 1.0, 7.4), (4.6, 1.0, 7.3), 0.5, WOOD); beam(p, (-2.0, 7.2, 7.4), (0.6, 5.0, 10.4), 0.3, WOOD); beam(p, (4.0, 7.2, 7.4), (1.6, 5.0, 10.4), 0.3, WOOD); beam(p, (1.0, 1.0, 7.9), (1.1, 5.0, 10.6), 0.3, WOOD)
w = Piece("rags")
for x, y, l in ((-6.3, 7.0, 2.2), (-4.6, 7.0, 1.4), (5.2, 7.0, 1.7), (-7.0, 2.4, 2.4), (-7.0, -1.8, 1.6)): cloth(w, x, y, 7.0, 0.7, l, "#66776f", 3)
for i in range(16): w.add(Piece(""), (0, 0, 0))
done(w)
for i in range(7): a = R.uniform(0, 6.28); k = R.uniform(0.25, 0.5); p.box("paint", (5.9 + R.uniform(-0.7, 0.5), -5.9 + R.uniform(-0.6, 0.8), k * 0.3), (k * 1.3, k, k * 0.7), DRESS2, 0.05, rot=(R.uniform(-0.3, 0.3), R.uniform(-0.3, 0.3), a), wob=0.03)
done(p)
def bell(p, a0=0.0, a1=1.0, n=28, inner=True):
    """The great bell. Its crack climbs from the lip on the side that looks at you; its waist carries a band and a row of waves."""
    prof = [(1.62, 0), (1.66, 0.10), (1.52, 0.30), (1.30, 0.62), (1.13, 1.05), (1.04, 1.55), (0.98, 2.0), (0.90, 2.25), (0.66, 2.46), (0.30, 2.56), (0, 2.58)]; cols = [BRONZE, BRONZE2, BRONZE, BRONZE, BRONZE2, BRONZE, BRONZE, BRONZE2, BRONZE, BRONZE]
    at = lambda r, z, k: (r * math.sin((a0 + (a1 - a0) * k / n) * math.tau), -r * math.cos((a0 + (a1 - a0) * k / n) * math.tau), z)
    for i, ((r0, z0), (r1, z1)) in enumerate(zip(prof, prof[1:])):
        for k in range(n):
            f = [at(r0, z0, k), at(r0, z0, k + 1), at(r1, z1, k + 1), at(r1, z1, k)]; f = f[:3] if r1 < 1e-4 else f; p.poly("paint", f, cols[i], None, True)
            if inner and r1 > 1e-4: p.poly("paint", [(x * 0.93, y * 0.93, z * 0.98 - 0.01) for x, y, z in f[::-1]], "#2c3a3a", None, True)
    for z, r in ((0.52, 1.40), (1.62, 1.045), (1.95, 1.0)):
        for k in range(n): a, b = at(r, z, k), at(r, z, k + 1); c, d = at(r + 0.045, z + 0.05, k + 1), at(r + 0.045, z + 0.05, k); e, f = at(r - 0.01, z + 0.1, k + 1), at(r - 0.01, z + 0.1, k); p.poly("paint", [a, b, c, d], "#94a083"); p.poly("paint", [d, c, e, f], "#94a083")
def crack(p):
    pts = [(0.06, 0.0), (0.02, 0.35), (0.13, 0.62), (0.05, 0.95), (0.17, 1.25), (0.10, 1.6), (0.20, 1.95)]; rad = lambda z: 1.66 - 0.55 * min(1, z / 1.05) ** 0.7 - 0.1 * max(0, z - 1.05) + 0.03
    for i, ((a, z), (b, y)) in enumerate(zip(pts, pts[1:])):
        w0, w1 = 0.13 * (1 - i / 6) + 0.012, 0.13 * (1 - (i + 1) / 6) + 0.008; f = lambda t, z: (rad(z) * math.sin(t), -rad(z) * math.cos(t), z); p.poly("paint", [f(a - w0, z), f(a + w0, z), f(b + w1, y), f(b - w1, y)], "#0b1622")
p = Piece("bell"); bell(p); crack(p); p.box("paint", (0, 0, 2.95), (0.5, 0.36, 0.8), WOOD2, 0.05); p.box("paint", (0, 0, 3.3), (2.2, 0.5, 0.5), WOOD, 0.05); [p.box("paint", (s * 0.55, 0, 2.95), (0.12, 0.56, 1.1), IRON, 0.02) for s in (-1, 1)]
p.tube("paint", [(0, 0, 2.3), (0.05, 0.05, 0.25)], 0.07, IRON, 6); p.lathe("paint", (0.05, 0.05, 0.0), [(0, -0.22), (0.2, -0.05), (0.2, 0.12), (0, 0.3)], IRON, 8); done(p)
# The same bell in the pieces it breaks into, all in the place they have in it: a crown that stays on its beam, shards, and the cracks between them.
keep, R = R, random.Random("break")
PROF = [(1.62, 0), (1.66, 0.10), (1.52, 0.30), (1.30, 0.62), (1.13, 1.05), (1.04, 1.55), (0.98, 2.0), (0.90, 2.25), (0.66, 2.46), (0.30, 2.56), (0, 2.58)]; TINTS = [BRONZE, BRONZE2, BRONZE, BRONZE, BRONZE2, BRONZE, BRONZE, BRONZE2, BRONZE, BRONZE]; FRESH = "#b9ad84"
CUTS = [0.10, 0.82, 1.62, 2.75, 3.75, math.tau - 1.62, math.tau - 0.74]; ZIG = [[(R.uniform(0.04, 0.13) if row % 2 else -R.uniform(0.04, 0.13)) * (1 if row else 0.4) for row in range(9)] for _ in CUTS]
cut = lambda s, row: CUTS[s % 7] + ZIG[s % 7][row] + (math.tau if s >= 7 else 0); on = lambda a, row, k=1.0, o=0.0: ((PROF[row][0] * k + o) * math.sin(a), -(PROF[row][0] * k + o) * math.cos(a), PROF[row][1])
SPLIT = [4, 5, 3, 5, 4, 5, 3]  # the row where each strip breaks across
def shard(name, s, lo, hi):
    p = Piece(name); m = max(2, round((cut(s + 1, 0) - cut(s, 0)) / 0.24))
    for row in range(lo, hi):
        at = lambda i, q, k=1.0: on(cut(s, q) + (cut(s + 1, q) - cut(s, q)) * i / m, q, k)
        for i in range(m):
            f = [at(i, row), at(i + 1, row), at(i + 1, row + 1), at(i, row + 1)]; p.poly("paint", f, TINTS[row], None, True); p.poly("paint", [at(i + a, row + b, 0.9) for a, b in ((0, 1), (1, 1), (1, 0), (0, 0))], "#2c3a3a", None, True)
        for i in (0, m): p.poly("paint", [at(i, row), at(i, row, 0.9), at(i, row + 1, 0.9), at(i, row + 1)], FRESH)
    for q in (lo, hi):
        for i in range(m): p.poly("paint", [at(i, q), at(i + 1, q), at(i + 1, q, 0.9), at(i, q, 0.9)], FRESH if q else TINTS[0])
    for z, r in ((0.52, 1.40), (1.62, 1.045), (1.95, 1.0)):
        if not PROF[lo][1] <= z < PROF[hi][1]: continue
        for i in range(m): a, b = (cut(s, lo + 1) + (cut(s + 1, lo + 1) - cut(s, lo + 1)) * (i + e) / m for e in (0, 1)); g = lambda t, rr, zz: (rr * math.sin(t), -rr * math.cos(t), zz); p.poly("paint", [g(a, r, z), g(b, r, z), g(b, r + 0.045, z + 0.05), g(a, r + 0.045, z + 0.05)], "#94a083"); p.poly("paint", [g(a, r + 0.045, z + 0.05), g(b, r + 0.045, z + 0.05), g(b, r - 0.01, z + 0.1), g(a, r - 0.01, z + 0.1)], "#94a083")
    done(p)
for s in range(7): shard(f"shard{s * 2}", s, 0, SPLIT[s]); shard(f"shard{s * 2 + 1}", s, SPLIT[s], 7)
p = Piece("bellcrown"); at = lambda k, q, w=1.0: on(k * math.tau / 28, q, w)
for row in range(7, 10):
    for k in range(28): f = [at(k, row), at(k + 1, row), at(k + 1, row + 1), at(k, row + 1)]; p.poly("paint", f[:3] if row == 9 else f, TINTS[row], None, True)
for k in range(28): p.poly("paint", [at(k, 7), at(k, 7, 0.86), at(k + 1, 7, 0.86), at(k + 1, 7)], FRESH)
p.poly("paint", [at(k, 7, 0.87) for k in range(28)][::-1], "#232f30")
p.box("paint", (0, 0, 2.95), (0.5, 0.36, 0.8), WOOD2, 0.05); p.box("paint", (0, 0, 3.3), (2.2, 0.5, 0.5), WOOD, 0.05); [p.box("paint", (s * 0.55, 0, 2.95), (0.12, 0.56, 1.1), IRON, 0.02) for s in (-1, 1)]
p.tube("paint", [(0, 0, 2.3), (0.05, 0.05, 0.25)], 0.07, IRON, 6); p.lathe("paint", (0.05, 0.05, 0.0), [(0, -0.22), (0.2, -0.05), (0.2, 0.12), (0, 0.3)], IRON, 8); done(p)
# The cracks: ribbons over the cuts, 0.44 wide, for a material of places.js. uv.y runs from the lip up (0 to 1); uv.x is twice the blow that opens it (0, 1, 2) and then 0.05 to 0.95 across it.
p = Piece("bellcracks")
def ribbon(path, blow):  # path: (angle, row or height as r, z)
    n = len(path) - 1; W2 = 0.22
    for i, ((a, r, z), (b, q, y)) in enumerate(zip(path, path[1:])):
        for j in range(4):
            g0, g1 = j / 4, (j + 1) / 4; v = lambda t, rr, zz, g: ((rr + 0.035) * math.sin(t + (g - 0.5) * 2 * W2 / rr), -(rr + 0.035) * math.cos(t + (g - 0.5) * 2 * W2 / rr), zz); pts = [v(a, r, z, g0), v(a, r, z, g1), v(b, q, y, g1), v(b, q, y, g0)]
            p.poly("inside", pts, "#ffffff", [(blow * 2 + 0.05 + g * 0.9, h) for g, h in ((g0, i / n), (g1, i / n), (g1, (i + 1) / n), (g0, (i + 1) / n))])
for s, blow in ((0, 0), (1, 1), (6, 1), (2, 2), (5, 2), (3, 2), (4, 2)): ribbon([(cut(s, q), *PROF[q]) for q in range(8)], blow)
done(p); R = keep
p = Piece("brokenbell")  # it fell in two, and one half still stands
q = Piece(""); bell(q, 0.08, 0.62, 18); [v.rotate(Matrix.Rotation(0.34, 3, "Y")) for _, pts, *_ in q.f for v in pts]; p.add(q, (0.9, 0.3, 0.32), 0.5); q = Piece(""); bell(q, 0.62, 1.04, 14); [v.rotate(Matrix.Rotation(-1.25, 3, "X")) for _, pts, *_ in q.f for v in pts]; p.add(q, (-1.6, -0.6, 1.0), -0.5)
for i in range(9): k = R.uniform(0.2, 0.55); a = R.uniform(0, 6.28); d = R.uniform(1.6, 3.4); p.slab("paint", [(-k / 2, 0), (k * 0.4, 0.05), (k * 0.6, k * 0.5), (0, k * 0.8)], math.sin(a) * d, math.sin(a) * d + 0.09, R.choice((BRONZE, BRONZE2))); [v.__iadd__(Vector((math.cos(a) * d, 0, 0))) for f in p.f[-6:] for v in f[1]]
done(p)

# ---------- lanterns ----------
p = Piece("lantern")  # hangs from its ring at the origin, 0.62 tall
p.tube("paint", [(0.07 * math.sin(a), 0, -0.07 + 0.07 * math.cos(a)) for a in (i * math.tau / 10 for i in range(11))], 0.012, RUST, 5, cap=False); p.lathe("paint", (0, 0, -0.62), [(0, 0), (0.17, 0), (0.18, 0.05), (0.15, 0.06)], RUST, 8, smooth=False); p.lathe("paint", (0, 0, -0.27), [(0.18, 0), (0.18, 0.03), (0.09, 0.12), (0.03, 0.14)], RUST, 8, smooth=False)
for i in range(8): a = (i + 0.5) * math.tau / 8; p.box("paint", (math.cos(a) * 0.155, math.sin(a) * 0.155, -0.41), (0.02, 0.02, 0.3), IRON, 0.004)
p.lathe("inside", (0, 0, -0.56), [(0, 0), (0.09, 0.03), (0.1, 0.07), (0, 0.09)], "#ff7a2a", 7, kind=2); p.lathe("inside", (0, 0, -0.5), [(0, 0), (0.055, 0.04), (0.03, 0.12), (0, 0.19)], "#ffd27a", 6, kind=2); p.lathe("inside", (0, 0, -0.55), [(0, 0), (0.115, 0.01), (0.125, 0.13), (0.115, 0.27), (0, 0.275)], "#ffb648", 8, kind=3); done(p)  # the glass is full of light, as in the lamp over the steps
p = Piece("lamppost"); p.tube("paint", [(0, 0, 0), (0, 0, 2.9)], 0.06, IRON, 7, r2=0.045); p.tube("paint", [(0, 0, 2.7), (-0.35, 0, 2.98), (-0.85, 0, 2.95), (-0.95, 0, 2.83)], 0.035, IRON, 6); p.tube("paint", [(0, 0, 2.2), (-0.3, 0, 2.5), (-0.45, 0, 2.93)], 0.022, IRON, 5); p.box("paint", (0, 0, 0.1), (0.42, 0.42, 0.3), DRESS2, 0.05, wob=0.02); done(p)

# ---------- her own house, alive: open towards the camera ----------
p = Piece("room"); X0, X1, D, H = -3.0, 6.2, 5.0, 3.1
q = p
def flat(pts, c, n=3):
    a, b, c2, d = [Vector(v) for v in pts]
    for i in range(n): q.poly(I, [a.lerp(b, i / n), a.lerp(b, (i + 1) / n), d.lerp(c2, (i + 1) / n), d.lerp(c2, i / n)], c)
flat([(X0, D, 0), (3.7, D, 0), (3.7, D, H), (X0, D, H)], PLASTER, 5); flat([(5.0, D, 0), (X1, D, 0), (X1, D, H), (5.0, D, H)], PLASTER, 1); flat([(3.7, D, 2.25), (5.0, D, 2.25), (5.0, D, H), (3.7, D, H)], PLASTER, 1)
flat([(X0, -4, 0), (X0, D, 0), (X0, D, H), (X0, -4, H)], PLASTER2, 4); flat([(X1, D, 0), (X1, -4, 0), (X1, -4, H), (X1, D, H)], PLASTER2, 4)
for i in range(24): y = -4 + i * 0.385; q.poly(I, [(X0, y, 0), (X1, y, 0), (X1, y + 0.375, 0), (X0, y + 0.375, 0)], shade(OAK, R.uniform(0.72, 0.9)))
q.poly(I, [(X0, -4, -0.01), (X1, -4, -0.01), (X1, D, -0.01), (X0, D, -0.01)], "#2a1a14"); q.poly(I, [(X0, D, H), (X1, D, H), (X1, -4, H), (X0, -4, H)], shade(OAK, 0.6))
for i in range(6): q.box(I, (X0 + 0.7 + i * 1.6, 0.5, H - 0.12), (0.2, 9, 0.22), OAK, 0.02)
q.box(I, (0, D - 0.28, 0.85), (2.3, 0.56, 0.2), "#b59a78", 0.02); q.box(I, (0, D - 0.3, 1.62), (2.5, 0.62, 0.14), OAK, 0.02); [q.box(I, (s * 0.98, D - 0.28, 0.75), (0.36, 0.56, 1.5), "#b59a78", 0.03) for s in (-1, 1)]; q.box(I, (0, D - 0.24, 2.4), (1.7, 0.46, 1.45), "#c2a884", 0.02, taper=0.8); q.box(I, (0, D - 0.28, 1.35), (1.7, 0.56, 0.4), "#b59a78", 0.02); q.poly(I, [(-0.8, D - 0.06, 0), (0.8, D - 0.06, 0), (0.8, D - 0.06, 1.2), (-0.8, D - 0.06, 1.2)], "#1c100c")
for x, h, r in ((-0.3, 0.42, 0.12), (0.0, 0.62, 0.16), (0.28, 0.38, 0.12), (0.12, 0.3, 0.1)): q.lathe(I, (x, D - 0.32, 0.12), [(0, 0), (r, 0.1), (r * 0.7, h * 0.5), (0.03, h * 0.85), (0, h)], "#ffb347", 7, kind=2)
[q.tube(I, [(-0.55, D - 0.35, 0.08 + i * 0.07), (0.55, D - 0.28, 0.1 + i * 0.05)], 0.07, CHAIR, 6) for i in range(2)]
for x, h, c in ((-0.95, 0.26, "#5f7a72"), (-0.65, 0.18, "#c57a35"), (0.7, 0.3, "#d9cdb4"), (0.98, 0.2, "#5f7a72")): q.lathe(I, (x, D - 0.35, 1.69), [(0.05, 0), (0.09, h * 0.35), (0.05, h * 0.75), (0.07, h), (0, h)], c, 8)
# the window over the street, the open door, the marks of two children's heights beside it
q.poly(I, [(-2.65, D - 0.02, 1.05), (-1.45, D - 0.02, 1.05), (-1.45, D - 0.02, 2.35), (-2.65, D - 0.02, 2.35)], "#ffffff", [(1, 0), (1, 0), (1, 1), (1, 1)])
for a, b in (((-2.65, 1.05), (-1.45, 1.05)), ((-2.65, 2.35), (-1.45, 2.35)), ((-2.65, 1.7), (-1.45, 1.7))): q.box(I, ((a[0] + b[0]) / 2, D - 0.06, a[1]), (1.3, 0.1, 0.07), OAK, 0.01)
for x in (-2.65, -2.05, -1.45): q.box(I, (x, D - 0.06, 1.7), (0.07, 0.1, 1.36), OAK, 0.01)
for x in (3.7, 5.0): q.box(I, (x, D - 0.04, 1.14), (0.16, 0.2, 2.3), CHAIR, 0.015)
q.box(I, (4.35, D - 0.04, 2.3), (1.46, 0.2, 0.16), CHAIR, 0.015); q.box(I, (5.42, D - 0.62, 1.1), (0.08, 1.24, 2.16), OAK, 0.01, rot=(0, 0, 0.55))
for i, z in enumerate((0.92, 1.0, 1.12, 1.2, 1.33, 1.46)): q.box(I, (3.45 + (i % 2) * 0.09, D - 0.02, z), (0.14, 0.02, 0.018), "#3a2620", 0.001)
q.poly(I, [(3.2, D + 3.2, -0.1), (6.2, D + 3.2, -0.1), (6.2, D + 3.2, 3), (3.2, D + 3.2, 3)], "#26343c"); q.poly(I, [(3.4, D, -0.02), (5.4, D, -0.02), (6.2, D + 3.2, -0.02), (3.0, D + 3.2, -0.02)], "#33434a"); [q.poly(I, [(x, D + 3.15, z), (x + 0.5, D + 3.15, z), (x + 0.5, D + 3.15, z + 0.8), (x, D + 3.15, z + 0.8)], "#ffffff", [(1, 0), (1, 0), (1, 1), (1, 1)]) for x, z in ((3.7, 1.3), (4.7, 1.3))]
# shelves, hooks with two small coats, a wooden boat
q.box(I, (2.45, D - 0.16, 1.75), (1.3, 0.3, 0.05), OAK, 0.01); q.box(I, (2.45, D - 0.16, 2.25), (1.3, 0.3, 0.05), OAK, 0.01)
for i in range(6): q.lathe(I, (1.95 + i * 0.2, D - 0.16, 1.78 if i % 2 else 2.28), [(0.07, 0), (0.08, 0.1), (0.05, 0.2), (0, 0.2)], ("#d9cdb4", "#5f7a72", "#c08a3e")[i % 3], 7)
hq = Piece(""); hull(hq, (0, 0, 0), 0.6, "#8a5c38"); [q.poly(I, pts, c) for m, pts, c, u, sm in hq.f]; [v.__iadd__(Vector((2.5, D - 0.18, 1.78))) for f in q.f[-len(hq.f):] for v in f[1]]
t = Piece(""); table(t, 2.3, 1.15); candles(t, (0, 0.05, 0.8))
for x, y in ((-0.72, -0.33), (0.72, -0.33), (-0.72, 0.36), (0.72, 0.36)): t.lathe(I, (x, y, 0.8), [(0.08, 0.0), (0.17, 0.02), (0.18, 0.035), (0.12, 0.03), (0, 0.025)], "#fff6e2", 12); t.box(I, (x + 0.24, y, 0.805), (0.018, 0.2, 0.01), BRASS, 0.002); t.box(I, (x - 0.24, y, 0.805), (0.018, 0.2, 0.01), BRASS, 0.002); t.lathe(I, (x + 0.2, y + 0.2 * (1 if y < 0 else -1), 0.8), [(0.035, 0), (0.05, 0.1), (0, 0.1)], "#9fb8b0", 7)
t.lathe(I, (0.36, 0.0, 0.8), [(0.15, 0), (0.18, 0.03), (0, 0.03)], BRASS, 10); t.lathe(I, (0.36, 0, 0.83), [(0.13, 0), (0.12, 0.07), (0.06, 0.11), (0, 0.12)], "#c57a35", 9); t.lathe(I, (-0.36, 0, 0.8), [(0.13, 0), (0.17, 0.11), (0.15, 0.13), (0, 0.10)], "#b8c4bc", 10)
for x, y, a in ((-0.7, -0.85, math.pi), (0.75, -0.87, math.pi - 0.2), (-0.7, 0.85, 0.1), (0.7, 0.88, 0)): chair(t, (x, y, 0), a)
q.add(t, (2.7, 1.5, 0)); done(p)

# ---------- what those who live by the lantern leave on the wall. Origin at the foot of the parapet, -y towards you ----------
R = random.Random("terrace")
def leaves(name, spots, y=-0.22):
    """A district without light has closed its shutters: two leaves of slats over every opening, painted a cold blue."""
    p = Piece(name)
    for c, b, w, h in spots:
        k = R.uniform(0.88, 1.08)
        for s in (-1, 1):
            p.box("paint", (c + s * (w + 0.2) / 4, y, b + h / 2), ((w + 0.2) / 2 - 0.05, 0.08, h + 0.15), shade("#71838d", k), 0)
            for i in range(3): p.box("paint", (c + s * (w + 0.2) / 4, y - 0.05, b + h * (0.18 + 0.32 * i)), ((w + 0.2) / 2 - 0.12, 0.05, 0.13), shade("#51626d", k), 0)
    done(p)
leaves("forge_closed", [(x, 0.05, 3.0, 4.4) for x in (-4.4, 0, 4.4)]); leaves("infirmary_closed", [(-8.75 + i * 3.5, 0.1, 2.5, 3.5) for i in range(6)] + [(-8.75 + i * 3.5, 6.2, 1.3, 2.2) for i in range(6)])
leaves("ropewalk_closed", [(-17 + (i * 2 + 1) * 17 / 11, 0.1, 34 / 11 - 0.6, 3.7) for i in range(11)], y=0.0); leaves("archive_closed", [(s * 10.6 + t * 1.3, 1.2, 1.2, 2.2) for s in (-1, 1) for t in (-1, 1)], y=3.7)
leaves("harbour_closed", [(-14.5, 1.0, 1.3, 1.3), (-16.7, 3.7, 1.0, 1.4), (-14.5, 3.7, 1.0, 1.4), (15.5, 1.0, 1.3, 1.3), (13.3, 3.7, 1.0, 1.4), (15.5, 3.7, 1.0, 1.4)], y=1.0)
ROPE, ROPE2 = "#8d8470", "#6d6758"
def coil(p, c, r, n, col=ROPE):
    for i in range(n): k = r * (1 - 0.05 * (i % 2)) + R.uniform(-0.02, 0.02); a0 = R.random() * 6; p.tube("paint", [(c[0] + math.cos(a0 + a * math.tau / 14) * k + (i % 2) * 0.03, c[1] + math.sin(a0 + a * math.tau / 14) * k, c[2] + 0.045 + i * 0.075) for a in range(15)], 0.045, col if i % 2 else shade(col, 0.82), 6, cap=False)
def pole(p, a, b, hook=True):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); p.tube("paint", [a, b], 0.04, "#a2947c", 6)
    p.tube("paint", [b - d * 0.35, b + d * 0.02], 0.045, IRON, 6); p.tube("paint", [b, b + d * 0.32], 0.026, IRON, 5)
    if hook: p.tube("paint", [b + d * 0.02, b + d * 0.10 + Vector((0.16, 0, 0)), b + d * 0.02 + Vector((0.27, 0, 0)), b - d * 0.12 + Vector((0.27, 0, 0)), b - d * 0.19 + Vector((0.20, 0, 0))], 0.024, IRON, 5)
p = Piece("hooks")  # what they pull her out with: three long boathooks against the wall, and their rope
for x, t, h in ((-0.32, 0.10, 2.75), (0.02, -0.06, 2.45), (0.40, 0.16, 2.95)): pole(p, (x, -0.85, 0.02), (x + t, 0.30 + 0.25 * (h - 2.4), h))
coil(p, (0.05, -0.55, 0), 0.24, 2, ROPE2); done(p)
p = Piece("coil"); coil(p, (0, -0.62, 0), 0.40, 5); p.tube("paint", [(0.38, -0.62, 0.36), (0.52, -0.35, 0.40), (0.55, -0.10, 0.72), (0.56, 0.10, 0.83), (0.60, 0.5, 0.82), (0.62, 0.9, 0.55)], 0.045, ROPE, 6); p.tube("paint", [(-0.36, -0.75, 0.05), (-0.62, -0.98, 0.045), (-0.85, -0.85, 0.045), (-1.02, -1.0, 0.045)], 0.045, ROPE2, 6); done(p)
p = Piece("brazier")  # cold: iron, ash and black coal
for i in range(3): a = i * math.tau / 3 + 0.5; p.tube("paint", [(math.cos(a) * 0.40, -0.6 + math.sin(a) * 0.40, 0), (math.cos(a) * 0.20, -0.6 + math.sin(a) * 0.20, 0.55), (math.cos(a) * 0.34, -0.6 + math.sin(a) * 0.34, 0.98)], 0.028, IRON, 5)
p.lathe("paint", (0, -0.6, 0.55), [(0, 0), (0.22, 0.02), (0.36, 0.20), (0.40, 0.36), (0.42, 0.38), (0.36, 0.36), (0.30, 0.26), (0, 0.30)], "#4b4f52", 12, smooth=False)
for i in range(11): a = i * 2.4; d = 0.27 * math.sqrt(i / 11); p.box("paint", (math.cos(a) * d, -0.6 + math.sin(a) * d, 0.87 + R.uniform(0, 0.05)), (0.13, 0.11, 0.10), "#2b2e31" if i % 3 else "#a3a39c", 0.02, rot=(R.random(), R.random(), a))
done(p)
p = Piece("crate")  # with the blanket that waits for her
for z in (0.10, 0.31, 0.52): p.box("paint", (0, -0.92, z), (0.92, 0.04, 0.19), R.choice((WOOD, WOOD2)), 0.012, wob=0.008); [p.box("paint", (s * 0.45, -0.6, z), (0.04, 0.62, 0.19), R.choice((WOOD, WOOD2)), 0.012, wob=0.008) for s in (-1, 1)]
for x in (-0.40, 0.40): p.box("paint", (x, -0.95, 0.31), (0.09, 0.04, 0.62), WOOD2, 0.012)
for i in range(3): p.box("paint", (0, -0.81 + i * 0.21, 0.64), (0.98, 0.20, 0.04), WOOD, 0.012, wob=0.006)
for i in range(3): p.box("paint", (-0.05 + i * 0.02, -0.60, 0.70 + i * 0.075), (0.62 - i * 0.03, 0.46, 0.07), ("#8c9a9c", "#a9b0ab", "#7f8f94")[i], 0.03, wob=0.012)
p.box("paint", (0.12, -0.86, 0.60), (0.30, 0.05, 0.36), "#a9b0ab", 0.02, wob=0.012); done(p)

for k, v in TOTAL.items(): print(f"  {k:14} {v}")
print("PIECES", len(TOTAL), "TRIANGLES", sum(TOTAL.values()))
RAW = os.path.join(tempfile.gettempdir(), "places-raw.glb")
bpy.ops.export_scene.gltf(filepath=RAW, export_format="GLB", export_yup=True, export_vertex_color="ACTIVE", export_active_vertex_color_when_no_material=True, export_animations=False)
subprocess.run([os.path.join(HERE_, "../node_modules/.bin/gltfpack"), "-c", "-kn", "-km", "-kv", "-vtf", "-i", RAW, "-o", OUT], check=True)
print("SIZE", os.path.getsize(OUT))

# The people, from nothing: heads, hair, clothes and the drawing of each face.
#   Blender --background --python-exit-code 1 --python models/people.build.py -- src/assets/models/people.glb
# Blender axes: x = their left, -y = in front of them, z up. They face +z in the game.
# A head is one smooth surface; what makes it somebody is drawn: eyes, brows, mouth and scars are painted by this script into one
# picture (ten faces, 512 px each). Hair is locks that run from the crown. Each person is one mesh with one material.
import bpy, bmesh, sys, math, time, os, tempfile
import numpy as np

OUT = sys.argv[sys.argv.index("--") + 1]
T0 = time.time(); D = math.pi / 180
V = lambda *a: np.array(a, float)
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def srgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def noise(p, f, seed=0):
    r = np.random.default_rng(seed); p = np.asarray(p, float); out = 0
    for i in range(6): d = unit(r.normal(size=3)) * f * r.uniform(.6, 1.5); out = out + np.sin(p @ d + r.uniform(0, 6.28))
    return out / 3
def ridge(x): return 1 - 2 * np.abs(((x / math.pi) % 1) * 2 - 1)
def spline(pts, n):
    """A soft curve through the points."""
    p = np.asarray(pts, float); k = len(p); t = np.linspace(0, k - 1, n); i = np.clip(np.floor(t).astype(int), 0, k - 2); f = (t - i)[:, None]; g = lambda j: p[np.clip(j, 0, k - 1)]
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)

# ================================================================ the drawing of the faces. Millimetres from the point between the eyes
PX, SPAN, X0, Z0 = 512, 180., -90., -118.  # each face is a square of 180 mm
class Paint:
    def __init__(s, skin): n = PX * 2; s.n = n; s.x, s.z = np.meshgrid(X0 + (np.arange(n) + .5) * SPAN / n, Z0 + (np.arange(n) + .5) * SPAN / n); s.skin = srgb(skin); s.c = np.tile(s.skin, (n, n, 1))
    def lay(s, mask, color, a=1.): color = srgb(color) if isinstance(color, str) else color; s.c = lerp(s.c, color, np.clip(mask, 0, 1)[..., None] * a)
    def inside(s, pts, soft=.35, n=40, closed=True):
        """1 inside a soft closed curve."""
        p = np.asarray(pts, float); q = spline(np.vstack([p, p[:1]]), n * 2) if closed == "round" else p; at, x, z = s.near(q, soft + 1); w = np.zeros(x.shape, bool); d = np.full(x.shape, 1e9)
        for a, b in zip(q, np.roll(q, -1, 0)):
            e = b - a; L = e @ e
            if L < 1e-12: continue
            t = np.clip(((x - a[0]) * e[0] + (z - a[1]) * e[1]) / L, 0, 1); d = np.minimum(d, np.hypot(x - a[0] - t * e[0], z - a[1] - t * e[1]))
            if a[1] != b[1]: w ^= ((a[1] > z) != (b[1] > z)) & (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0])
        m = np.zeros(s.x.shape); m[at] = ss(-soft, soft, np.where(w, d, -d)); return m
    def near(s, q, pad): lo = np.clip(((q.min(0) - pad - V(X0, Z0)) * s.n / SPAN).astype(int), 0, s.n - 1); hi = np.clip(((q.max(0) + pad - V(X0, Z0)) * s.n / SPAN).astype(int) + 2, 1, s.n); at = (slice(lo[1], hi[1]), slice(lo[0], hi[0])); return at, s.x[at], s.z[at]
    def line(s, pts, widths, soft=.3, n=28):
        """1 on a brush line whose width changes along it."""
        q = spline(pts, n); w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(widths)), widths) / 2; at, x, z = s.near(q, max(widths) + 1); m = np.zeros(x.shape)
        for i in range(n - 1):
            a, b = q[i], q[i + 1]; e = b - a; t = np.clip(((x - a[0]) * e[0] + (z - a[1]) * e[1]) / (e @ e + 1e-9), 0, 1); r = lerp(w[i], w[i + 1], t); m = np.maximum(m, ss(soft, -soft, np.hypot(x - a[0] - t * e[0], z - a[1] - t * e[1]) - r))
        o = np.zeros(s.x.shape); o[at] = m; return o
    def out(s): return s.c.reshape(PX, 2, PX, 2, 3).mean((1, 3))
def both(pts): return [pts, [(-x, z) for x, z in pts]]
def draw_eye(p, side, iris, lash="#15161c", white="#d3cac2", cx=31., cz=2., half=14., top=6.6, low=5., r=6.6, tilt=1.5, look=(0, 0), lid=2.6, blind=False, bag=None, crease=4.2, lower=.7, shade="#8f8a90", outer=1.0):
    """One eye. half: half its width; top, low: how open; tilt: outer corner up; look: where the iris goes."""
    X = lambda x, z: (side * (cx + x), cz + z); up = [X(-half, -1.6), X(-half * .62, top * .72), X(-half * .1, top), X(half * .5, top * .82 + tilt * .4), X(half, tilt)]; dn = [X(half, tilt), X(half * .45, -low * .78 + tilt * .3), X(-half * .1, -low), X(-half * .62, -low * .72), X(-half, -1.6)]
    U, L = spline(up, 20), spline(dn, 20); eye = p.inside(np.vstack([U, L[1:-1]]), .3)
    if bag is not None: p.lay(p.inside([X(-half * .9, -3), X(-half * .3, -low - .5), X(half * .5, -low), X(half * .95, -1), X(half * .7, -low - 4), X(0, -low - 6.2), X(-half * .7, -low - 3.6)], .7, closed="round"), bag, .62); p.lay(p.line([X(-half * .7, -low - 3.4), X(0, -low - 6), X(half * .72, -low - 3.6)], [.2, .8, .2]), bag, .8)
    p.lay(eye, white); ic = V(side * cx + look[0], cz + .7 + look[1]); dd = np.hypot(p.x - ic[0], (p.z - ic[1]) * .94)
    if blind: p.lay(eye * ss(r + .3, r - .3, dd), "#b9bfc0"); p.lay(eye * ss(r + .5, r - .1, dd) * ss(r - 1.5, r - .7, dd), "#8c9799"); p.lay(eye * ss(2.6, 1.8, dd), "#d9dedd")
    else:
        c = srgb(iris); p.lay(eye * ss(r + .3, r - .3, dd), c * .45); p.lay(eye * ss(r - .9, r - 1.5, dd), c); p.lay(eye * ss(r - 1.2, r - 1.8, dd) * ss(.4, -1.5, p.z - ic[1]), np.clip(c * 1.35, 0, 1)); p.lay(eye * ss(2.9, 2.3, dd), "#0d1016"); p.lay(eye * ss(1.45, .95, np.hypot(p.x - ic[0] + 2.4, p.z - ic[1] - 2.3)), "#f2f5f3")
    low_ = np.vstack([U, (U - V(0, lid + .6))[::-1]]); p.lay(eye * p.inside(low_, .5), shade, .55)  # the shadow of the lid on the eye
    p.lay(p.line(up, [lid * .5, lid * .95, lid * 1.1, lid * 1.05, lid * .7]), lash); p.lay(p.line([X(half * .6, top * .68 + tilt * .5), X(half * 1.0, tilt), X(half + 3.6 * outer, tilt - 1.4 + 1.2 * outer)], [lid * .7, lid, .2]), lash)
    p.lay(p.line(dn[:4], [.9, lower, lower * .7, .1]), lash, .8); p.lay(p.line([X(-half * .75, top + crease * .55), X(0, top + crease), X(half * .8, top * .8 + crease * .7 + tilt * .5)], [.2, .9, .2]), p.skin * .52, .85)

faces = {}
def nil():
    # Drawn for 3 m away, where one pixel is 4 mm on a computer and 8 on a phone: few shapes, large and dark. Nothing here is finer than that needs
    p = Paint("#b4876d"); dark = p.skin * V(.66, .60, .60); INKY = "#12131a"; LIP = "#35171a"
    for s in (1, -1):
        p.lay(p.inside([(s * 9, 4), (s * 15, 13), (s * 40, 14), (s * 40, 8), (s * 24, 9)], 1.2, closed="round"), dark, .2)
        draw_eye(p, s, "#3a525d", lash=INKY, white="#f4eee6", cx=33., cz=-2., half=18.5, top=4.6, low=7.4, r=9.4, tilt=-2.6, look=(.8, -1.4), lid=7.4, crease=6.6, lower=2.4, shade="#bdbbbd", outer=1.3)
        ix, iz = s * 33 + .8, -4.6; d = np.hypot(p.x - ix, p.z - iz); under = ss(-.6, -1.6, p.z) * ss(-9.9, -9.1, p.z)  # what the lid leaves of the eye
        p.lay(under * ss(7.6, 7.0, d), "#1b2830"); p.lay(under * ss(5.9, 5.3, d) * ss(iz + 1, iz - 1.5, p.z), "#58747f"); p.lay(under * ss(3.4, 2.8, d), "#0a0c11"); p.lay(ss(2.5, 1.8, np.hypot(p.x - ix + 3.6, p.z - iz - 1.0)), "#ffffff"); p.lay(p.line([(s * 20, -13.5), (s * 32, -17), (s * 45, -14)], [.5, 2.2, .4]), dark, .8)
        p.lay(p.inside([(s * 8, 17.0), (s * 22, 18.6), (s * 40, 18.6), (s * 59, 10.0), (s * 43, 27.0), (s * 22, 28.5), (s * 8.5, 27.0)], .5), INKY)
    p.lay(p.inside([(2.5, 8), (5, -8), (10.5, -27), (14, -33), (8, -36), (1, -35), (4, -25), (2.6, -8)], .5), dark, .75)  # the shadow side of the nose
    p.lay(p.line([(-9, -33.5), (-4, -36), (2, -35.6), (9, -33.5)], [.6, 2.6, 2.8, .8]), "#5a322b")
    p.lay(p.inside([(-15, -57), (0, -56), (15, -57), (9, -64.5), (0, -65.8), (-9, -64.5)], .8), "#a0655a", .75)
    p.lay(p.line([(-24, -60.2), (-13, -56.6), (-4, -55.0), (0, -56.0), (4, -55.0), (13, -56.6), (24, -60.2)], [1.4, 4.2, 5.0, 5.2, 5.0, 4.2, 1.4]), LIP)
    p.lay(p.inside([(-12, -69), (0, -70.2), (12, -69), (8, -74), (0, -75.2), (-8, -74)], .6, closed="round"), dark, .85)
    p.lay(p.inside([(46, -12), (80, 0), (80, -90), (34, -96), (44, -66), (56, -40)], .6), dark, .55)  # the far cheek turns away
    sc = [(63, -37), (55, -52), (47, -64), (41, -78), (33, -92)]; p.lay(p.line(sc, [.3, 2.8, 2.0, 2.8, .5], .5), "#bd8875"); p.lay(p.line(sc, [.2, 1.2, .8, 1.3, .3]), "#8e3f38")
    for a, b in (((56, -47), (60, -51)), ((49, -61), (44, -65)), ((43, -74), (47, -78))): p.lay(p.line([a, b], [.2, .9]), "#8e3f38")
    return p
faces["nil"] = nil
def oda_face():
    p = Paint("#bb8f74"); dark, ln = p.skin * V(.70, .64, .62), p.skin * V(.52, .45, .44)
    for s in (1, -1): p.lay(p.inside([(s * 50, 13), (s * 14, 8), (s * 10, -2), (s * 30, 9), (s * 48, 4)], 1.2, closed="round"), dark, .5); p.lay(p.inside([(s * 66, -30), (s * 52, -28), (s * 36, -48), (s * 42, -54), (s * 58, -44)], 1.0, closed="round"), dark, .55)
    draw_eye(p, -1, "#4a5c58", half=14, top=4.6, low=4.4, r=6.2, tilt=-1.6, look=(-.5, 0), lid=2.6, bag=dark, crease=3.4, cz=.5); draw_eye(p, 1, "#b9bfc0", half=13.5, top=3.8, low=4.2, r=6.2, tilt=-2., look=(0, 0), lid=2.2, blind=True, bag=dark, crease=3.6, cz=.5, white="#cdc6be", shade="#a39f9c")
    for s in (1, -1):
        p.lay(p.inside([(s * 8, 11), (s * 20, 15), (s * 36, 19), (s * 53, 12.5), (s * 40, 24.5), (s * 21, 21.5), (s * 8, 17.5)], .5), "#dcd9d1"); p.lay(p.line([(s * 8, 11), (s * 20, 14.6), (s * 36, 18.6), (s * 53, 12.2)], [.4, 1.1, 1., .3]), "#8b827b")
        for a in ([(s * 14, -31), (s * 22, -40), (s * 27, -52), (s * 28, -63)], [(s * 49, -8), (s * 56, -13), (s * 60, -20)], [(s * 50, -3), (s * 59, -4), (s * 66, -8)], [(s * 34, -36), (s * 38, -52), (s * 36, -68)], [(s * 46, -26), (s * 49, -44), (s * 46, -58)], [(s * 26, -58), (s * 25, -70), (s * 21, -78)], [(s * 22, -9), (s * 32, -12.5), (s * 43, -10)], [(s * 5, 12), (s * 6, 19), (s * 5, 25)]): p.lay(p.line(a, [.2, 1.3, .2]), ln, .8)
    for z, w in ((33, 34), (41, 40), (50, 30)): p.lay(p.line([(-w, z - 2), (-w * .4, z + 1.4), (2, z - .6), (w * .5, z + 1.5), (w, z - 2)], [.1, 1.1, .7, 1.1, .1]), ln, .7)
    p.lay(p.inside([(1.5, 9), (5, -8), (10.5, -27), (13, -33), (7, -35), (3, -34.5), (4, -25), (2.4, -8)], .5), dark, .6)
    for s in (1, -1): p.lay(p.line([(s * 10, -33), (s * 6, -35.6), (s * 3, -34.6)], [.4, 1.6, .4]), "#4a2c26"); p.lay(p.line([(s * 12.5, -26), (s * 14, -31), (s * 11, -35)], [.2, 1., .3]), ln)
    p.lay(p.line([(-25, -61), (-13, -57), (-4, -55.4), (0, -56), (4, -55.4), (13, -57), (25, -61)], [.8, 1.6, 1.5, 1.7, 1.5, 1.6, .8]), "#54302a"); p.lay(p.inside([(-14, -57.4), (14, -57.4), (8, -61.6), (-8, -61.6)], .8, closed="round"), "#a56f60", .5); p.lay(p.inside([(-9, -65.5), (0, -66.8), (9, -65.5), (0, -69.2)], .5, closed="round"), dark, .8); return p
def corb_face():
    p = Paint("#b98a6d"); dark = p.skin * V(.70, .63, .62)
    for s in (1, -1):
        draw_eye(p, s, "#4f8290", half=14.5, top=6.0, low=5.0, r=6.9, tilt=.2, look=(-.8, .2), lid=2.8, bag=dark, crease=3.6, cz=0); p.lay(p.inside([(s * 8, 11), (s * 20, 14), (s * 36, 18), (s * 50, 14.5), (s * 37, 21.6), (s * 20, 18.8), (s * 9, 15.6)], .4), "#33241d")
    g = np.random.default_rng(6)
    for i in range(46): x, z = g.uniform(-44, 44), g.uniform(-31, -9); x += 0 if abs(x) > 9 or z < -14 else 12; p.lay(ss(.35, -.35, np.hypot(p.x - x, p.z - z) - g.uniform(.45, .95)), "#80513b", .75)
    for a, w in (([(58, -22), (46, -30), (38, -40)], [1, 7, 2]), ([(62, -30), (50, -40), (45, -46)], [1, 6, 1]), ([(52, -20), (42, -27)], [1, 4])): p.lay(p.line(a, w, 1.4), "#3a302c", .62)
    p.lay(p.inside([(1.5, 6), (4, -9), (8.5, -27), (10.5, -32), (6, -33.5), (3, -33), (3.6, -25), (2, -8)], .5), dark, .5)
    for s in (1, -1): p.lay(p.line([(s * 8.5, -32.5), (s * 5.2, -34.4), (s * 3, -33.6)], [.4, 1.4, .4]), "#4a2c24")
    p.lay(p.line([(-18, -57.8), (-9, -55.2), (0, -55.4), (9, -55.2), (18, -57.8)], [.6, 1.5, 1.7, 1.5, .6]), "#52302a"); p.lay(p.inside([(-12, -56.4), (12, -56.4), (7, -61.5), (-7, -61.5)], .8, closed="round"), "#a86f5e", .5); p.lay(p.inside([(-8, -65), (0, -66), (8, -65), (0, -68.2)], .5, closed="round"), dark, .7); return p
def elna_face():
    p = Paint("#b98c70"); dark, ln = p.skin * V(.71, .64, .62), p.skin * V(.55, .47, .45)
    for s in (1, -1):
        draw_eye(p, s, "#7d8a90", half=14.5, top=7.4, low=5.4, r=6.7, tilt=-.8, look=(-.6, .8), lid=2.7, bag=dark, crease=3.8, cz=-.5, outer=1.2); p.lay(p.inside([(s * 8, 18.5), (s * 18, 18.6), (s * 34, 18.2), (s * 50, 11.5), (s * 35, 21.2), (s * 19, 22.4), (s * 8.5, 23)], .4), "#2b2529")
        for a in ([(s * 14, -32), (s * 21, -41), (s * 25, -51)], [(s * 49, -6), (s * 57, -10)], [(s * 5, 15), (s * 6, 21), (s * 4, 27)], [(s * 24, -11), (s * 34, -13.5), (s * 44, -10)]): p.lay(p.line(a, [.2, 1.1, .2]), ln, .7)
    p.lay(p.line([(-22, 38), (-8, 36), (0, 39), (8, 36), (22, 38)], [.1, 1, .6, 1, .1]), ln, .6)
    p.lay(p.inside([(1.5, 8), (4, -8), (9, -27), (11, -32), (6.5, -33.5), (3, -33), (3.8, -25), (2.2, -8)], .5), dark, .55)
    for s in (1, -1): p.lay(p.line([(s * 8.5, -32.6), (s * 5.4, -34.6), (s * 3, -33.8)], [.4, 1.4, .4]), "#4a2c26")
    p.lay(p.inside([(-17, -58), (-8, -53.2), (0, -54.4), (8, -53.2), (17, -58), (8, -64.8), (0, -66), (-8, -64.8)], .5), "#9a5d50"); p.lay(p.inside([(-13, -58), (-6, -56), (0, -56.4), (6, -56), (13, -58), (6, -61), (0, -61.6), (-6, -61)], .4), "#3d1e1e"); p.lay(p.inside([(-6, -56.4), (6, -56.4), (5, -57.8), (-5, -57.8)], .4), "#d8cfc4"); p.lay(p.inside([(-8, -69.5), (0, -70.5), (8, -69.5), (0, -72.6)], .5, closed="round"), dark, .7); return p
def plain(skin, iris, brow, bz=0., thick=1., open_=1., old=False, child=False, mouth="#53302a", stubble=None):
    def f():
        p = Paint(skin); dark, ln = p.skin * V(.71, .64, .62), p.skin * V(.55, .47, .45); k = 1.22 if child else 1.
        if stubble: p.lay(p.inside([(-60, -40), (-30, -46), (0, -40), (30, -46), (60, -40), (44, -90), (0, -114), (-44, -90)], 4., closed="round"), stubble, .30)
        for s in (1, -1):
            draw_eye(p, s, iris, half=14 * (1.05 if child else 1), top=6.2 * k * open_, low=5. * k, r=6.6 * k, tilt=.2, lid=2.7, bag=None if child else dark, crease=3.6, cz=-2. if child else 0, look=(0, .4)); p.lay(p.inside([(s * 9, 13 + bz), (s * 20, 15 + bz * .6), (s * 36, 17), (s * 49, 12.5), (s * 36, 17 + 4 * thick), (s * 20, 15.4 + bz * .6 + 4 * thick), (s * 9.5, 13 + bz + 4 * thick)], .4), brow)
            if old: [p.lay(p.line(a, [.2, 1.2, .2]), ln, .8) for a in ([(s * 14, -31), (s * 23, -42), (s * 27, -54)], [(s * 49, -5), (s * 58, -9)], [(s * 45, -24), (s * 47, -42)], [(s * 24, -10), (s * 34, -13), (s * 44, -9)])]
            p.lay(p.line([(s * 8, -32.6), (s * 5, -34.4), (s * 3, -33.6)], [.4, 1.3, .4]), ln * .7)
        if old: [p.lay(p.line([(-w, z - 1), (0, z + 1), (w, z - 1)], [.1, 1.1, .1]), ln, .7) for z, w in ((34, 30), (43, 34))]
        if not child: p.lay(p.inside([(1.5, 6), (4, -9), (9, -27), (11, -32), (6, -33.5), (3, -33), (3.6, -25), (2, -8)], .5), dark, .5)
        w = 14 if child else 19; p.lay(p.line([(-w, -57.6), (-w * .5, -55.6), (0, -55.8), (w * .5, -55.6), (w, -57.6)], [.6, 1.4, 1.6, 1.4, .6]), mouth); p.lay(p.inside([(-8, -64.5), (0, -65.5), (8, -64.5), (0, -67.8)], .5, closed="round"), dark, .6)
        if child: [p.lay(ss(9, 5, np.hypot(p.x - s * 42, (p.z + 28) * 1.5)), "#b8705a", .28) for s in (1, -1)]
        return p
    return f
faces.update(oda=oda_face, corb=corb_face, elna=elna_face, folk0=plain("#b2866b", "#5a4a3a", "#2c2420", 0, 1.25, .85, stubble="#4b4240"), folk1=plain("#c09478", "#5d6a58", "#4a382c", 3.5, .75), folk2=plain("#b88c74", "#6b777c", "#c9c5bc", 2, 1.4, .75, old=True), folk3=plain("#c1937a", "#59483a", "#2f2624", 3, .7, 1., child=True))

def young(iris, brow, lip, thick=1., wide=1.):
    """Iria and her brother as he was: the same drawing, his brows heavier and his mouth wider."""
    def f():
        p = Paint("#b98a6e"); dark = p.skin * V(.68, .61, .61); INKY = "#14151c"
        for s in (1, -1):
            p.lay(p.inside([(s * 9, 4), (s * 15, 13), (s * 40, 14), (s * 40, 8), (s * 24, 9)], 1.2, closed="round"), dark, .2)
            draw_eye(p, s, iris, lash=INKY, white="#eee7df", cx=32.5, cz=-1.5, half=17.5 * wide, top=5.2, low=6.8, r=8.9, tilt=-1.6, look=(.4, -.9), lid=6.4 * thick, crease=6.4, lower=1.8, shade="#b3afb2", outer=1.3)
            p.lay(p.inside([(s * 9, 16.5), (s * 22, 18.8), (s * 40, 19.4), (s * 57, 12.0), (s * 42, 19.8 + 5.4 * thick), (s * 22, 19 + 6.6 * thick), (s * 9.5, 16.8 + 6.2 * thick)], .5), brow)
        p.lay(p.inside([(2.5, 8), (5, -8), (9.5, -27), (12.5, -32.5), (7.5, -35), (1, -34.5), (4, -25), (2.6, -8)], .5), dark, .65)
        p.lay(p.line([(-8, -33.2), (-3.5, -35.4), (2, -35), (8, -33.2)], [.6, 2.2, 2.4, .8]), "#5a322b")
        p.lay(p.inside([(-14, -57), (0, -55.6), (14, -57), (8, -64.8), (0, -66), (-8, -64.8)], .8), lip, .8)
        p.lay(p.line([(-20 * wide, -59.4), (-11, -56.6), (-4, -55.4), (0, -56.2), (4, -55.4), (11, -56.6), (20 * wide, -59.4)], [1.0, 3.2, 3.8, 4.0, 3.8, 3.2, 1.0]), "#3a1c1e")
        p.lay(p.inside([(-10, -69), (0, -70), (10, -69), (7, -73.4), (0, -74.6), (-7, -73.4)], .6, closed="round"), dark, .75); p.lay(p.inside([(46, -12), (80, 0), (80, -90), (34, -96), (44, -66), (56, -40)], .6), dark, .4)
        return p
    return f
faces.update(iria=young("#46586a", "#16171f", "#a5675d", .9, .98), brother=young("#42596a", "#14151c", "#9a6156", 1.15, 1.04))

# ================================================================ heads: millimetres again, turned to metres at the end
class Shape:
    def __init__(s, name): s.name, s.P, s.F, s.C, s.W, s.N, s.U, s.O, s.n = name, [], [], [], [], [], [], [], 0
    def add(s, P, F, color="#ffffff", weight=None, normals=None, uv=None, out=None):  # what has a place in the picture is skin
        P = np.asarray(P, float).reshape(-1, 3); c = color(P) if callable(color) else np.tile(srgb(color) if isinstance(color, str) else color, (len(P), 1)) if np.ndim(color) < 2 else color
        w = weight(P) if callable(weight) else weight or {}; s.W.append((s.n, {b: np.broadcast_to(np.asarray(x, float), len(P)) for b, x in w.items()})); s.P.append(P); s.C.append(np.clip(c, 0, 1)); s.F += [tuple(int(i) + s.n for i in f) for f in F]
        z = np.zeros((len(P), 3)); s.N.append(z if normals is None else normals); s.O.append(out if out is not None else z if normals is None else normals); s.U.append(np.full((len(P), 2), np.nan) if uv is None else uv); s.n += len(P)
def grid_normals(P, wrap): du = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if wrap else np.gradient(P, axis=0); return unit(np.cross(du, np.gradient(P, axis=1)))
def sheet(P, thick, mask=None, wrap=False, out=None):
    n, m = P.shape[:2]; cu = n if wrap else n - 1; N = grid_normals(P, wrap)
    if out is not None: N = N * np.sign(np.sum(N * out(P), -1).mean() + 1e-9)
    mask = np.ones((cu, m - 1), bool) if mask is None else mask; A, B = P + N * thick * .5, P - N * thick * .5; F = []; o = n * m; ix = lambda i, j: (i % n) * m + j; seen = {}
    for i in range(cu):
        for j in range(m - 1):
            if not mask[i, j]: continue
            q = [ix(i, j), ix(i + 1, j), ix(i + 1, j + 1), ix(i, j + 1)]; F += [q, [x + o for x in reversed(q)]]
            for a, b in zip(q, q[1:] + q[:1]):
                if (b, a) in seen: del seen[(b, a)]
                else: seen[(a, b)] = 1
    return np.concatenate([A.reshape(-1, 3), B.reshape(-1, 3)]), F + [(b, a, a + o, b + o) for a, b in seen]
def loft(rings, cap=True):
    R = np.asarray(rings, float); m, n = R.shape[:2]; F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]; P = R.reshape(-1, 3)
    if cap:
        for r, rev in ((0, 1), (m - 1, 0)): c = len(P); P = np.vstack([P, R[r].mean(0)]); F += [((r * n + (j + 1) % n, r * n + j, c) if rev else (r * n + j, r * n + (j + 1) % n, c)) for j in range(n)]
    return P, F
def tube(path, radii, n=8, flat=1., up=V(0, 0, 1), cap=True, wob=None):
    path = np.asarray(path, float); d = unit(np.gradient(path, axis=0)); rings = []; a = np.arange(n) * 2 * math.pi / n
    for i, (p, t) in enumerate(zip(path, d)):
        x = unit(np.cross(up, t)) if abs(up @ t) < .97 else unit(np.cross(V(0, 1, 0), t)); y = np.cross(t, x); r = radii[i]; rx, ry = (r if np.ndim(r) else (r, r * flat)); k = wob(i, a) if wob else 0; rings.append(p + np.outer(np.cos(a) * (rx + k), x) + np.outer(np.sin(a) * (ry + k), y))
    return loft(rings, cap)

HZ = [-112, -104, -92, -80, -68, -56, -44, -30, -15, 0, 15, 30, 48, 66, 82, 96, 107, 114]
class Head:
    """at: where the point between the eyes is, in metres. size 1 = 226 mm from chin to crown. Everything else is what makes a face long, square, old or a child's."""
    def __init__(h, at, size=1., wide=1., jaw=1., chin=0., nose=1., brow=1., cheek=0., tilt=0., deep=1., slot=0, long_=0.):
        h.at, h.k, h.slot, h.tilt = np.asarray(at, float), size / 1000, slot, tilt
        h.w = lambda z: np.interp(z, HZ, V(26, 34, 45, 54, 60.5, 65, 68.5, 71.5, 73.5, 75, 76, 76, 74, 69, 60, 46, 28, 4)) * wide * lerp(1, jaw, ss(-15, -80, z)) + cheek * np.exp(-((z + 28) / 20) ** 2)
        h.f = lambda z: np.interp(z, HZ, V(74, 82, 85.5, 84, 82, 82.5, 83, 83, 82, 82, 86, 89, 88, 82, 71, 54, 32, 4)) * deep + chin * np.exp(-((z + 92) / 14) ** 2) + (brow - 1) * 4 * np.exp(-((z - 20) / 9) ** 2)
        h.b = lambda z: np.interp(z, HZ, V(20, 26, 36, 48, 60, 70, 79, 88, 95, 100, 103, 104, 101, 93, 80, 61, 36, 4))
        h.nose = nose; h.jawz = lambda a: np.interp(np.abs(a) / D, [0, 14, 35, 60, 80, 100, 125, 180], V(-112, -110, -99, -80, -62, -40, -46, -52)) - long_ * ss(90, 20, np.abs(a) / D)
    def bump(h, x, z):
        n = h.nose; up = np.interp(z, [-43, -38.5, -33, -28, -20, 0, 12, 20], [0, 9, 17, 18.5, 15, 7, 2.5, 0]) * n; sx = np.interp(z, [-40, -32, -20, 0, 14], [9.5, 8.2, 6.2, 5., 7.]); wing = 6 * n * np.exp(-((np.abs(x) - 10.5) / 4.2) ** 2 - ((z + 32) / 5.5) ** 2)
        eye = -6.5 * np.exp(-((np.abs(x) - 31) / 15) ** 2 - ((z - 1) / 10) ** 2); lip = 3.2 * np.exp(-(x / 15) ** 2 - ((z + 56) / 7) ** 2) - 2.2 * np.exp(-(x / 14) ** 2 - ((z + 69) / 5) ** 2)
        return up * np.exp(-(x / sx) ** 2) + wing + eye + lip
    def pt(h, a, z, out=0., detail=1.):
        """A point of the head: a from the front to the left, z in mm; out in mm along the way out."""
        a, z = np.broadcast_arrays(np.asarray(a, float), np.asarray(z, float)); s, c = np.sin(a), np.cos(a); w, f, b = h.w(z), h.f(z), h.b(z); e = np.where(c > 0, 2.35, 2.); q = (np.abs(s) ** e + np.abs(c) ** e) ** (-1 / e); x = s * q * w; y = np.where(c > 0, f, b) * c * q; y = y + detail * h.bump(x, z) * (c > 0) * ss(.0, .35, c)
        r = np.stack([x, -y, z], -1); return r + unit(np.stack([s / w, -c / np.where(c > 0, f, b), 0 * s], -1)) * np.asarray(out)[..., None] if np.any(out) else r
    def world(h, P): P = np.asarray(P, float); t = h.tilt; y, z = P[..., 1], P[..., 2]; return np.stack([P[..., 0], y * math.cos(t) - z * math.sin(t), y * math.sin(t) + z * math.cos(t)], -1) * h.k + h.at
    def uv(h, P): u = np.clip((P[..., 0] - X0) / SPAN, .01, .99); v = np.clip((P[..., 2] - Z0) / SPAN, .01, .99); sx, sy = h.slot % 4, h.slot // 4; return np.stack([(sx + u) / 4, (sy + v) / 3], -1)
    def skin(h, shape, weight, cols=(0, 4, 8.5, 13, 18, 24, 31, 39, 48, 58, 70, 84, 100, 125, 155), rows=(1, .965, .92, .875, .83, .79, .755, .725, .70, .67, .63, .58, .53, .48, .43, .38, .33, .25, .15, 0), neck=(48, 54, 1.0), under=("#ffffff", "#b99a92"), nz=-190.):
        a = np.array([-180.] + [-c for c in cols[::-1]][:-1] + list(cols)) * D; n = len(a); G = []; S = []
        for t in rows: z = lerp(112., h.jawz(a), t); G.append(h.pt(a, z)); S.append(h.pt(a, z, 0, .35))
        J = G[0]; rows_ = list(range(len(rows)))
        nk = np.stack([np.sin(a) * neck[0], -np.cos(a) * neck[1] + 18, 0 * a], -1); lo = [lerp(J, nk + V(0, 0, 1) * (J[:, 2:3] - 4), .45) - V(0, 0, 3.5), nk + V(0, 0, 1) * np.minimum(J[:, 2:3] - 14, -84), nk * V(neck[2], neck[2], 0) + V(0, 0, nz)]
        G = np.stack(lo[::-1] + G, 1); S = np.stack(lo[::-1] + S, 1); m = G.shape[1]; N = grid_normals(S, True); N[:, -1] = V(0, 0, 1); N = N * np.sign(np.sum(N * (S - V(0, 8, -20)), -1).mean()); P = G.reshape(-1, 3); F = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)]
        c = np.ones((n, m, 3)); c[:, 0] = c[:, 1] = srgb(under[1]); c[:, 2] = srgb(under[1]); front = np.abs(a) < 95 * D; uv = h.uv(G); uv[~front] = h.uv(V(-85, 0, -112)); uv[:, :2] = h.uv(V(-85, 0, -112)); shape.add(h.world(P), F, c.reshape(-1, 3), weight, N.reshape(-1, 3), uv.reshape(-1, 2))
        for s in (-1, 1): h.ear(shape, s, weight)
    def ear(h, shape, s, weight, size=1.):
        c = h.pt(s * 96 * D, -12.) + V(s * 1, 4, 0); ax = unit(V(s * .55, .75, 0)); q = np.arange(9) * 2 * math.pi / 9; prof = lambda k, o: c + np.outer(np.cos(q) * 11 * k * size, ax) + np.outer(np.sin(q) * 19 * k * size * (1 - .16 * np.cos(q + .6)), V(0, .18, 1)) + V(s, -.35, 0) * o + np.outer((np.cos(q) > 0) * 5, V(s * .7, 0, 0))
        P, F = loft([prof(.75, -5), prof(1, 1), prof(.84, 3.5), prof(.5, -.5)]); col = np.concatenate([np.full(27, 1.), np.full(9, .62), [1, .55]]); shape.add(h.world(P), F, np.outer(col, V(1, 1, 1)), weight, None, np.tile(h.uv(V(-85, 0, -112)), (len(P), 1)), np.tile(V(s, -.3, 0), (len(P), 1)))

# hair: a lock starts at one place of the head and runs to another; it swells, thins to a point and keeps an edge along its back
def lock(shape, h, pts, w, color, weight, n=6, thick=.42, lift=(2, 7, 3), tip=.0, tone=None, twist=0., root=.55):
    """pts: (degrees from the front to the left, z in mm, extra out in mm)."""
    P = spline(np.stack([h.pt(a * D, z, o + 2., 0) for a, z, o in pts]), n); path(shape, h.world(P), h.world(V(0, 10, 0)), w * h.k, color, weight, thick, tip, tone, twist, root)
def path(shape, P, centre, w, color, weight, thick=.42, tip=0., tone=None, twist=0., root=.55):
    n = len(P); d = unit(np.gradient(P, axis=0)); o = P - centre; o = unit(o - np.sum(o * d, 1)[:, None] * d); x = np.cross(d, o); t = np.linspace(0, 1, n); W = w * .5 * np.interp(t, [0, .3, .62, .86, 1], [root, 1, .86, .46, tip]); a = twist * t; o, x = o * np.cos(a)[:, None] + x * np.sin(a)[:, None], x * np.cos(a)[:, None] - o * np.sin(a)[:, None]
    L, R, B = P - x * W[:, None], P + x * W[:, None], P + (o * thick * 1.35 + x * .22) * W[:, None]; Q = np.stack([L, B, R], 1); F = [(i * 3 + j, i * 3 + (j + 1) % 3, (i + 1) * 3 + (j + 1) % 3, (i + 1) * 3 + j) for i in range(n - 1) for j in range(3)]
    c = np.tile(srgb(color) if isinstance(color, str) else color, (n * 3, 1)); c = c * np.tile(V(.86, 1.12, .82), n)[:, None]; c = c if tone is None else lerp(c, srgb(tone), (np.repeat(np.exp(-((t - .38) / .10) ** 2), 3) * np.tile(V(.2, .75, 0), n))[:, None])
    N = np.stack([unit(o * .5 - x), unit(o + x * .15), unit(o * .5 + x)], 1); shape.add(Q.reshape(-1, 3), F, c, weight, N.reshape(-1, 3), out=np.zeros((n * 3, 3)))  # the underside looks in: that is where the contour comes from

# coral, as on the Drowned: tapered rods that root in what they grow on
CORAL, CORAL_LOW, CORAL_TIP = srgb("#d6cab1"), srgb("#a8987f"), srgb("#e8dfc9")
def rods(shape, limbs, weight, n=5):
    a = np.arange(n) * 2 * math.pi / n
    for p, q, ra, rb, end in limbs:
        p, q = np.asarray(p, float), np.asarray(q, float); d = unit(q - p); x = unit(np.cross(d, V(.31, .93, .2))); R = np.outer(np.cos(a), x) + np.outer(np.sin(a), np.cross(d, x)); rings = [(p - d * ra * .35, ra, 0), (q, rb * (1.12 if end else 1), 0)] + ([(q + d * rb * .9, rb * .6, 1.2)] if end else [])
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(n)] + ([tuple(2 * n + j for j in range(n))] if end else []); shape.add(np.concatenate([c + R * r for c, r, k in rings]), F, np.concatenate([np.tile(CORAL if not (end and i) else CORAL_TIP, (n, 1)) for i in range(len(rings))]), weight, np.concatenate([unit(R + d * k) for c, r, k in rings]))
def branch(pts, r0, r1, twigs):
    q = np.asarray(pts, float); n = len(q); r = np.linspace(r0, r1, n); L = [(q[i], q[i + 1], r[i], r[i + 1], i == n - 2) for i in range(n - 1)]
    for i, d, ln, fork in twigs:
        e = q[i] + unit(V(*d)) * ln; L.append((q[i], e, r[i] * .85, r[i] * .7, not fork))
        for f in fork: L.append((e, e + unit(V(*f)) * ln * .6, r[i] * .7, r[i] * .58, True))
    return L
def rigid(b): return lambda p: {b: np.ones(len(p))}

shapes = []
# ================================================================ NIL: only what the Drowned lacks. In his rest pose, hung from his bones by the game
def make_nil():
    head = Shape("NilHead"); g = np.random.default_rng(4); h = Head((0, -.006, 1.792), 1.03, 1.0, 1.06, 2.0, 1.0, slot=0); h.skin(head, None, neck=(50, 56, 1.12), nz=-215); INK, SHEEN = "#262a36", "#56687a"
    # One light for the whole face, as in a drawing: its normals lean to his right, where the lantern always is, so the shadow starts at the far cheek and not at the nose
    P0, N0 = head.P[0], head.N[0]; low = h.world(V(0, 0, -108))[2]; on = (ss(low - .004, low + .010, P0[:, 2]) * ss(.045, -.015, P0[:, 1]))[:, None]; head.N[0] = unit(lerp(N0, unit(N0 * V(.6, 1, .5) + V(-.72, -.15, .10)), on))

    G = np.stack([h.pt(a * D, np.linspace(113.5, np.interp(abs(a), [0, 40, 62, 75, 95, 110, 180], [66, 60, 32, 6, 8, -52, -66]) - (9 if int(round(a / 15)) % 2 else -4) * (abs(a) < 60), 7), 2.2, 0) for a in np.linspace(-180, 180, 25)[:-1]]); m = 7; F = [(i * m + j, ((i + 1) % 24) * m + j, ((i + 1) % 24) * m + j + 1, i * m + j + 1) for i in range(24) for j in range(m - 1)] + [tuple(i * m for i in range(24))]; head.add(h.world(G), F, srgb("#1b1e28"), None, None, None, unit(G.reshape(-1, 3)))
    def L(a0, a1, z1, w, bow=0, out=8., z0=106, top=9., hook=0., n=6, z=None):
        """From the crown over the head and down: bow swings it to a side on the way, top is how high it stands, hook turns its end."""
        zm = lerp(z0, z1, .5) + 12 if z is None else z; lock(head, h, [(a0, z0, 1), (lerp(a0, a1, .3) + bow * .6, lerp(z0, zm, .6), top), (lerp(a0, a1, .65) + bow, zm - 4, top * 1.05), (lerp(a0, a1, .9) + bow * .5, lerp(zm, z1, .62), lerp(top, out, .5)), (a1 + hook, z1, out)], w, INK, None, n - 1, tone=SHEEN if g.random() < .5 else None, twist=g.uniform(-.5, .5), root=.5)
    U = g.uniform; alt = lambda i: 1 if i % 2 else -1
    for i, a in enumerate(np.linspace(106, 254, 9)): L(a + U(-6, 6), a + U(-5, 5), U(-92, -70), U(25, 32), alt(i) * U(5, 11), U(4, 13), 58, 6, alt(i) * U(3, 9))     # nape
    for i, a in enumerate(np.linspace(94, 268, 10)): L(a + U(-14, 14), a + U(-8, 8), U(-48, -22), U(28, 36), alt(i) * U(7, 15), U(10, 21), 96, 11, alt(i) * U(4, 12))
    for i, a in enumerate(np.linspace(78, 282, 11)): L(a + U(-22, 22), a + U(-10, 10), U(2, 32), U(29, 37), alt(i) * U(8, 17), U(15, 26), 109, 14, alt(i) * U(5, 14))
    for a0, a1, z1, w, bow, o, hk in ((-62, -72, -46, 22, -7, 7, 4), (-54, -66, -28, 21, 6, 13, -7), (-72, -82, -20, 23, -9, 17, -8), (56, 66, -14, 19, 7, 7, -5), (62, 74, 10, 22, 9, 16, 8), (76, 86, 22, 24, 8, 20, 9)): L(a0, a1, z1, w, bow, o, 98, 11, hk)      # by the ears; his left ear stays free
    # the fringe: it opens over both eyes; one lock falls between them, the long ones at the temples
    for a0, a1, z1, w, bow, o, hk in ((-54, -69, -14, 21, -6, 13, -6), (-46, -61, 10, 17, -7, 15, -5), (-36, -47, 22, 17, -8, 13, -4), (-28, -36, 31, 17, -9, 17, -6), (-21, -25, 34, 14, -6, 14, -4), (-14, -15, 30, 15, -8, 17, 4), (-5, 4, 17, 12, -4, 14, 3), (-2, 2, 14, 10, -6, 13, 3), (3, 8, 32, 14, -5, 16, -4), (20, 17, 37, 14, 9, 14, 4), (27, 28, 34, 13, 7, 16, 5), (35, 39, 29, 16, 9, 14, 6), (42, 49, 16, 14, 6, 16, 5), (48, 58, 0, 20, 9, 13, 6)): L(a0, a1, z1, w, bow, o, 104, 13, hk)
    for a0, a1, z1, w, bow, o, hk in ((-72, -54, 44, 28, -18, 24, -11), (-24, -38, 47, 25, -14, 23, 9), (36, 20, 50, 22, 15, 22, -9), (66, 60, 40, 28, 14, 24, 11), (6, -11, 52, 21, -13, 21, -9), (90, 84, 36, 28, 12, 27, 11), (-96, -86, 30, 28, -14, 29, -12), (140, 128, 26, 28, 12, 26, 12), (-146, -132, 22, 28, -12, 28, -12), (178, 178, 20, 28, 10, 26, 8)): L(a0, a1, z1, w, bow, o, 112, 18, hk)
    # thin ends that leave the shape: what makes it wet and uncombed
    for a, z, o, up, hk in ((-88, -30, 34, -4, -10), (-80, 4, 38, -2, -9), (-98, 34, 40, 4, -12), (92, 30, 38, 3, 12), (104, -2, 34, -5, 10), (112, -44, 30, -6, 10), (-110, -58, 30, -6, -10), (150, -30, 34, -6, 12), (-150, -34, 34, -6, -12), (-120, 66, 36, 12, -14), (70, 74, 36, 12, 14), (30, 96, 32, 9, 16)): lock(head, h, [(a, z + 34, 11), (a + hk * .2, z + 18, 16), (a + hk * .6, z + 5, 24), (a + hk, z + up, o)], 13, INK, None, 5, twist=.4, root=.8)
    for a in (20, 95, 160, 215, 300): lock(head, h, [(a + 180, 100, 5), (a + 184, 111, 12), (a, 113.8, 15), (a - 6, 104, 15), (a - 14, 84, 13)], 30, INK, None, 7, tone=SHEEN)  # over the crown
    # coral up the left side of the neck to the ear
    S = lambda a, z, o=2.: h.world(h.pt(a * D, z, o, 0) if z > -48 else np.array([math.sin(a * D) * (50 + o), -math.cos(a * D) * (56 + o) + 18, z])); c = [S(62, -150, 5), S(66, -128, 4), S(70, -108, 4), S(72, -88, 5), S(74, -68, 7), S(74, -46, 4), S(72, -28, 5)]
    rods(head, branch(c, .0068, .0046, ((1, (-.5, -.8, .5), .022, ((-.6, -.5, .6),)), (1, (.4, .7, .7), .020, ()), (2, (.2, .9, .6), .022, ((.3, .3, 1),)), (3, (-.5, -.9, .5), .021, ((-.2, -.5, 1), (-.7, -.6, -.1))), (4, (.1, .8, .8), .016, ()), (4, (-.2, -1, .5), .016, ()), (5, (-.1, -.9, .8), .013, ()))), None)
    for t in (.3, 1.2, 2.2, 5.2): rods(head, [(c[0], c[0] + V(math.cos(t) * .012, math.sin(t) * .014, -.014), .006, .0025, False)], None)
    # the sash: twisted cloth round the neck from the right shoulder, a knot at the breast, torn tails
    sash = Shape("NilSash"); RED, DEEP = srgb("#9c2838"), srgb("#5c1626")
    def red(P, seed=0): return lerp(np.tile(RED, (len(P), 1)), DEEP, np.clip(ss(.1, .8, noise(P * V(1, 1, .5), 70, seed)) * .6, 0, 1)[:, None])
    knot = V(.026, -.176, 1.492)
    for k, (pts, r) in enumerate((([(.02, .115, 1.600), (-.075, .085, 1.612), (-.130, .010, 1.600), (-.122, -.088, 1.578), (-.060, -.156, 1.530), (.020, -.176, 1.496)], (.030, .040, .044, .040, .031, .019)), ([(.02, .112, 1.602), (.085, .085, 1.606), (.128, .010, 1.585), (.118, -.092, 1.562), (.080, -.152, 1.522), (.034, -.176, 1.496)], (.030, .034, .034, .029, .023, .017)))):
        q = spline(pts, 11); P, F = tube(q, [(x * .5, x) for x in np.interp(np.linspace(0, 1, 11), np.linspace(0, 1, 6), r)], 10, up=V(0, 0, 1), wob=lambda i, a, k=k: ridge(a * 2.5 + i * .55 + k) * .0055); sash.add(P, F, lambda p, k=k: red(p, k))
    P, F = tube([knot + V(-.012, .004, .030), knot + V(-.010, -.012, .020), knot + V(0, -.020, 0), knot + V(.006, -.014, -.022), knot + V(.004, .002, -.032)], [.018, .029, .033, .028, .016], 10, up=V(1, 0, 0), wob=lambda i, a: ridge(a * 2 + i * .8) * .0045); sash.add(P, F, lambda p: red(p, 5))
    P, F = tube(spline([knot + V(-.034, .006, .010), knot + V(-.018, -.030, .012), knot + V(.016, -.034, -.002), knot + V(.036, .002, -.012)], 7), [(.007, .014)] * 7, 6, up=V(0, 0, 1)); sash.add(P, F, lambda p: red(p, 6))
    for k, (dx, L_, w0, w1, yo) in enumerate(((-.030, .235, .030, .085, -.004), (.034, .300, .028, .092, -.012), (.006, .345, .024, .066, .004))):
        r = np.random.default_rng(20 + k); nu, nv = 7, 8; u = np.linspace(-1, 1, nu); cut = np.where(np.arange(nu) % 2, r.uniform(.0, .1, nu), r.uniform(.14, .42, nu)); G = np.zeros((nu, nv, 3)); ple = np.where(np.arange(nu) % 2, 1, -1) * r.uniform(.5, 1, nu)
        for j in range(nv): v = j / (nv - 1) * (1 - cut); w = lerp(w0, w1, v ** .7) * .5; z = knot[2] - .018 - L_ * v; G[:, j] = np.stack([knot[0] + dx * v ** .8 + u * w + .010 * np.sin(v * 5 + k), knot[1] - .004 + yo - .020 * np.sin(np.minimum(v * 2.2, 1.6)) + ple * .0065 * ss(0, .3, v) + .012 * v - .008 * np.sin(v * 6 + k * 2), z], -1)
        P, F = sheet(G, .004); sash.add(P, F, lambda p, k=k: red(p, 9 + k) * (1 - .25 * ss(.0, .3, knot[2] - p[:, 2]))[:, None])
    return [head, sash]
rigs = {}; shapes += make_nil()
# ================================================================ THE OTHERS. One small skeleton each, every bone upright at rest, so people.js can hold them in poses with plain angles
class Rig:
    def __init__(r, kind, H, k, sw=.185, stoop=0.):
        r.kind, r.H, r.k, r.sw = kind, H, k, sw; r.eye = V(0, -.012 - stoop, H - .128 * k); r.sz = r.eye[2] - .112 * k - .070; r.hip, r.knee = .50 * H, .27 * H; up, fo = .165 * H, .150 * H
        r.J = {"Hips": (None, (0, 0, r.hip)), "Chest": ("Hips", (0, .005, r.hip + .16 * H)), "Head": ("Chest", (0, .010 - stoop * .7, r.sz + .045))}
        for n, s in (("L", 1), ("R", -1)):
            a = V(s * sw, .005, r.sz - .035); e = a + V(s * .045, .012, -up); w = e + V(s * .010, -.030, -fo); r.J.update({"Arm" + n: ("Chest", a), "Fore" + n: ("Arm" + n, e), "Thigh" + n: ("Hips", (s * .048 * H, 0, r.hip - .02)), "Shin" + n: ("Thigh" + n, (s * .050 * H, -.005, r.knee))}); setattr(r, "w" + n, w)
    def at(r, b): return np.asarray(r.J[b][1], float)
    def body(r, legs=.55):
        """Clothes: chest above the waist, hips below, and the skirts follow the thighs."""
        def f(p): z = p[:, 2]; a = ss(r.hip + .02, r.hip + .17 * r.H, z); t = ss(r.hip - .02, r.knee, z) * legs * (1 - a); s = ss(-.07, .07, p[:, 0]); return {"Chest": a, "Hips": (1 - a) * (1 - t), "ThighL": (1 - a) * t * s, "ThighR": (1 - a) * t * (1 - s)}
        return f
    def arm(r, n): z0 = r.at("Fore" + n)[2]; s = 1 if n == "L" else -1; return lambda p: (lambda c, b: {"Chest": c, "Arm" + n: (1 - c) * (1 - b), "Fore" + n: (1 - c) * b})(ss(r.sw - .02, r.sw - .07, p[:, 0] * s) * ss(r.sz - .16, r.sz - .04, p[:, 2]), ss(z0 + .035, z0 - .035, p[:, 2]))
    def leg(r, n): return lambda p: (lambda a, b: {"Hips": 1 - a, "Thigh" + n: a * (1 - b), "Shin" + n: a * b})(ss(r.hip + .02, r.hip - .10, p[:, 2]), ss(r.knee + .04, r.knee - .04, p[:, 2]))
def dye(color, seed=0, low=.0, k=.10, f=14):  # flat colour, a few stains, the hem darker
    c = srgb(color); return lambda P: c * ((1 + k * noise(P * V(1, 1, .4), f, seed)) * lerp(1 - low, 1, ss(.0, .5, P[:, 2])))[:, None]
def gown(shape, rows, n, folds, amp, color, weight, seed=0, cap=False, dark=.30, phase=1.2, close=True):
    """Clothes round a body: rows of (z, half width, half depth, centre y). Folds open towards the hem, and their valleys are painted darker."""
    rows = np.array(rows, float); a = np.arange(n) * 2 * math.pi / n; g = np.random.default_rng(seed); w = g.uniform(.25, 1.35, n) ** 1.3; R, K = [], []; top, bot = rows[0, 0], rows[-1, 0]
    for z, rx, ry, cy in rows: v = (top - z) / (top - bot + 1e-9); f = np.where(np.arange(n) % 2, 1, -1) * w if folds is None else ridge(a * folds / 2 + phase * v + .5 * np.sin(a * 2 + seed)); k = amp * lerp(.15, 1, v ** .8) * f; R.append(np.stack([(rx + k) * np.sin(a), cy - (ry + k) * np.cos(a), np.full(n, z)], -1)); K.append(1 - dark * ss(.1, -.9, f) * lerp(.4, 1, v))
    P, F = loft(R, cap); K = np.concatenate(K); K = np.append(K, [.6, .6]) if cap else K; col = color if callable(color) else dye(color, seed, .25); shape.add(P, F, lambda p: col(p) * K[:, None], weight, out=np.where(np.arange(len(P))[:, None] < len(R) * n, P - np.stack([0 * P[:, 0], 0 * P[:, 0] + rows[0, 3], P[:, 2]], -1), 0))
def hand(shape, r, wrist, along, palm, side, skinuv, weight, k=1., curl=.6, fingers=True, tint=1.):
    """along: to the fingers; palm: out of the palm; side: towards the thumb."""
    A, P_, T = unit(along), unit(palm), unit(side); at = lambda a, p, t: wrist + (A * a + P_ * p + T * t) * k / 1000; q = np.arange(6) * math.pi / 3 + .5; put = lambda Q: shape.add(Q[0], Q[1], np.full(3, tint), weight, None, np.tile(skinuv, (len(Q[0]), 1)))
    put(loft([np.stack([at(a, d * math.sin(x), w * math.cos(x)) for x in q]) for a, w, d in ((-14, 21, 16), (12, 24, 14), (48, 38, 13), (80, 38, 11))]))
    if fingers:
        for i, t in enumerate((27, 9, -9, -26)): L = (.94, 1.03, .97, .78)[i]; put(tube([at(74, 0, t), at(74 + 34 * L * math.cos(curl * .5), 34 * L * math.sin(curl * .5), t * .95), at(74 + 34 * L * math.cos(curl * .5) + 34 * L * math.cos(curl * 1.6), 34 * L * math.sin(curl * .5) + 34 * L * math.sin(curl * 1.6), t * .86)], np.array([10.5, 9.5, 6.5]) * k / 1000, 4, up=T))
    else: put(loft([np.stack([at(a, d * math.sin(x) + c, w * math.cos(x)) for x in q]) for a, w, d, c in ((74, 37, 11, 0), (110, 34, 11, 12 * curl), (142, 22, 8, 40 * curl))]))
    put(tube([at(16, 4, 24), at(46, 12, 46), at(76, 18, 44)], np.array([13, 11, 7]) * k / 1000, 4, up=A))
def sleeve(shape, pts, radii, n, color, weight, seed=0, m=9, amp=.011, dark=.42):
    q = spline(pts, m); r = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(radii)), radii); f = lambda i, a: ridge(a * 1.5 + i * 1.25 + np.sin(a + i * .5 + seed)) * amp * (.35 + abs(math.sin(i * 1.1)))
    P, F = tube(q, r, n, up=V(0, 1, 0), wob=f); K = np.concatenate([1 - dark * ss(.0, -.8, f(i, np.arange(n) * 2 * math.pi / n) / amp) for i in range(m)] + [[.55, .55]]); col = color if callable(color) else dye(color, seed); shape.add(P, F, lambda p: col(p) * K[:, None], weight, out=np.vstack([P[:-2] - np.repeat(q, n, 0), [q[0] - q[1], q[-1] - q[-2]]]))
def boots(shape, r, color, trousers, wide=1.0, n=7):
    for s, b in ((1, "L"), (-1, "R")):
        h, kn = r.at("Thigh" + b), r.at("Shin" + b); an = V(kn[0] * 1.03, .02, .075)
        sleeve(shape, [h + V(0, 0, .03), lerp(h, kn, .5), kn, lerp(kn, an, .55), an + V(0, 0, .03)], np.array([.088, .078, .062, .058, .055]) * wide, n, trousers, r.leg(b), 3 + s, 7, .009); q = np.arange(8) * math.pi / 4
        P, F = loft([np.stack([an[0] + s * x + w * np.cos(q), np.full(8, y) , np.where(np.sin(q) > 0, .022 + (t - .022) * np.sin(q), .022 + .022 * np.sin(q))], -1) for y, w, t, x in ((.075, .028, .10, 0), (.045, .044, .16, 0), (-.02, .045, .13, 0), (-.09, .050, .075, .003), (-.15, .040, .055, .004), (-.175, .018, .036, .003))]); shape.add(P, F, dye(color, 5), {"Shin" + b: 1.}, out=P - V(an[0], -.05, .05))
def cap(shape, h, low, color, out=3., n=18, m=6, weight=None):
    """The hair next to the skin: low gives how far down it comes at each angle (degrees)."""
    G = np.stack([h.pt(a * D, np.linspace(113, low(abs(a), a), m), out, 0) for a in np.linspace(-180, 180, n + 1)[:-1]]); F = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)] + [tuple(i * m for i in range(n))]; shape.add(h.world(G), F, srgb(color), weight or {"Head": 1.}, None, None, unit(G.reshape(-1, 3)))
def blob(c, r, n=6, m=4, turn=None): a = np.arange(n) * 2 * math.pi / n; R = np.stack([np.stack([r[0] * math.sin(t) * np.cos(a), r[1] * math.sin(t) * np.sin(a), np.full(n, -r[2] * math.cos(t))], -1) for t in np.linspace(.35, math.pi - .35, m)]); R = R if turn is None else R @ np.asarray(turn).T; return loft(R + np.asarray(c))
def rot(ax, t): x, y, z = unit(ax); c, s = math.cos(t), math.sin(t); return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])
COLS, ROWS = (0, 5.5, 12, 20, 30, 42, 58, 78, 105, 140), (1, .93, .86, .79, .745, .70, .655, .59, .50, .42, .33, .18, 0)
COLS2, ROWS2 = (0, 8, 18, 31, 50, 78, 120), (1, .90, .79, .74, .68, .60, .50, .38, .2, 0)
HEAD = {"Head": 1.}
def hair(h, shape, ink_, sheen, g, chance=.4): return lambda pts, w, n=6, **k: lock(shape, h, pts, w, ink_, HEAD, n, tone=sheen if g.random() < chance else None, twist=g.uniform(-.4, .4), **k)

def oda():
    r = Rig("oda", 1.68, 1.07, stoop=.012); s = Shape("oda"); g = np.random.default_rng(8); h = Head(r.eye, 1.07, .97, 1.02, 3., 1.12, 1.2, 1.5, slot=1); h.skin(s, HEAD, COLS, ROWS, (43, 48, 1.1), nz=-215); W = r.body(.3); sz = r.sz; CLOTH, WHITE_ = "#c9bea8", "#d9d7d0"
    M = [(sz + .035, .092, .088, .012), (sz + .005, .165, .125, .010), (sz - .045, .228, .155, .006), (sz - .15, .268, .188, .0), (sz - .34, .305, .222, .0), (sz - .62, .345, .262, .004), (sz - .95, .385, .300, .008), (.10, .42, .335, .012), (.012, .432, .345, .012)]; gown(s, M, 38, None, .030, dye(CLOTH, 2, .30, .06), W, 3, dark=.40)
    front = lambda x, z: np.interp(z, [m[0] for m in M[::-1]], [m[3] for m in M[::-1]]) - np.interp(z, [m[0] for m in M[::-1]], [m[2] for m in M[::-1]]) * math.sqrt(max(0, 1 - (x / np.interp(z, [m[0] for m in M[::-1]], [m[1] for m in M[::-1]])) ** 2)) - .024
    # the hood lies back: a thick roll round the neck, open in front, and its bag down the back
    a = np.linspace(-168, 168, 15) * D; k = np.abs(a) / math.pi; path_ = np.stack([-np.sin(a) * lerp(.158, .125, k), .02 + np.cos(a) * lerp(.128, .118, k), sz + .036 - .070 * k ** 2 + .008 * np.sin(a * 5)], -1); P, F = tube(path_, [(lerp(.054, .030, x ** 1.5), lerp(.066, .044, x)) for x in k], 8, up=V(0, 0, 1), wob=lambda i, q: ridge(q * 1.5 + i * .9) * .013); s.add(P, F, dye(CLOTH, 5, 0, .06), {"Chest": 1.})
    u = np.linspace(-1, 1, 9); G = np.stack([np.stack([u * lerp(.165, .030, v ** 1.7), np.interp(v, [0, .2, .5, .8, 1], [.130, .205, .245, .240, .222]) - .075 * u ** 2 * (1 - .5 * v) + np.where(np.arange(9) % 2, .010, -.010) * (.3 + v), sz + .062 - .36 * v * (1 - .10 * u ** 2)], -1) for v in np.linspace(0, 1, 6)], 1); P, F = sheet(G, .008, out=lambda q: V(0, 1, 0) + 0 * q); s.add(P, F, dye(CLOTH, 6, 0, .06), {"Chest": 1.})
    gown(s, [(sz + .062, .056, .055, .012), (sz + .045, .066, .066, .010), (sz - .01, .10, .10, .008)], 12, None, .003, "#2c5058", {"Chest": 1.}, 4)
    # hair: swept back from the forehead, loose at the temples, one thick braid over her left shoulder
    cap(s, h, lambda b, a: np.interp(b, [0, 40, 62, 80, 100, 120, 180], [68, 60, 36, 10, -20, -66, -92]), "#a19c97", 5); L = hair(h, s, WHITE_, "#f4f2ea", g, .5)
    U = g.uniform
    for a in (-60, -49, -38, -27, -16, -5):  # to her right and back
        z0 = np.interp(-a, [0, 40, 60], [68, 60, 38]); L([(a, z0, 1), (a - 10, z0 + 18, 15 + U(-3, 4)), (lerp(a, -100, .55), 82 + (a + 60) * .30, 15 + U(-3, 3)), (-128 + a * .1, 54 + (a + 60) * .5, 17), (-160, -4 + (a + 60) * .3, 15), (-184, -86, 9)], 31, 7, root=.4)
    for a in (4, 14, 24, 34, 45, 56):
        z0 = np.interp(a, [0, 40, 60], [68, 60, 38]); L([(a, z0, 1), (a + 10, z0 + 18, 15 + U(-3, 4)), (lerp(a, 100, .55), 82 - (a - 60) * .30, 15 + U(-3, 3)), (128 + a * .1, 54 - (a - 60) * .5, 17), (158, -4 - (a - 60) * .3, 15), (164, -90, 10)], 31, 7, root=.4)
    for a, e in ((-9, 196), (2, 180), (10, 168)): L([(a, 70, 2), (a, 92, 17), (a, 113, 19), (e, 100, 20), (e, 40, 18), (lerp(e, 172, .6), -84, 11)], 46, 7, root=.4)
    for sg in (1, -1):
        for z0, z1, w in ((26, 14, 28), (6, -16, 26)): L([(sg * 68, z0, 2), (sg * 88, z0 + 10, 15), (sg * 122, z1 + 6, 16), (sg * 148, z1 - 26, 13), (sg * 172, z1 - 70, 9)], w, 6, root=.4)
    for sg, a, z, e, o in ((-1, 56, 44, -58, 26), (-1, 64, 28, -92, 17), (-1, 46, 62, 0, 30), (1, 60, 38, -36, 18), (1, 72, 22, -70, 22), (-1, 96, 60, 26, 42), (-1, 108, 20, -30, 36), (1, 98, 74, 48, 42), (1, 112, 30, -14, 36)): L([(sg * a, z, 4), (sg * (a + 8), z - 6, o), (sg * (a + 2), lerp(z, e, .55), o * .8), (sg * (a + 9), e, o + 8)], 9, 7, root=.7)
    b = spline([(.028, .100, sz + .105), (.080, .078, sz + .078), (.128, -.010, sz + .066), (.128, -.130, sz + .012), (.118, front(.118, sz - .09) - .016, sz - .09), (.110, front(.110, sz - .23) - .014, sz - .23), (.102, front(.102, sz - .38) - .014, sz - .38)], 21); t = unit(np.gradient(b, axis=0))
    for i, (p, d) in enumerate(zip(b, t)): sd = 1 if i % 2 else -1; o = unit((p - V(0, .01, p[2])) * V(1, 1.6, 1)); x = unit(np.cross(d, o)); f = lerp(1.12, .84, i / 20); T = np.stack([x, o, d], 1) @ rot((0, 1, 0), sd * .62); P, F = blob(p + x * sd * .0165 * f, (.0255 * f, .024 * f, .043 * f), 5, 4, T); s.add(P, F, srgb(WHITE_) * (1. if i % 2 else .92), {"Chest": 1.}, out=P - p)
    e = b[-1]; P, F = tube([e + V(0, 0, .012), e - V(0, 0, .010), e - V(0, 0, .034)], [.020, .023, .019], 8, up=V(0, 1, 0)); s.add(P, F, "#33606b", {"Chest": 1.})
    for dx, ln, c in ((.012, .14, "#33606b"), (-.010, .10, "#2a525d"), (.0, .085, WHITE_)): q = np.stack([[e + V(dx * (1 + 4 * v) + u * .013 * (1 + v), -.012 - .004 * u * u, -.026 - ln * v * (1 - .2 * abs(u)))] for u in (-1, 0, 1) for v in np.linspace(0, 1, 4)]).reshape(3, 4, 3); P, F = sheet(q, .005); s.add(P, F, c, {"Chest": 1.})
    # the lantern that does not burn
    lz = sz - .235; y = front(0, lz) - .034; IRON, RUST = "#4b413b", "#6b4d3c"; c = V(0, y, lz)
    for sg in (1, -1): P, F = tube([V(sg * .070, -.040, sz + .062)] + [V(sg * lerp(.066, .002, v), front(sg * lerp(.066, .002, v), z) + .012 - .010 * v, z) for v, z in zip(np.linspace(0, 1, 7), np.linspace(sz + .026, lz + .076, 7))], [.0044] * 8, 4); s.add(P, F, "#4a3028", {"Chest": 1.})
    q = np.arange(9) * 2 * math.pi / 8; P, F = tube([c + V(math.sin(x) * .013, 0, .066 + math.cos(x) * .013) for x in q], [.0032] * 9, 4, cap=False); s.add(P, F, IRON, {"Chest": 1.}); ring = lambda z, r_, n=8: c + np.stack([np.cos(np.arange(n) * 2 * math.pi / n) * r_, np.sin(np.arange(n) * 2 * math.pi / n) * r_, np.full(n, z)], -1)
    for rs, col in ((((.056, .008), (.050, .020), (.036, .036), (.034, .037)), IRON), (((.036, .037), (.027, .037)), RUST), (((.027, .028), (-.036, .028)), "#25363d"), (((-.036, .037), (-.048, .037)), RUST)): P, F = loft([ring(z, r_) for z, r_ in rs]); s.add(P, F, col, {"Chest": 1.}, out=P - c)
    for i in range(4): x = i * math.pi / 2 + .5; o = V(math.cos(x) * .032, math.sin(x) * .032, 0); P, F = tube([c + o + V(0, 0, .030), c + o - V(0, 0, .040)], [.0042] * 2, 4, up=V(1, 0, 0), cap=False); s.add(P, F, RUST, {"Chest": 1.})
    return s, r

def bandage(s, h, g):
    for i, (zf, zs_, zb, w, sk, o) in enumerate(((57, 26, 18, 24, 5, 6), (43, 4, 4, 27, -7, 8), (50, -13, -6, 28, 6, 10))):
        a = np.linspace(-180, 180, 21)[:-1]; zc = np.interp(np.abs(a), [0, 40, 90, 140, 180], [zf, lerp(zf, zs_, .35), zs_, lerp(zs_, zb, .7), zb]) + sk * np.sin(a * D); G = np.stack([h.pt(a * D, zc + k * w, o + q, 0) for k, q in ((.55, -3), (.5, 1), (0, 1.8), (-.5, 1), (-.55, -3))], 1); n, m = 20, 5; F = [(p * m + j, ((p + 1) % n) * m + j, ((p + 1) % n) * m + j + 1, p * m + j + 1) for p in range(n) for j in range(m - 1)]
        c = np.tile(V(.55, .86, 1., .84, .5), n)[:, None] * srgb("#a5a097") * (1 + .10 * noise(h.world(G).reshape(-1, 3), 60, i))[:, None]; s.add(h.world(G), F, c, HEAD, None, None, unit(G.reshape(-1, 3) * V(1, 1, .1)))
    k = h.pt(112 * D, 6., 16, 0); P, F = blob(h.world(k), (.016, .014, .019), 7, 5); s.add(P, F, "#98938a", HEAD)
    for dx, L, sw in ((6, 95, 8), (-9, 70, -10)): q = np.stack([[k + V(8 + dx * v + u * lerp(7, 15, v), 6 + sw * math.sin(v * 3), -8 - L * v * (1 - .22 * (u > 0))) for v in np.linspace(0, 1, 5)] for u in (-1, 0, 1)]); P, F = sheet(h.world(q), .003); s.add(P, F, "#a5a097", HEAD)

def corb():
    r = Rig("corb", 1.64, 1.06, .175); s = Shape("corb"); g = np.random.default_rng(5); h = Head(r.eye, 1.06, .98, .98, 0, .92, .9, slot=2); h.skin(s, HEAD, COLS, ROWS, (43, 48, 1.1), nz=-215); W = r.body(.35); sz = r.sz; COAT, IN = "#33505a", "#1f323a"
    gown(s, [(sz + .028, .080, .078, .012), (sz - .005, .150, .108, .010), (sz - .05, .200, .125, .006), (sz - .16, .198, .142, .002), (sz - .32, .190, .142, .0), (sz - .46, .215, .162, .0), (sz - .62, .245, .185, .004), (.52, .270, .206, .006)], 26, None, .020, dye(COAT, 3, .1, .14), W, 5, dark=.42)
    a = np.linspace(-158, 158, 17) * D; ro = lambda k, z, o: np.stack([-np.sin(a) * (o + .012 * np.cos(a * 3)), .014 + np.cos(a) * o * .92, z + .012 * np.cos(a) - .030 * ss(110, 158, np.abs(a) / D) * k + .006 * np.sin(a * 6)], -1); G = np.stack([ro(0, sz + .008, .088), ro(.3, sz + .050, .112), ro(.8, sz + .092, .150), ro(1.3, sz + .062, .182), ro(1.6, sz + .030, .190)], 1); P, F = sheet(G, .009, out=lambda q: V(0, 0, 1) + 0 * q); s.add(P, F, dye(COAT, 9, 0, .14), {"Chest": 1.})
    boots(s, r, "#33302f", "#3a3a3e")
    P, F = tube(spline([(.055, .02, sz + .055), (.050, -.060, sz + .035), (.004, -.098, sz + .012), (-.050, -.060, sz + .035), (-.055, .02, sz + .055)], 9), [(.014, .024)] * 9, 6, up=V(0, 0, 1), wob=lambda i, q: ridge(q + i) * .003); s.add(P, F, "#2f6572", {"Chest": 1.}); P, F = blob((.002, -.112, sz + .004), (.020, .016, .019), 7, 5); s.add(P, F, "#38707d", {"Chest": 1.})
    for dx, L in ((.030, .10), (-.022, .085)): q = np.stack([[V(.002 + dx * v + u * lerp(.007, .022, v), -.118 - .030 * v + .005 * u, sz - .006 - L * v * (1 - .2 * abs(u))) for v in np.linspace(0, 1, 4)] for u in (-1, 0, 1)]); P, F = sheet(q, .004); s.add(P, F, "#2f6572", {"Chest": 1.})
    # his right arm hangs; the left one holds the board against his side
    ua, el, w = r.at("ArmR"), r.at("ForeR"), r.wR; sleeve(s, [ua + V(.05, 0, .03), ua + V(-.005, 0, -.02), lerp(ua, el, .5) + V(-.012, 0, 0), el, lerp(el, w, .6), w + V(0, 0, .01)], [.050, .068, .064, .058, .054, .060], 8, dye(COAT, 7, 0, .14), r.arm("R"), 1, 9, .013); hand(s, r, w, (0, -.12, -1), (1, 0, 0), (0, -1, 0), h.uv(V(-85, 0, -112)), {"ForeR": 1.}, .92, .6)
    ua = r.at("ArmL"); el = ua + V(.115, .055, -.225); w = V(.245, -.150, sz - .400); sleeve(s, [ua + V(-.05, 0, .03), ua + V(.010, 0, -.02), lerp(ua, el, .5) + V(.02, 0, 0), el, lerp(el, w, .55), w + (el - w) * .05], [.050, .068, .064, .060, .054, .060], 8, dye(COAT, 8, 0, .14), {"Chest": 1.}, 2, 9, .013)
    B = V(.232, -.045, sz - .330); ex, ez, en = unit(V(-.10, -1, -.16)), unit(V(-.10, -.16, 1)), None; en = unit(np.cross(ez, ex)); c = [(x * .235 + (-.02 if x > 0 else .02) * i, z * .165 + (-.02 if z > 0 else .02) * j) for x, z, i, j in ((-1, -1, 1, 0), (1, -1, 1, 0), (1, -1, 0, 1), (1, 1, 0, 1), (1, 1, 1, 0), (-1, 1, 1, 0), (-1, 1, 0, 1), (-1, -1, 0, 1))]
    P, F = loft([np.stack([B + ex * x * k + ez * z * k + en * d for x, z in c]) for d, k in ((-.009, .985), (-.006, 1), (.006, 1), (.009, .985))]); s.add(P, F, lambda p: srgb("#80603f") * (1 + .16 * noise((p - B) @ np.stack([ex * .2, ez * 2, en], 1), 45, 3))[:, None], {"Chest": 1.}, out=P - B)
    for x, z in ((-.205, -.135), (.205, -.135), (.205, .135), (-.205, .135)):
        for d in (-1, 1): P, F = loft([B + ex * (x + 0) + ez * z + en * d * o + np.outer(np.cos(np.arange(5) * 1.2566), ex) * q + np.outer(np.sin(np.arange(5) * 1.2566), ez) * q for o, q in ((.008, .008), (.0125, .006))]); s.add(P, F, "#3d3733", {"Chest": 1.}, out=P - B)
    hand(s, r, w, (-.10, -.35, -1), (-1, 0, -.1), (0, -1, .3), h.uv(V(-85, 0, -112)), {"Chest": 1.}, .92, 1.0)
    for (x, z, wx, hz, t, c) in ((-.095, sz - .125, .085, .075, .25, "#5b4b3f"), (.075, sz - .52, .10, .085, -.2, "#5a5148")):  # patches, sewn on
        f = lambda x, z: V(x, -np.interp(z, [sz - .62, sz - .46, sz - .32, sz - .16, sz - .05], [.181, .162, .142, .140, .119]) * math.sqrt(max(0, 1 - (x / .235) ** 2)) - .019, z); G = np.array([[f(x + (u * math.cos(t) - v * math.sin(t)) * wx / 2, z + (u * math.sin(t) + v * math.cos(t)) * hz / 2) for v in (-1, 0, 1)] for u in (-1, 0, 1)]); P, F = sheet(G, .004, out=lambda q: V(0, -1, 0) + 0 * q); s.add(P, F, c, W)
        for u, v, du, dv in [(q, e, 0, .16) for q in (-.6, 0, .6) for e in (-1, 1)] + [(e, q, .16, 0) for q in (-.5, .3) for e in (-1, 1)]: p0, p1 = [f(x + ((u + k * du) * math.cos(t) - (v + k * dv) * math.sin(t)) * wx / 2, z + ((u + k * du) * math.sin(t) + (v + k * dv) * math.cos(t)) * hz / 2) - V(0, .004, 0) for k in (-1, 1)]; P, F = tube([p0, p1], [.0018] * 2, 3, up=V(0, 1, 0), cap=False); s.add(P, F, "#a08a68", W)
    q = [V(.012 + .006 * math.sin(z * 9), -np.interp(z, [.50, sz - .46, sz - .32, sz - .16, sz - .05, sz - .01], [.200, .162, .142, .142, .119, .100]) - .013, z) for z in np.linspace(sz - .02, .53, 9)]; P, F = tube(q, [(.004, .016)] * 9, 4, up=V(1, 0, 0)); s.add(P, F, "#1f343c", W)  # where the coat closes
    bandage(s, h, g); L = hair(h, s, "#4a352b", "#7a5c48", g, .45); U = g.uniform
    cap(s, h, lambda b, a: np.interp(b, [0, 60, 90, 120, 180], [62, 50, 40, 10, -56]), "#34261f", 3.)
    for i, a in enumerate(np.linspace(118, 242, 7)): L([(a, -4, 8), (a + U(-6, 6), -36, 9), (a + U(-8, 8), U(-86, -66), U(6, 18))], U(22, 28), 5)
    for i, a in enumerate(np.linspace(-172, 170, 17)): e = np.interp(abs(a), [0, 50, 100, 180], [32, 30, 20, 12]) + U(-10, 14); L([(a + U(-30, 30), 109, 7), (a + U(-16, 16), 94, 26), (a + U(-10, 10), 64, U(20, 30)), (a + U(-18, 18), e + U(-6, 10), U(10, 36))], U(29, 36), 5)
    for a, e, b, w in ((-44, 0, -52, 17), (-28, 10, -20, 15), (-14, 2, -22, 15), (2, 17, 10, 13), (16, 8, 8, 14), (31, 15, 40, 15), (47, -4, 52, 17)): L([(a * .7, 104, 6), (a, 84, 24), (a, 52, 22), (b, e, 13)], w, 7)
    for a, z, k in ((-86, 30, -1), (-70, 70, -1), (80, 64, 1), (100, 30, 1), (30, 104, 1), (-150, 50, -1), (150, 46, 1)): L([(a, z + 28, 14), (a + k * 5, z + 12, 24), (a + k * 14, z + U(2, 14), 38)], 12, 5, root=.8)
    return s, r

def elna():
    r = Rig("elna", 1.66, 1.04, .172); s = Shape("elna"); g = np.random.default_rng(12); h = Head(r.eye, 1.04, .95, .93, -1, .92, .9, slot=3); h.skin(s, HEAD, COLS, ROWS, (39, 44, 1.12), nz=-215); W = r.body(.45); sz = r.sz; NAVY, LINEN = "#333d55", "#bfae92"; skinuv = h.uv(V(-85, 0, -112))
    T = [(sz + .040, .066, .066, .010), (sz + .012, .112, .086, .010), (sz - .045, .180, .108, .008), (sz - .16, .172, .140, -.006), (sz - .28, .142, .112, .004), (sz - .34, .138, .108, .004)]; gown(s, T, 24, None, .011, dye(NAVY, 3, 0, .14), W, 5, dark=.40)
    K = [(sz - .325, .140, .110, .004), (sz - .42, .186, .150, .006), (sz - .62, .222, .182, .008), (.45, .262, .216, .010), (.06, .300, .250, .012)]; gown(s, K, 28, None, .026, "#3b3943", W, 6, dark=.36); boots(s, r, "#2f2b2a", "#2c2b30", .7, 5)
    P, F = tube(spline([(.055, .055, sz + .055), (.070, -.010, sz + .045), (.034, -.078, sz + .008), (.012, -.105, sz - .040)], 7), [(.006, .017)] * 7, 5, up=V(0, 0, 1)); s.add(P, F, NAVY, {"Chest": 1.}); s.add(P * V(-1, 1, 1), F, NAVY, {"Chest": 1.})
    surf = lambda x, z, R, o: V(x, np.interp(z, [q[0] for q in R[::-1]], [q[3] for q in R[::-1]]) - (np.interp(z, [q[0] for q in R[::-1]], [q[2] for q in R[::-1]]) + o) * math.sqrt(max(0, 1 - (x / (np.interp(z, [q[0] for q in R[::-1]], [q[1] for q in R[::-1]]) + o)) ** 2)), z)
    G = np.array([[surf(u * lerp(.098, .118, v), sz - .115 - .22 * v, T, .024 + .004 * (i % 2)) for v in np.linspace(0, 1, 4)] for i, u in enumerate(np.linspace(-1, 1, 9))]); P, F = sheet(G, .005, out=lambda q: V(0, -1, 0) + 0 * q); s.add(P, F, dye(LINEN, 4, 0, .08), W)
    G = np.array([[surf(math.sin(u * lerp(1.2, .95, v)) * (np.interp(sz - .325 - (sz - .50) * v, [q[0] for q in K[::-1]], [q[1] for q in K[::-1]]) + .02), sz - .325 - (sz - .50) * v, K, .026 + .010 * v * (1 if i % 2 else -1)) for v in np.linspace(0, 1, 6)] for i, u in enumerate(np.linspace(-1, 1, 13))]); P, F = sheet(G, .005, out=lambda q: V(0, -1, 0) + 0 * q); q_ = np.tile(np.repeat(np.where(np.arange(13) % 2, 1., .80), 6), 2); s.add(P, F, lambda p: dye(LINEN, 6, .2, .08)(p) * q_[:, None], W)
    gown(s, [(sz - .300, .156, .126, .004), (sz - .318, .164, .134, .004), (sz - .340, .160, .130, .004)], 18, None, .002, "#a89879", W, 7)
    for sg in (1, -1): P, F = tube(spline([surf(sg * .088, sz - .118, T, .025), V(sg * .098, -.106, sz - .045), V(sg * .100, .012, sz + .020), V(sg * .078, .118, sz - .050), V(sg * .020, .160, sz - .17), V(-sg * .05, .136, sz - .32)], 9), [(.004, .019)] * 9, 5, up=V(sg, 0, .3)); s.add(P, F, LINEN, {"Chest": 1.})
    for sg in (1, -1): P, F = tube(spline([V(0, .135, sz - .325), V(sg * .045, .155, sz - .300), V(sg * .055, .160, sz - .335), V(0, .140, sz - .330)], 7), [(.005, .014)] * 7, 4); s.add(P, F, LINEN, {"Chest": 1.}); q = np.stack([[V(sg * (.012 + .05 * v + u * .018), .142 + .035 * v, sz - .33 - .24 * v * (1 - .1 * u)) for v in np.linspace(0, 1, 4)] for u in (-1, 0, 1)]); P, F = sheet(q, .004); s.add(P, F, LINEN, W)  # the bow behind
    # her right hand holds the napkin at her breast, the left one lies on the apron
    for sg, b, el, w, al, pa, th, curl in ((-1, "R", V(-.262, -.045, sz - .285), V(-.085, -.205, sz - .150), (.72, -.10, .62), (.25, 1, .1), (.35, -.15, 1), 1.25), (1, "L", V(.268, .010, sz - .290), V(.120, -.196, sz - .372), (-1, -.12, -.25), (0, 1, -.15), (0, -.1, 1), .55)):
        ua = r.at("Arm" + b); m = lerp(el, w, .20); sleeve(s, [ua + V(-sg * .05, 0, .035), ua + V(sg * .004, 0, -.015), lerp(ua, el, .55) + V(sg * .012, 0, 0), el + V(sg * .004, .008, .004), m], [.046, .060, .055, .052, .050], 9, dye(NAVY, 7, 0, .14), {"Chest": 1.}, 3, 9, .013)
        d = unit(w - el); P, F = tube([m - d * .022, m - d * .008, m + d * .012, m + d * .026], [.050, .061, .060, .044], 9, up=V(0, 0, 1), wob=lambda i, q: ridge(q * 1.5 + i) * .005); s.add(P, F, dye(NAVY, 9, 0, .1), {"Chest": 1.}, out=P - np.repeat([m - d * .022, m - d * .008, m + d * .012, m + d * .026, m, m], [9, 9, 9, 9, 1, 1], 0)[:len(P)])
        P, F = tube([m, lerp(m, w, .4), lerp(m, w, .8), w + d * .012], [.043, .040, .031, .026], 8, up=V(0, 0, 1)); s.add(P, F, "#ffffff", {"Chest": 1.}, None, np.tile(skinuv, (len(P), 1))); hand(s, r, w, al, pa, th, skinuv, {"Chest": 1.}, .88, curl)
        if sg < 0:
            c = w + unit(V(*al)) * .070 + V(.004, .014, .006); P, F = tube(spline([c + V(-.022, .004, -.006), c + V(-.006, -.006, .040), c + V(.016, -.004, .046), c + V(.030, .004, .010)], 6), [.010, .017, .019, .017, .014, .010], 6, up=V(0, 1, 0)); s.add(P, F, "#cfc4ae", {"Chest": 1.})
            for i, (dx, L_, ph) in enumerate(((-.030, .175, 0), (.022, .215, 1.5))): u = np.linspace(-1, 1, 6); G = np.stack([np.stack([c[0] + dx * v ** .6 + u * lerp(.014, .052, v ** .7), c[1] - .030 + np.where(np.arange(6) % 2, 1, -1) * .010 * v - .010 * v, c[2] - .020 - L_ * v * (1 - .20 * np.abs(u + .3 * (i * 2 - 1)))], -1) for v in np.linspace(0, 1, 5)], 1); P, F = sheet(G, .003); s.add(P, F, lambda p: srgb("#cfc4ae") * np.tile(np.repeat(np.where(np.arange(6) % 2, 1., .82), 5), 2)[:, None], {"Chest": 1.})
    # dark hair with grey in it, gathered in a loose bun, curls that got away
    cap(s, h, lambda b, a: np.interp(b, [0, 40, 62, 80, 100, 180], [66, 58, 32, 8, -26, -56]), "#23222a", 3.5); L = hair(h, s, "#34323b", "#9a99a0", g, .6); U = g.uniform
    for a in (-60, -48, -36, -24, -13, -3): z0 = np.interp(-a, [0, 40, 60], [71, 61, 38]); L([(a, z0, 1), (a - 11, z0 + 16, 14 + U(-3, 4)), (lerp(a, -104, .5), 82 + (a + 60) * .30, 15 + U(-3, 3)), (-136, 60 + (a + 60) * .4, 17), (-176, 26 + (a + 60) * .3, 17)], 31, 6, root=.4)  # parted in the middle, drawn back
    for a in (4, 14, 25, 36, 48, 60): z0 = np.interp(a, [0, 40, 60], [71, 61, 38]); L([(a, z0, 1), (a + 11, z0 + 16, 14 + U(-3, 4)), (lerp(a, 104, .5), 82 - (a - 60) * .30, 15 + U(-3, 3)), (136, 60 - (a - 60) * .4, 17), (176, 26 - (a - 60) * .3, 17)], 31, 6, root=.4)
    for a, e in ((-6, 190), (6, 172)): L([(a, 74, 3), (a, 94, 14), (a, 113, 17), (e, 98, 18), (e, 56, 17)], 48, 6, root=.45)
    for sg in (1, -1):
        for z0, z1, w in ((20, 16, 27), (-2, -8, 25), (-26, -34, 22)): a0 = 70 if z0 > 0 else 104; L([(sg * a0, z0, 3), (sg * (a0 + 16), z0 + 8, 16), (sg * 136, z1 + 4, 16), (sg * 172, 10, 17)], w, 5, root=.45)
    c = h.world(V(0, 118, 26)); 
    for i in range(9): t = i * .7; ax = V(math.cos(t), .35 * math.sin(t * 2), math.sin(t)); q = [c + rot(ax, x) @ (unit(np.cross(ax, V(.2, 1, .1))) * .043) for x in np.linspace(-1.9, 1.9, 6)]; path(s, np.array(q), c, .034, "#34323b" if i % 3 else "#5d5c65", HEAD, .5, .3, None, 0, .5)
    P, F = blob(c, (.040, .036, .040), 7, 5); s.add(P, F, "#23222a", HEAD)
    for sg, a, z, e, o, w in ((-1, 34, 66, -10, 17, 10), (-1, 62, 40, -58, 18, 10), (-1, 72, 24, -92, 14, 9), (1, 50, 60, -36, 20, 10), (1, 66, 36, -84, 16, 9), (1, 118, -30, -106, 14, 9), (-1, 128, -30, -100, 14, 9), (-1, 88, 70, 44, 34, 9), (1, 96, 66, 36, 34, 9), (1, 20, 88, 76, 34, 8)): L([(sg * a, z, 4), (sg * (a + 9), lerp(z, e, .2), o), (sg * (a - 1), lerp(z, e, .55), o * .75), (sg * (a + 8), lerp(z, e, .85), o + 5), (sg * (a + 1), e, o - 2)], w, 8, root=.75)
    return s, r

def folk(i):
    kind = f"folk{i}"; s = Shape(kind); g = np.random.default_rng(30 + i); U = g.uniform; H, k, sw = ((1.76, 1.0, .185), (1.64, .97, .165), (1.68, 1.0, .175), (1.26, .90, .125))[i]; r = Rig(kind, H, k, sw, (0, 0, .035, 0)[i]); sz = r.sz; q = H / 1.7
    h = Head(r.eye, *((1., 1.02, 1.08, 1, 1.05), (.96, .95, .92, -1, .88), (1., .98, 1., 2, 1.15, 1.2, 1.), (.90, 1.0, .86, -3, .68))[i], slot=4 + i); h.skin(s, HEAD, COLS2, ROWS2, (46, 50, 1.1) if i in (0, 2) else (38, 43, 1.1), nz=-205); uv = h.uv(V(-85, 0, -112)); W = r.body((.45, .6, .45, .3)[i])
    coat, low, sl, HAIR = (("#6b6350", .60, "#6b6350", "#3d322b"), ("#5d6b62", .045, "#7b7466", "#4d3a2e"), ("#55514f", .34, "#55514f", "#b9b5ac"), ("#80704f", .47, "#80704f", "#2f2a29"))[i]
    T = [(sz + .035, .074, .072, .010), (sz, .72 * sw, .092 * q, .008), (sz - .05 * q, sw + .010, .115 * q, .006), (sz - .18 * q, sw * .98, .134 * q, .0), (sz - .32 * q, sw * .86, .118 * q, .002)]
    if i == 1: gown(s, T + [(r.hip, .155, .125, .004)], 14, None, .010, "#8a8273", W, 3); gown(s, [(sz - .33, .150, .122, .004), (r.hip - .04, .200, .168, .006), (.42, .250, .210, .010), (.045, .290, .245, .012)], 20, None, .024, "#4c4753", W, 4, dark=.40)
    else: gown(s, T + [(r.hip + .02, sw * 1.05, .138 * q, .004), (low * H / (1.7 if i != 3 else 1.26) if i != 3 else .52, sw * (1.22 if i != 2 else 1.4), .165 * q * (1.2 if i == 2 else 1), .006)] + ([(low + .14, sw * 1.24, .18, .006)] if False else []), 18, None, .015 * q, coat, W, 3, dark=.40)
    boots(s, r, "#322e2c", ("#42434a", "#2f2d31", "#3b3a3c", "#4b4c4a")[i], (.95, .62, .92, .72)[i], 7 if i != 1 else 4)
    for sg, b in ((1, "L"), (-1, "R")): ua, el, w = r.at("Arm" + b), r.at("Fore" + b), getattr(r, "w" + b); t = (1, .86, .96, .72)[i]; sleeve(s, [ua + V(-sg * .055, 0, .014), ua + V(-sg * .012, 0, -.004), lerp(ua, el, .55), el, lerp(el, w, .55), w], np.array([.040, .058, .055, .050, .046, .047]) * t, 7, sl, r.arm(b), 2 + sg, 7, .006); hand(s, r, w, (0, -.12, -1), (-sg, 0, 0), (0, -1, 0), uv, {"Fore" + b: 1.}, (1, .88, .96, .72)[i], .5, False)
    line = lambda x, z, o=.012: V(x, np.interp(z, [low * q, r.hip + .02, sz - .32 * q, sz - .18 * q, sz - .05 * q, sz], [.006, .004, .002, 0, .006, .008]) - np.interp(z, [low * q, r.hip + .02, sz - .32 * q, sz - .18 * q, sz - .05 * q, sz], [.165 * q * (1.2 if i == 2 else 1), .138 * q, .118 * q, .134 * q, .115 * q, .092 * q]) - o, z)
    if i in (0, 2):
        P, F = tube([line(.006, z) for z in np.linspace(sz - .01, low * q + .02, 6)], [(.004, .012)] * 6, 4, up=V(1, 0, 0)); s.add(P, F, "#3a352d" if i == 0 else "#2f2d2c", W)
        for z in np.linspace(sz - .09, r.hip + .05, 3): P, F = blob(line(.030, z, .014), (.009, .005, .009), 4, 2); s.add(P, F, "#a3957a", W)
    if i in (0, 3): z = r.hip + .10 * q; gown(s, [(z + .022, sw * .95 + .013, .131 * q + .013, .003), (z - .022, sw * .98 + .013, .136 * q + .013, .003)], 14, None, .001, "#3c322b", W, 2)
    if i == 3: P, F = sheet(np.array([[line(x, z, .017) for z in (r.hip + .06, r.hip + .01, r.hip - .045)] for x in (.025, .055, .085)]), .004, out=lambda q_: V(0, -1, 0) + 0 * q_); s.add(P, F, "#5d6a62", W)
    L = hair(h, s, HAIR, ("#6d5a4a", "#7a5f4a", "#dedad0", "#5a5450")[i], g, .4)
    if i == 0:  # a man with a moustache, jacket and scarf
        cap(s, h, lambda b, a: np.interp(b, [0, 45, 65, 80, 100, 180], [64, 56, 24, -4, -10, -56]), "#2c2420", 4, 12, 5)
        for a in np.linspace(-165, 165, 12): L([(a * .5, 108, 4), (a * .9, 88, 16), (a, 56, 14), (a + U(-8, 8), np.interp(abs(a), [0, 50, 90, 180], [54, 34, 2, -52]), 9)], 39, 4)
        for sg in (1, -1): lock(s, h, [(0, -43, 5), (sg * 13, -43, 6), (sg * 24, -50, 4)], 11, HAIR, HEAD, 4)
        P, F = tube(spline([(.07, .03, sz + .050), (.062, -.066, sz + .030), (0, -.108, sz + .008), (-.062, -.066, sz + .030), (-.07, .03, sz + .050), (0, .090, sz + .062), (.07, .03, sz + .050)], 12), [(.016, .026)] * 12, 6, wob=lambda j, x: ridge(x + j) * .003); s.add(P, F, "#7f8a86", {"Chest": 1.})
    if i == 1:  # a woman in a kerchief and a shawl
        G = np.stack([h.pt(a * D, np.linspace(113, np.interp(abs(a), [0, 40, 62, 80, 110, 180], [66, 58, 22, -30, -62, -78]), 6), np.array([4, 9, 11, 12, 11, 9]), 0) for a in np.linspace(-180, 180, 17)[:-1]]); m = 6; F = [(p * m + j, ((p + 1) % 16) * m + j, ((p + 1) % 16) * m + j + 1, p * m + j + 1) for p in range(16) for j in range(5)] + [tuple(p * m for p in range(16))]; s.add(h.world(G), F, dye("#a29a86", 3, 0, .1), HEAD, None, None, unit(G.reshape(-1, 3))); P, F = blob(h.world(V(0, -66, -122)), (.017, .013, .012), 6, 4); s.add(P, F, "#a29a86", HEAD)
        for sg in (1, -1): L([(sg * 4, 74, 2), (sg * 30, 66, 9), (sg * 60, 34, 8), (sg * 74, 4, 5)], 24, 5); P, F = tube([h.world(h.pt(sg * 78 * D, -34., 8, 0)), h.world(V(sg * 34, -56, -100)), h.world(V(0, -68, -120))], [.012, .011, .009], 5); s.add(P, F, "#958d7a", HEAD)
        gown(s, [(sz + .050, .078, .080, .014), (sz + .010, .150, .118, .012), (sz - .06, .218, .150, .008), (sz - .18, .238, .172, .006), (sz - .28, .225, .172, .010)], 18, None, .010, coat, {"Chest": 1.}, 6, dark=.3)
    if i == 2:  # an old man, flat cap and beard
        for a in np.linspace(75, 285, 9): L([(a, 34, 5), (a, 6, 12), (a + U(-7, 7), U(-56, -30) if 100 < a < 260 else -14, 9)], 30, 4)
        for x, L_ in ((-58, 26), (-40, 40), (-22, 50), (-6, 58), (10, 56), (26, 48), (42, 38), (58, 26)): L([(x * 1.15, -52 + abs(x) * .55, 3), (x, -84 + abs(x) * .4, 11), (x * .8, -100 - L_ * .4 + abs(x) * .3, 12), (x * .6, -112 - L_ + abs(x) * .5, 6)], 27, 5)
        for sg in (1, -1): lock(s, h, [(0, -42, 5), (sg * 15, -44, 7), (sg * 28, -58, 5)], 13, "#cfcbc2", HEAD, 4)
        G = np.stack([h.pt(a * D, np.array([113, 96, 74, 50]) - 0 * a, np.array([6, 14, 18, 7]), 0) + V(0, -6, 2) for a in np.linspace(-180, 180, 15)[:-1]]); F = [(p * 4 + j, ((p + 1) % 14) * 4 + j, ((p + 1) % 14) * 4 + j + 1, p * 4 + j + 1) for p in range(14) for j in range(3)] + [tuple(p * 4 for p in range(14))]; s.add(h.world(G), F, dye("#43423f", 3, 0, .1), HEAD, None, None, unit(G.reshape(-1, 3)))
        u = np.linspace(-1, 1, 7); G = np.stack([h.pt(u * 58 * D, 54 - 12 * v - 0 * u, 9 + 34 * v * (1 - .55 * u ** 2), 0) for v in (0, .5, 1)], 1); P, F = sheet(h.world(G), .006, out=lambda q_: V(0, 0, 1) + 0 * q_); s.add(P, F, "#383735", HEAD)
        G = np.stack([(sz + .055) * 0 + np.array([[-math.sin(a) * o, .012 + math.cos(a) * o * .95, z] for o, z in ((.074, sz + .02), (.094, sz + .062), (.118, sz + .020))]) for a in np.linspace(-2.6, 2.6, 11)]); P, F = sheet(G, .007, out=lambda q_: V(0, 0, 1) + 0 * q_); s.add(P, F, coat, {"Chest": 1.})
    if i == 3:  # a child of nine in a jumper too big
        cap(s, h, lambda b, a: np.interp(b, [0, 45, 65, 80, 100, 180], [62, 50, 20, -4, -16, -62]), "#231f1f", 4, 12, 5)
        for a in np.linspace(-172, 172, 15): L([(a * .5, 109, 4), (a * .9 + U(-9, 9), 90, 19), (a, 54, 20), (a + U(-12, 12), np.interp(abs(a), [0, 50, 90, 180], [22, 16, -18, -64]) + U(-8, 8), U(12, 24))], 37, 5)
        P, F = tube(spline([(.052, .02, sz + .035), (0, -.074, sz + .012), (-.052, .02, sz + .035), (0, .072, sz + .045), (.052, .02, sz + .035)], 10), [.018] * 10, 6); s.add(P, F, "#6d5f42", {"Chest": 1.})
    return s, r

def diver(kind):
    """The three of the opening: Iria, her brother three years ago, and a Diver whose face nobody sees. The same coat, because it is the trade's."""
    i = ("iria", "brother", "diver").index(kind); s = Shape(kind); g = np.random.default_rng(60 + i); U = g.uniform; H, k, sw = ((1.68, 1.0, .165), (1.79, 1.02, .186), (1.75, 1.02, .188))[i]; r = Rig(kind, H, k, sw); sz, q = r.sz, H / 1.7; W = r.body(.5); NAVY, INK, SHEEN = ("#2b3242", "#6a5a3c", "#33383c")[i], "#22252f", "#566a7e"
    h = Head(r.eye, *((1.0, .96, .94, 0, .92, .9), (1.02, 1.0, 1.04, 1.5, 1.0), (1.02, 1.0, 1.0, 0))[i], slot=(8, 9, 4)[i]); h.skin(s, HEAD, COLS, ROWS, ((40, 45, 1.1), (47, 52, 1.1), (46, 50, 1.1))[i], nz=-215); uv = h.uv(V(-85, 0, -112))
    # the coat: to the middle of the thigh, belted, its collar standing
    T = [(sz + .035, .078, .076, .010), (sz, .74 * sw, .096 * q, .008), (sz - .05 * q, sw + .014, .120 * q, .006), (sz - .18 * q, sw * 1.0, .136 * q, 0), (sz - .32 * q, sw * .86, .116 * q, .002), (r.hip + .02, sw * 1.08, .144 * q, .004), (.40 * H, sw * 1.30, .186 * q, .008)]
    gown(s, T, 26, None, .017 * q, dye(NAVY, 3 + i, .1, .12), W, 5 + i, dark=.46); z = r.hip + .115 * q; gown(s, [(z + .024, sw * .90 + .016, .122 * q + .014, .002), (z - .024, sw * .93 + .016, .127 * q + .014, .002)], 18, None, .001, "#3a2b22", W, 2); P, F = blob((.012, -.136 * q - .012, z), (.022, .008, .022), 6, 3); s.add(P, F, "#8a6f45", W)
    a = np.linspace(-152, 152, 17) * D; ro = lambda hi, o: np.stack([-np.sin(a) * o, .012 + np.cos(a) * o * .94, sz + hi - .042 * ss(70, 152, np.abs(a) / D) * (hi > .03) + .004 * np.sin(a * 5)], -1); G = np.stack([ro(.005, .086), ro(.045, .100), ro(.088, .122), ro(.112, .150), ro(.078, .172)], 1); P, F = sheet(G, .008, out=lambda q_: V(0, 0, 1) + 0 * q_); s.add(P, F, dye(NAVY, 9, 0, .12), {"Chest": 1.})
    boots(s, r, "#2a2523", "#2d2f37", (.84, .96, .96)[i], 8)
    for sg, b in ((1, "L"), (-1, "R")):
        ua, el, w = r.at("Arm" + b), r.at("Fore" + b), getattr(r, "w" + b); t = (.90, 1.04, 1.04)[i]; sleeve(s, [ua + V(-sg * .055, 0, .018), ua + V(-sg * .008, 0, -.004), lerp(ua, el, .55), el, lerp(el, w, .6), w + V(0, 0, .012)], np.array([.044, .064, .060, .055, .050, .058]) * t, 9, dye(NAVY, 7, 0, .12), r.arm(b), 2 + sg, 9, .011); hand(s, r, w, (0, -.12, -1), (-sg, 0, 0), (0, -1, 0), uv, {"Fore" + b: 1.}, (.90, 1, 1)[i], .45, True)
    if i < 2: # the sash their mother sewed: round the collar, a knot at the breast, two tails
        RED = lambda P_: lerp(np.tile(srgb("#9c2838"), (len(P_), 1)), srgb("#5c1626"), np.clip(ss(.1, .8, noise(P_ * V(1, 1, .5), 70, 3)) * .6, 0, 1)[:, None]); n0 = V(.014, -.128 * q - .012, sz - .060); C = {"Chest": 1.}
        P, F = tube(spline([(.012, -.112, sz - .044), (.092, -.074, sz + .010), (.118, .022, sz + .040), (.060, .108, sz + .052), (-.060, .108, sz + .052), (-.118, .022, sz + .040), (-.092, -.074, sz + .010), (.012, -.112, sz - .044)], 15), [(.012, .027)] * 15, 8, up=V(0, 0, 1), wob=lambda j, x: ridge(x * 2 + j * .6) * .004); s.add(P, F, RED, C)
        P, F = blob(n0, (.028, .020, .026), 8, 5); s.add(P, F, RED, C, out=P - n0)
        for dx, L_, w1 in ((-.034, .20, .070), (.036, .27, .078)): u = np.linspace(-1, 1, 7); G = np.stack([np.stack([n0[0] + dx * v ** .8 + u * lerp(.012, w1 * .5, v ** .7), n0[1] - .010 - .012 * math.sin(min(v * 2.2, 1.6)) + np.where(np.arange(7) % 2, 1, -1) * .006 * v, n0[2] - .012 - L_ * v * (1 - np.where(np.arange(7) % 2, .02, .16))], -1) for v in np.linspace(0, 1, 6)], 1); P, F = sheet(G, .004); s.add(P, F, RED, C)
    if i == 0:  # the coil of rope on her left shoulder
        for j in range(4): t = np.arange(15) * 2 * math.pi / 14; c = V(.128 + .012 * j, -.004 + .006 * (j % 2), sz - .100 - .010 * j); P, F = tube(np.stack([c[0] + .052 * np.sin(t) * .5 + .040 * np.cos(t), c[1] + (.128 + .004 * j) * np.sin(t), c[2] + (.115 + .008 * j) * np.cos(t)], -1), [.0105] * 15, 5, wob=lambda m_, x: ridge(x + m_ * 1.3) * .002); s.add(P, F, dye("#a88a5c", j, 0, .2), {"Chest": 1.})
    L = hair(h, s, INK, SHEEN, g, .4)
    if i < 2:
        lo = (-58, -36)[i]; cap(s, h, lambda b, a: np.interp(b, [0, 40, 62, 78, 98, 180], [66, 60, 34, 6, -20, lo - 8]), "#171922", 3.5, 20, 7)
        fall = lambda b: np.interp(b, [0, 48, 72, 100, 180], ([30, 20, -56, -78, -84], [26, 14, -14, -42, -52])[i])
        for a in np.linspace(80, 280, 12): L([(a, 40, 6), (a + U(-6, 6), 4, 15), (a + U(-10, 10), fall(min(a, 360 - a)) + U(-10, 10), U(6, 16))], U(28, 35), 6)
        for a in np.linspace(62, 298, 12): b = min(a, 360 - a); L([(a + U(-18, 18), 104, 7), (a + U(-10, 10), 78, 21), (a, 34, 21), (a + U(-12, 12), fall(b) + U(4, 26), U(10, 22))], U(32, 38), 7)
        for a0, a1, z1, w in ((-60, -76, (-52, -20)[i], 23), (-48, -62, -8, 20), (-36, -44, 10, 17), (-22, -26, 14, 15), (-8, -13, 6, 14), (8, 3, 20, 13), (22, 26, 12, 15), (36, 46, 8, 17), (50, 64, -10, 20), (62, 78, (-56, -22)[i], 23)): L([(a0 * .4, 106, 4), (lerp(a0, a1, .4), 88, 17), (a1, 54, 16), (a1 + U(-6, 6), z1, 11)], w, 7, root=.5)
        for a0, a1, z1 in ((-90, -84, 40), (-40, -56, 48), (30, 48, 46), (90, 86, 38), (150, 140, 20), (-150, -138, 22), (180, 178, 26), (0, 14, 60)): L([(a0, 112, 6), (lerp(a0, a1, .5), 100, 18), (a1, 72, 24), (a1 + U(-10, 10), z1, 24)], 32, 6)
        for a, z, e in ((-92, -20, -50), (94, -22, -54), (-116, 10, -30), (120, 6, -34), (-70, 70, 52), (70, 72, 54), (160, -36, -70), (-160, -36, -70)): L([(a, z + 24, 12), (a + 4, z, 22), (a + U(-10, 10), e, U(26, 36))], 13, 5, root=.8)
    else:  # a hood, and a cloth over the mouth
        G = np.stack([h.pt(a_ * D, np.linspace(116, np.interp(abs(a_), [0, 40, 62, 80, 110, 180], [74, 66, 28, -40, -96, -110]), 7), np.array([12, 20, 24, 24, 24, 22, 20]), 0) for a_ in np.linspace(-180, 180, 21)[:-1]]); m = 7; F = [(p_ * m + j, ((p_ + 1) % 20) * m + j, ((p_ + 1) % 20) * m + j + 1, p_ * m + j + 1) for p_ in range(20) for j in range(m - 1)] + [tuple(p_ * m for p_ in range(20))]; s.add(h.world(G), F, dye("#2b3033", 5, 0, .12), HEAD, None, None, unit(G.reshape(-1, 3)))
        P, F = tube(h.world(np.stack([h.pt(t_ * D, z_, 24., 0) for t_, z_ in ((-78, -44), (-66, 26), (-44, 66), (0, 78), (44, 66), (66, 26), (78, -44))])), [.011] * 7, 6); s.add(P, F, "#23282b", HEAD)
        G = np.stack([h.pt(t_ * D, np.array([-14, -34, -58, -86, -112]), np.array([7, 12, 12, 10, 14]), .3) for t_ in np.linspace(-96, 96, 15)]); P, F = sheet(h.world(G), .005, out=lambda q_: V(0, -1, 0) + 0 * q_); s.add(P, F, dye("#4b5a5e", 6, 0, .14), HEAD)
    return s, r

def crowd():
    """Ten people far off, in one still mesh: two rows, no two alike."""
    s = Shape("crowd"); g = np.random.default_rng(3); U = g.uniform; TONES = ("#6b6350", "#5d6b62", "#55514f", "#80704f", "#4c4753", "#4a5560", "#746a5c", "#5a6b70", "#66594e", "#8a8273"); w = {}
    for n in range(10):
        x, y, t = (n % 5 - 2) * .74 + U(-.12, .12) + (.35 if n > 4 else 0), (0 if n < 5 else .75) + U(-.12, .12), U(-.3, .3); child = n in (2, 8); woman = n in (1, 4, 6); H = 1.24 if child else U(1.60, 1.80); k = .96 if child else 1.10; o = Shape("one"); ez = H - .128 * k; sz = ez - .182 * k; wd = .125 if child else .165 if woman else .185
        gown(o, [(sz + .055, .066, .066, .01), (sz + .01, wd * .70, .090, .008), (sz - .06, wd + .022, .115, .004), (sz - .32, wd + .024, .130, 0), (H * .47, wd + (.050 if woman else .030), .150, .004)] + [(.05, .27, .23, .01) if woman else (H * .34, wd + .035, .150, .004)], 12, None, .012, TONES[n], w, n, cap=False)
        for sg in (1, -1):
            if not woman: P, F = tube([V(sg * .085, 0, H * .42), V(sg * .09, -.005, .25 * H), V(sg * .095, .01, .02)], [.075, .058, .062], 6, up=V(0, 1, 0)); o.add(P, F, "#38383c", w)
            P, F = tube([V(sg * (wd - .02), .005, sz - .045), V(sg * (wd + .045), .015, sz - .17 * H), V(sg * (wd + .035), -.03, sz - .30 * H)], [.054, .050, .040], 6, up=V(0, 1, 0)); o.add(P, F, srgb(TONES[n]) * .92, w)
        kind = 3 if child else 1 if woman else 2 if n in (3, 9) else 0; h = Head((0, -.012, ez), k, slot=4 + kind); h.skin(o, w, (0, 12, 30, 58, 100), (1, .82, .72, .60, .46, .25, 0), (40, 45, 1.1), nz=-190); col = ("#3d322b", "#8f8874", "#2b2726", "#7d7a75", "#5b4534", "#33404a", "#4a382c", "#2f2a29", "#4d3a2e", "#3d322b")[n]
        G = np.stack([h.pt(a * D, np.linspace(113, np.interp(abs(a), [0, 45, 70, 90, 180], [56, 44, 4, -30, -70]) + (0 if woman else (p_ % 2) * 14 - 7), 4), np.array([10, 18, 19, 11]), 0) for p_, a in enumerate(np.linspace(-180, 180, 13)[:-1])]); F = [(p * 4 + j, ((p + 1) % 12) * 4 + j, ((p + 1) % 12) * 4 + j + 1, p * 4 + j + 1) for p in range(12) for j in range(3)] + [tuple(p * 4 for p in range(12))]; o.add(h.world(G), F, srgb(col), w, None, None, unit(G.reshape(-1, 3)))
        R = np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1]]); off = 0
        for P, C, N, O, Q in zip(o.P, o.C, o.N, o.O, o.U): s.P.append(P @ R.T + V(x, y, 0)); s.C.append(C); s.N.append(N @ R.T); s.O.append(O @ R.T); s.U.append(Q)
        s.F += [tuple(q + s.n for q in f) for f in o.F]; s.n += o.n
    return s, None
for made in (oda(), corb(), elna(), *(folk(i) for i in range(4)), *(diver(n) for n in ("iria", "brother", "diver")), crowd()): shapes.append(made[0]); rigs[made[0].name] = made[1]
print(f"shapes {time.time() - T0:.1f}s")

# ================================================================ the picture of the faces, then into Blender
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; atlas = np.ones((PX * 3, PX * 4, 4), np.float32)
SLOTS = ["nil", "oda", "corb", "elna", "folk0", "folk1", "folk2", "folk3", "iria", "brother"]; WHITE = ((4 - .004), (3 - .008))
for i, n in enumerate(SLOTS):
    if n in faces: c = faces[n]().out(); atlas[(i // 4) * PX:(i // 4 + 1) * PX, (i % 4) * PX:(i % 4 + 1) * PX, :3] = c
atlas[-8:, -8:] = 1  # cloth and hair look at this corner: white, so only their own colour counts
img = bpy.data.images.new("faces", PX * 4, PX * 3, alpha=False); img.colorspace_settings.name = "sRGB"; img.pixels.foreach_set(atlas.ravel()); tmp = os.path.join(tempfile.mkdtemp(), "faces.png"); img.filepath_raw = tmp; img.file_format = "PNG"; img.save(); print(f"faces {time.time() - T0:.1f}s, {os.path.getsize(tmp) / 1e3:.0f} kB")
mat = bpy.data.materials.new("person"); mat.use_nodes = True; nt = mat.node_tree; tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = img; nt.links.new(tx.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
mat2 = mat.copy(); mat2.name = "skin"; SPLIT = lambda n: n == "NilHead"  # only Nil is seen near enough to pay for a second material
def bake(sh, crease=42):
    P, C, N0, O, U = (np.concatenate(x) for x in (sh.P, sh.C, sh.N, sh.O, sh.U)); me = bpy.data.meshes.new(sh.name); me.from_pydata(P, [], sh.F); me.materials.append(mat); me.materials.append(mat2); isskin = ~np.isnan(U[:, 0]); me.polygons.foreach_set("material_index", [int(SPLIT(sh.name) and isskin[f[0]]) for f in sh.F]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.faces.ensure_lookup_table()
    bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if np.dot(sum(O[v.index] for v in f.verts), f.normal) < 0]); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=crease * D); k = len(me.loops); vi = np.empty(k, int); me.loops.foreach_get("vertex_index", vi)
    cn = np.empty(k * 3); me.corner_normals.foreach_get("vector", cn); cn = cn.reshape(-1, 3); own = np.linalg.norm(N0[vi], axis=1) > .5; cn[own] = N0[vi][own]; me.normals_split_custom_set(cn.tolist()); ca = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER"); ca.data.foreach_set("color", np.c_[(C ** 2.2)[vi], np.ones(k)].ravel().astype(np.float32)); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0
    U = np.where(np.isnan(U), V((4 - .004) / 4, (3 - .008) / 3), U); uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", U[vi].ravel()); ob = bpy.data.objects.new(sh.name, me); scene.collection.objects.link(ob); print(f"{sh.name}: {len(me.polygons)} triangles"); r = rigs.get(sh.name)
    if r:
        arm = bpy.data.armatures.new(sh.name + "Rig"); rig = bpy.data.objects.new(sh.name + "Rig", arm); scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="EDIT")
        for b, (pa, at) in r.J.items(): e = arm.edit_bones.new(f"{sh.name}_{b}"); e.head = at; e.tail = V(*at) + V(0, 0, .1); e.parent = arm.edit_bones[f"{sh.name}_{pa}"] if pa else None
        bpy.ops.object.mode_set(mode="OBJECT"); ob.parent = rig; ob.modifiers.new("Rig", "ARMATURE").object = rig; groups = {b: ob.vertex_groups.new(name=f"{sh.name}_{b}") for b in r.J}
        for o, W in sh.W:
            assert W, sh.name; tot = sum(np.round(w, 2) for w in W.values()); assert np.all(tot > 0)
            for b, w in W.items():
                w = np.round(np.round(w, 2) / tot, 3)
                for val in np.unique(w[w > 0]): groups[b].add((np.flatnonzero(w == val) + o).tolist(), float(val), "REPLACE")
    return ob
for s in shapes: bake(s)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_normals=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_skins=True, export_rest_position_armature=True, export_all_influences=False, export_influence_nb=4, export_image_format="AUTO", export_apply=False)
def slim(path):
    """Weights, colours, normals and places in the picture in small numbers: well under half the size."""
    import json, struct
    b = open(path, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; T_ = {5126: "<f4", 5123: "<u2", 5125: "<u4", 5121: "u1"}; K = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}; views, acc, new, blob_ = [], [], {}, b""
    def get(i): a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; k = K[a["type"]]; return np.frombuffer(B, T_[a["componentType"]], a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    def put(raw, target=None, stride=False):
        nonlocal blob_
        v = {"buffer": 0, "byteOffset": len(blob_), "byteLength": len(raw) if isinstance(raw, bytes) else raw.nbytes}
        if target: v["target"] = target
        if stride: v["byteStride"] = raw.nbytes // len(raw)
        views.append(v); blob_ += raw if isinstance(raw, bytes) else raw.tobytes(); blob_ += b"\0" * (-len(blob_) % 4); return len(views) - 1
    def keep(i, x=None, ct=None, norm=False, **k):
        if i in new: return new[i]
        a = {q: w for q, w in j["accessors"][i].items() if q not in ("bufferView", "byteOffset")}; x = get(i) if x is None else x
        if ct: a["componentType"] = ct
        if norm: a["normalized"] = True; a.pop("min", None); a.pop("max", None)
        a["bufferView"] = put(x, **k); acc.append(a); new[i] = len(acc) - 1; return new[i]
    for m in j["meshes"]:
        for p in m["primitives"]:
            at = p["attributes"]; at.pop("TANGENT", None)
            for name, i in list(at.items()):
                if i in new: at[name] = new[i]; continue
                x = get(i); o = dict(target=34962, stride=True)
                if name == "WEIGHTS_0": q = np.floor(x / x.sum(1, keepdims=True) * 255 + .5).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); at[name] = keep(i, q.astype("u1"), 5121, True, **o)
                elif name == "COLOR_0": at[name] = keep(i, np.round(x / 65535 * 255).astype("u1"), 5121, True, **o)
                elif name == "NORMAL": q = np.round(x * 127).astype("i1"); at[name] = keep(i, np.c_[q, 0 * q[:, :1]].astype("i1"), 5120, True, **o)
                elif name == "TEXCOORD_0": at[name] = keep(i, np.round(np.clip(x, 0, 1) * 65535).astype("<u2"), 5123, True, **o)
                else: at[name] = keep(i, **o)
            p["indices"] = keep(p["indices"], target=34963)
    for q in j.get("skins", []): q["inverseBindMatrices"] = keep(q["inverseBindMatrices"])
    for q in j.get("images", []): v = j["bufferViews"][q["bufferView"]]; q["bufferView"] = put(B[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])
    j.update(accessors=acc, bufferViews=views, buffers=[{"byteLength": len(blob_)}], extensionsUsed=sorted({*j.get("extensionsUsed", []), "KHR_mesh_quantization"}), extensionsRequired=["KHR_mesh_quantization"]); t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
    open(path, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(t) + len(blob_)) + struct.pack("<I4s", len(t), b"JSON") + t + struct.pack("<I4s", len(blob_), b"BIN\0") + blob_); return 28 + len(t) + len(blob_)
size = slim(OUT); print(f"done {time.time() - T0:.1f}s, {size / 1e6:.2f} MB")

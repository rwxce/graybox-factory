# The two hands of the opening: hers closed round his wrist (Hold) and giving way (Slip); his, with the fingers on her arm (Held) and reaching after it (Lost).
#   Blender --background --python-exit-code 1 --python models/grip.build.py -- src/assets/models/grip.glb
# y up along her arm, x out of her palm, z towards the eye with the thumbs; the middle of the grip is the origin.
# Flesh, sleeves and pen are the ones of hands.build.py, which stops before it draws anything of its own.
import os
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hands.build.py")).read().split("# ================================================================== the left arm")[0], "hands.build.py", "exec"))
exec(compile("def sleeve" + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hands.build.py")).read().split("\ndef sleeve", 1)[1].split("\nnode(", 1)[0], "hands.build.py", "exec"))

LAT = V(0, 0, 1); BACK = V(-1, 0, 0); ROW = (.0285, .0095, -.0100, -.0285); WIDE = (.0096, .0098, .0092, .0082)
def hand(name, joints, thumb_, reach, lean=0.):
    """joints: for each finger, the angles in degrees that each of its three bones turns towards the palm; reach: how long the wrist is seen; lean: degrees the arm leans to the side of the thumb."""
    node(name, V(0, 0, 0)); W = V(-.020, .138, 0); f = Flesh(V(-.075, -.085, -.065), V(.075, .275, .085), .0010); palm = f.empty(); TILT = math.radians(lean); arm = lambda q: q if q[1] <= W[1] else V(q[0], W[1] + (q[1] - W[1]) * math.cos(TILT) - q[2] * math.sin(TILT), (q[1] - W[1]) * math.sin(TILT) + q[2] * math.cos(TILT)); elbow = arm(V(-.010, .42, -.004))
    f.bone(palm, elbow, W, BACK, (.043, .037), (.0275, .0205), .014, .95); fingers = f.empty(); all_ = []
    for z, off, w, bend, long in zip(ROW, (.0110, .0040, -.0040, -.0115), WIDE, joints, (.96, 1.04, .98, .78)):
        k = V(-.029, .052 + (.004 if abs(z) > .02 else 0), z); f.bone(palm, W + LAT * off + V(0, -.004, 0), k + V(.002, .004, 0), BACK, (.0132, .0122), (.0112, .0108), .012, .85); pts, a = [k], 0; p = k
        for L, b in zip((.043, .029, .023), bend): a += math.radians(b); p = p + V(math.sin(a), -math.cos(a), z * .10) * L * long; pts.append(p)
        all_.append(pts); fingers = Flesh.blend(fingers, f.finger(pts, LAT, w), .0012); f.lump(fingers, k + BACK * .0006, (w, w, w * .95), .005)
    f.lump(palm, V(-.012, .098, .017), (.0125, .0300, .0150), .009); f.lump(palm, V(-.011, .096, -.018), (.0105, .0290, .0125), .009); f.lump(palm, W + V(-.012, .006, -.016), .0072, .010); hand_ = Flesh.blend(palm, fingers, .006)
    T = [V(*q) for q in thumb_]; th = f.empty(); up = unit(V(-.3, .1, 1)); f.bone(th, T[0], T[1], up, (.0148, .0130), (.0120, .0114), .006); f.bone(th, T[1], T[2], up, (.0114, .0108), (.0102, .0095), .005); f.bone(th, T[2], T[3] - unit(T[3] - T[2]) * .008, up, (.0104, .0092), (.0088, .0074), .004); f.lump(th, T[2], (.0106, .0104, .0104), .004)
    hand_ = Flesh.blend(hand_, th, .010); skin = f.mesh(hand_, 8000, blush([(q[0] + BACK * .008, .010) for q in all_] + [(q[1] + BACK * .006, .009) for q in all_] + [(q[3], .012) for q in all_] + [(T[3], .013), (T[2], .010)])); write(skin, name, "skin"); tree = skin.tree(); pen = Mesh()
    for pts, w in zip(all_, WIDE):
        for i in (1, 2): d = unit(pts[i + 1] - pts[i - 1]); o = unit(np.cross(d, LAT)); o = o if np.dot(o, BACK) > np.dot(-o, BACK) else -o; stroke(pen, tree, [pts[i] + o * w * 1.3 + LAT * w * k for k in (-.7, 0, .7)], .0010, LINE, eye=False, n=8); stroke(pen, tree, [pts[i] + o * w * 1.3 - d * .004 + LAT * w * k for k in (-.4, 0, .5)], .0007, LINE, eye=False, n=6)
    for a, b in zip(all_, all_[1:]): m = (a[0] + b[0]) / 2; stroke(pen, tree, [m + BACK * .014 + V(0, .020, 0), m + BACK * .013 + V(0, .038, 0)], .0009, "#6b4030", eye=False, n=8)  # the cords of the back, taut
    d = unit(T[3] - T[1]); stroke(pen, tree, [T[2] + LAT * .012 + unit(np.cross(d, LAT)) * .008 * k for k in (-1, 0, 1)], .0010, LINE, eye=False, n=8)
    for c, r in ((V(-.004, .150, .024), .0026), (V(-.030, .075, .010), .0022), (V(-.012, .118, .026), .0030)): drop(pen, tree, c, r, None, False)
    write(pen, name, "line")
    path = [arm(q) for q in [V(-.016, .138 + reach, 0), V(-.010, .26 + reach, -.002), V(-.004, .40 + reach, -.004), V(.004, .60 + reach, -.006), V(.012, .85 + reach, -.008)]]
    if name in ("Hold", "Slip"): sleeve(name, path, [(.052, .049), (.060, .057), (.066, .063), (.072, .069), (.078, .076)], V(0, 0, 1), [(.05, .05, .0050, .05, 1.2, 1.3), (.11, -.07, .0065, .05, 2.4, 1.0), (.19, .06, .0075, .06, .6, 1.2), (.30, -.05, .0080, .06, 1.8, 1.4), (.45, .05, .0080, .07, 1.0, 1.5)], .010)
    else:  # his is soaked: it clings to the arm, in short hard folds that run round it, each with its line of ink
        wet = [(.030, .05, 0.0043, 0.041, .4, 1.1), (.065, -.06, 0.0054, 0.043, 1.9, 1.2), (.085, .05, 0.0047, 0.041, 3.6, 1.1), (.120, -.05, 0.0061, 0.049, .9, 1.3), (.150, .06, 0.0054, 0.046, 2.7, 1.2), (.175, -.05, 0.0058, 0.049, 4.6, 1.2), (.210, .05, 0.0061, 0.054, 1.5, 1.3), (.250, -.06, 0.0061, 0.054, 3.2, 1.3), (.30, .05, 0.0058, 0.068, .6, 1.4), (.45, .05, 0.0058, 0.095, 1.0, 1.5)]
        tree, mid, F = sleeve(name, path, [(.041, .037), (.047, .043), (.056, .052), (.066, .063), (.074, .071)], V(0, 0, 1), wet, .012); pen = Mesh(); n = len(mid)
        for c, slope, size, wide, face, spread in wet[:8]:
            pts = []
            for k in range(7): da = (k / 6 - .5) * 1.5 * spread; i = min(n - 1, max(0, round((c + slope * da) * (n - 1)))); t, u, w = F[i]; a = face + da; pts.append(mid[i] + (u * math.cos(a) + w * math.sin(a)) * .062)
            stroke(pen, tree, pts, .0013, LINE, eye=False, n=16)
        write(pen, name, "line")
LEAN = 18
hand("Hold", [(30, 62, 58), (28, 62, 60), (30, 62, 58), (34, 62, 56)], [(-.014, .112, .016), (.012, .090, .040), (.031, .066, .040), (.038, .042, .028)], .060, LEAN)
hand("Slip", [(12, 26, 30), (9, 30, 34), (11, 32, 36), (16, 34, 34)], [(-.014, .112, .016), (.008, .088, .044), (.024, .060, .058), (.031, .032, .060)], .060, LEAN)
hand("Held", [(30, 58, 52), (30, 62, 56), (32, 64, 56), (36, 64, 54)], [(-.014, .112, .016), (.004, .086, .040), (.018, .058, .050), (.027, .034, .046)], .085)
hand("Lost", [(-4, 10, 14), (-2, 14, 18), (2, 17, 20), (6, 20, 22)], [(-.014, .112, .016), (.002, .088, .046), (.010, .060, .064), (.014, .034, .074)], .085)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_normals=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False)
print(PIECES)

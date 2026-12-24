# The two hands of the opening: one that holds, and the same when the fingers give way. His is hers turned round, as in any handshake.
#   Blender --background --python-exit-code 1 --python models/grip.build.py -- src/assets/models/grip.glb
# y up along her arm, x out of her palm, z towards the eye with the thumbs; the middle of the grip is the origin.
# Flesh, sleeves and pen are the ones of hands.build.py, which stops before it draws anything of its own.
import os
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hands.build.py")).read().split("# ================================================================== the left arm")[0], "hands.build.py", "exec"))
exec(compile("def sleeve" + open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hands.build.py")).read().split("\ndef sleeve", 1)[1].split("\nnode(", 1)[0], "hands.build.py", "exec"))

LAT = V(0, 0, 1); BACK = V(-1, 0, 0); ROW = (.0285, .0095, -.0100, -.0285); WIDE = (.0096, .0098, .0092, .0082)
def hand(name, joints, thumb_, reach):
    """joints: for each finger, the angles in degrees that each of its three bones turns towards the palm; reach: how long the wrist is seen."""
    node(name, V(0, 0, 0)); W = V(-.020, .138, 0); f = Flesh(V(-.075, -.085, -.065), V(.075, .275, .085), .0010); palm = f.empty(); elbow = V(-.004, .42, -.01)
    f.bone(palm, elbow, W, BACK, (.030, .025), (.0245, .0180), .01, .95); fingers = f.empty(); all_ = []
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
    sleeve(name, [V(-.016, .138 + reach, 0), V(-.010, .26 + reach, -.002), V(-.004, .40 + reach, -.004), V(.004, .60 + reach, -.006), V(.012, .85 + reach, -.008)], [(.045, .043), (.053, .050), (.058, .055), (.064, .061), (.070, .068)], V(0, 0, 1), [(.05, .05, .0050, .05, 1.2, 1.3), (.11, -.07, .0065, .05, 2.4, 1.0), (.19, .06, .0075, .06, .6, 1.2), (.30, -.05, .0080, .06, 1.8, 1.4), (.45, .05, .0080, .07, 1.0, 1.5)], .010)
HOLD = [(4, 40, 78), (2, 42, 78), (3, 42, 76), (6, 40, 72)]
hand("Hold", HOLD, [(-.014, .112, .016), (.002, .080, .037), (.013, .048, .046), (.012, .020, .043)], .050)
hand("Slip", [(8, 16, 26), (5, 20, 30), (7, 22, 32), (12, 24, 30)], [(-.014, .112, .016), (.008, .084, .040), (.022, .054, .056), (.027, .026, .062)], .050)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_normals=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False)
print(PIECES)

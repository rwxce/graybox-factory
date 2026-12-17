"""Builds Brick Rally's car from code.

  blender --background --python assets-src/brick-car.build.py -- out.glb [--lod]

Metres, Z up, front towards -Y, origin at the body's centre; the ground is at z = -0.60.
The size, the silhouette and the four wheel nodes (WheelFL/FR/RL/RR) match the first car, because the
physics is tuned for them. --lod leaves out what nobody sees from another car.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUT, LOD = args[0], "--lod" in args
ARCH = 0.52
WHEEL_Y, WHEEL_Z = 1.1, -0.15

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# name: base colour (linear), roughness, metallic, glow. BC_Body and BC_Stripe are repainted for the rivals.
MATERIALS = {
    "BC_Body": ((1.0, 0.102, 0.014), 0.3, 0.0, 0),
    "BC_Trim": ((1.0, 0.922, 0.839), 0.45, 0.0, 0),
    "BC_Stripe": ((1.0, 0.558, 0.047), 0.4, 0.0, 0),
    "BC_Glass": ((0.024, 0.011, 0.078), 0.08, 0.0, 0),
    "BC_Tyre": ((0.013, 0.008, 0.007), 0.85, 0.0, 0),
    "BC_Dark": ((0.022, 0.018, 0.03), 0.6, 0.0, 0),
    "BC_Hub": ((0.62, 0.58, 0.54), 0.28, 0.75, 0),
    "BC_Headlight": ((1.0, 0.896, 0.552), 0.2, 0.0, 4),
    "BC_Taillight": ((1.0, 0.026, 0.091), 0.2, 0.0, 3),
}
materials = {}
for name, (colour, rough, metal, glow) in MATERIALS.items():
    m = materials[name] = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0):
        m.use_nodes = True
    n = m.node_tree.nodes["Principled BSDF"].inputs
    n["Base Color"].default_value = (*colour, 1)
    n["Roughness"].default_value = rough
    n["Metallic"].default_value = metal
    if glow:
        n["Emission Color"].default_value = (*colour, 1)
        n["Emission Strength"].default_value = glow

groups = {"Body": []}
group = "Body"


def add(bm, mat, bevel=0.0, segments=2, smooth=35):
    """Turn a bmesh into an object: clean normals, bevelled edges, smooth where it is round."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(mat)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(materials["BC_" + mat])
    obj = bpy.data.objects.new(mat, mesh)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    if bevel:
        b = obj.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, 1 if LOD or bevel < 0.018 else segments, "ANGLE", math.radians(30)
        bpy.ops.object.modifier_apply(modifier="bevel")
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth))
    w = obj.modifiers.new("normals", "WEIGHTED_NORMAL")
    w.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier="normals")
    obj.select_set(False)
    groups[group].append(obj)
    return obj


def prism(profile, a, b, mat, bevel=0.0, axis="x", segments=2):
    """A flat outline pushed along an axis. Outline points are (y, z) along x, (x, z) along y, (x, y) along z."""
    place = {"x": lambda p, d: (d, p[0], p[1]), "y": lambda p, d: (p[0], d, p[1]), "z": lambda p, d: (p[0], p[1], d)}[axis]
    bm = bmesh.new()
    ends = [[bm.verts.new(place(p, d)) for p in profile] for d in (a, b)]
    for ring in ends:
        bm.faces.new(ring)
    for i in range(len(profile)):
        j = (i + 1) % len(profile)
        bm.faces.new((ends[0][i], ends[0][j], ends[1][j], ends[1][i]))
    return add(bm, mat, bevel, segments)


def box(x, y, z, mat, bevel=0.0, turn=None, segments=2):
    """x, y, z are (from, to). turn = (axis, degrees) about the box's own centre."""
    bm = bmesh.new()
    size = [b - a for a, b in (x, y, z)]
    centre = Vector([(a + b) / 2 for a, b in (x, y, z)])
    matrix = Matrix.Translation(centre) @ (Matrix.Rotation(math.radians(turn[1]), 4, turn[0]) if turn else Matrix()) @ Matrix.Diagonal((*size, 1))
    bmesh.ops.create_cube(bm, size=1, matrix=matrix)
    return add(bm, mat, bevel, segments)


def lathe(profile, centre, axis, mat, sides=32, bevel=0.0, flip=1):
    """Spin an outline of (radius, along the axis) points round an axis."""
    sides = max(10, sides // 2) if LOD else sides
    u, v, w = {"x": ((0, 1, 0), (0, 0, 1), (1, 0, 0)), "y": ((1, 0, 0), (0, 0, 1), (0, 1, 0)), "z": ((1, 0, 0), (0, 1, 0), (0, 0, 1))}[axis]
    u, v, w, c = Vector(u), Vector(v), Vector(w) * flip, Vector(centre)
    bm = bmesh.new()
    rings = []
    for radius, along in profile:
        if radius == 0:
            rings.append([bm.verts.new(c + w * along)] * sides)
        else:
            rings.append([bm.verts.new(c + w * along + (u * math.cos(t) + v * math.sin(t)) * radius) for t in (2 * math.pi * i / sides for i in range(sides))])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            face = list(dict.fromkeys((a[i], a[j], b[j], b[i])))
            if len(face) > 2:
                bm.faces.new(face)
    return add(bm, mat, bevel)


def disc(centre, radius, depth, axis, mat, flip=1, sides=24, edge=0.012):
    """A short cylinder with a softened rim, standing on `centre`."""
    return lathe([(0, 0), (radius, 0), (radius, depth - edge), (radius - edge, depth), (0, depth)], centre, axis, mat, sides, flip=flip)


def text(body, centre, size, side, mat="Dark"):
    if LOD:
        return
    curve = bpy.data.curves.new(body, "FONT")
    curve.body, curve.size, curve.align_x, curve.align_y, curve.extrude, curve.resolution_u = body, size, "CENTER", "CENTER", 0.004, 3
    obj = bpy.data.objects.new(body, curve)
    scene.collection.objects.link(obj)
    facing = {"left": (math.pi / 2, 0, math.pi / 2), "right": (math.pi / 2, 0, -math.pi / 2), "back": (math.pi / 2, 0, math.pi), "front": (math.pi / 2, 0, 0)}[side]
    obj.matrix_world = Matrix.Translation(centre) @ Euler(facing).to_matrix().to_4x4()
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    mesh.transform(obj.matrix_world)
    mesh.materials.clear()
    mesh.materials.append(materials["BC_" + mat])
    bpy.data.objects.remove(obj)
    done = bpy.data.objects.new(body, mesh)
    scene.collection.objects.link(done)
    groups[group].append(done)


def arc(centre_y, radius, start, end, steps):
    return [(centre_y + radius * math.cos(t), WHEEL_Z + radius * math.sin(t)) for t in (math.radians(start + (end - start) * i / steps) for i in range(steps + 1))]


SIDES = (-1, 1)
span = lambda s, a, b: (min(s * a, s * b), max(s * a, s * b))
steps = 9 if LOD else 20

# --- Body shell: nose, middle and tail, with the wheel arches between them ------------------------------------
low = lambda z: math.degrees(math.asin((z - WHEEL_Z) / ARCH))
TOP = 0.23
for end in (-1, 1):
    side = arc(WHEEL_Y, ARCH, low(-0.20), low(TOP), steps // 2)
    piece = [(1.64, TOP), (1.73, 0.13), (1.73, -0.10), (1.70, -0.20)] + side
    prism([(end * y, z) for y, z in piece], -1.0, 1.0, "Body", 0.03)
middle = arc(WHEEL_Y, ARCH, 180 - low(TOP), 180 - low(-0.33), steps // 2)
prism(middle + [(-y, z) for y, z in reversed(middle)], -1.0, 1.0, "Body", 0.03)
for s in SIDES:
    for y in (-WHEEL_Y, WHEEL_Y):  # wings: the body's own metal over each wheel
        prism(arc(y, ARCH + 0.075, 30, 150, steps) + arc(y, ARCH, 150, 30, steps), s * 0.78, s * 1.0, "Body", 0.02)
box((-0.60, 0.60), (-1.66, 1.66), (-0.36, 0.20), "Dark")  # what shows through the arches
box((-0.94, 0.94), (-0.54, 0.54), (-0.37, -0.30), "Dark", 0.02)

for s in SIDES:
    for y in (-WHEEL_Y, WHEEL_Y):
        flare = arc(y, ARCH + 0.085, -4, 184, steps) + arc(y, ARCH - 0.005, 184, -4, steps)
        prism(flare, s * 0.93, s * 1.085, "Dark", 0.018, segments=1)
        if not LOD:
            for a in (25, 60, 90, 120, 155):  # flare bolts
                p = math.radians(a)
                disc((s * 1.083, y + (ARCH + 0.042) * math.cos(p), WHEEL_Z + (ARCH + 0.042) * math.sin(p)), 0.016, 0.01, "x", "Hub", s, 8, 0.004)
    # Sill with a coloured step, and a mud flap behind each wheel
    box(span(s, 0.94, 1.07), (-0.57, 0.57), (-0.385, -0.255), "Dark", 0.025)
    box(span(s, 1.02, 1.08), (-0.45, 0.45), (-0.335, -0.295), "Stripe", 0.008)
    for y in (-0.555, 1.665):
        box(span(s, 0.86, 1.14), (y - 0.014, y + 0.014), (-0.50, -0.20), "Dark", 0.008, ("X", 6))
        if not LOD:
            box(span(s, 0.93, 1.07), (y + 0.008, y + 0.022), (-0.46, -0.40), "Trim", 0.004, ("X", 6))
    # Door: a dark gap round a raised panel, then handle, number and rub strip
    box(span(s, 0.98, 1.004), (-0.50, 0.50), (-0.225, 0.205), "Dark", 0.002)
    box(span(s, 0.98, 1.016), (-0.486, 0.486), (-0.212, 0.192), "Body", 0.014)
    if not LOD:
        box(span(s, 1.0, 1.05), (0.28, 0.43), (0.105, 0.14), "Dark", 0.012)
        box(span(s, 1.0, 1.022), (0.26, 0.45), (0.085, 0.16), "Dark", 0.006)
        box(span(s, 1.0, 1.028), (-0.47, 0.47), (-0.195, -0.165), "Trim", 0.006)
        disc((s * 0.99, -0.06, 0.02), 0.165, 0.034, "x", "Trim", s, 28, 0.006)
        disc((s * 1.02, -0.06, 0.02), 0.145, 0.006, "x", "Stripe", s, 28, 0.002)
        disc((s * 1.022, -0.06, 0.02), 0.13, 0.006, "x", "Trim", s, 28, 0.002)
        text("7", (s * 1.03, -0.06, 0.018), 0.25, "left" if s > 0 else "right")
    else:
        disc((s * 0.99, -0.06, 0.02), 0.165, 0.034, "x", "Trim", s, 20, 0.006)
    # Mirror on its arm
    box(span(s, 0.76, 0.94), (-0.50, -0.44), (0.41, 0.45), "Dark", 0.01)
    box(span(s, 0.88, 1.07), (-0.54, -0.42), (0.41, 0.55), "Body", 0.03)
    box(span(s, 0.90, 1.05), (-0.424, -0.412), (0.43, 0.53), "Hub", 0.004)

# --- Bonnet -------------------------------------------------------------------------------------------------
top = lambda y: 0.36 + (y + 1.5) * 0.06  # the bonnet rises gently towards the windscreen
prism([(-1.66, 0.20), (-1.66, 0.28), (-1.60, 0.335), (-1.5, 0.36), (-0.52, top(-0.52)), (-0.52, 0.20)], -0.83, 0.83, "Body", 0.04)
prism([(-1.595, 0.32), (-1.595, 0.349), (-1.5, 0.374), (-0.62, top(-0.62) + 0.014), (-0.62, 0.32)], -0.16, 0.16, "Stripe", 0.004)
for s in SIDES:
    prism([(-1.595, 0.32), (-1.595, 0.348), (-1.5, 0.372), (-0.62, top(-0.62) + 0.012), (-0.62, 0.32)], s * 0.19, s * 0.215, "Trim")
prism([(-1.16, 0.34), (-1.18, 0.48), (-1.12, 0.52), (-0.74, 0.47), (-0.66, 0.40), (-0.66, 0.34)], -0.27, 0.27, "Body", 0.03)
box((-0.215, 0.215), (-1.192, -1.15), (0.405, 0.485), "Dark", 0.006)
if not LOD:
    box((-0.215, 0.215), (-1.198, -1.17), (0.438, 0.452), "Hub", 0.004)
    for s in SIDES:
        for i in range(4):  # vents
            y = -1.16 + i * 0.12
            box(span(s, 0.42, 0.72), (y, y + 0.065), (top(y) - 0.03, top(y) + 0.016), "Dark", 0.008, ("X", 14))
        disc((s * 0.74, -1.46, top(-1.46) - 0.006), 0.028, 0.018, "z", "Hub", 1, 12, 0.005)

# --- Cabin: glass inside a frame ----------------------------------------------------------------------------
prism([(-0.70, 0.20), (-0.70, 0.36), (-0.66, 0.41), (0.96, 0.41), (1.0, 0.36), (1.0, 0.20)], -0.82, 0.82, "Trim", 0.03)
prism([(-0.625, 0.38), (-0.485, 0.87), (0.845, 0.87), (0.93, 0.38)], -0.745, 0.745, "Glass", 0.01)
prism([(-0.53, 0.84), (-0.50, 0.90), (-0.42, 0.945), (0.80, 0.945), (0.88, 0.90), (0.90, 0.84)], -0.80, 0.80, "Trim", 0.035)
for s in SIDES:
    x = (s * 0.685, s * 0.79)
    prism([(-0.68, 0.39), (-0.57, 0.39), (-0.43, 0.87), (-0.54, 0.87)], *x, "Trim", 0.012)
    prism([(0.10, 0.39), (0.20, 0.39), (0.20, 0.87), (0.10, 0.87)], s * 0.72, s * 0.785, "Trim", 0.01)
    prism([(0.80, 0.39), (0.97, 0.39), (0.89, 0.87), (0.74, 0.87)], *x, "Trim", 0.012)
    if not LOD:
        box(span(s, 0.74, 0.76), (-0.56, 0.88), (0.405, 0.425), "Dark", 0.004)  # window seal
        # Wiper, lying along the sloping glass
        box(span(s, 0.05, 0.60), (-0.628, -0.612), (0.452, 0.466), "Dark", 0.003, ("Y", s * -8))
        box(span(s, 0.28, 0.32), (-0.665, -0.60), (0.415, 0.46), "Dark", 0.006)
        for i in range(3):  # side louvres on the rear pillar
            box(span(s, 0.78, 0.797), (0.815, 0.895), (0.50 + i * 0.07, 0.525 + i * 0.07), "Dark", 0.004, ("X", -12))
        for i in range(4):  # rear window heater lines
            z = 0.49 + i * 0.085
            y = 0.93 - (z - 0.38) * 0.173
            if s > 0:
                box((-0.60, 0.60), (y - 0.002, y + 0.004), (z, z + 0.006), "Stripe")
prism([(-0.47, 0.91), (-0.44, 0.945), (-0.41, 0.958), (0.79, 0.958), (0.85, 0.925), (0.80, 0.90)], -0.16, 0.16, "Stripe", 0.004)
for x in (-0.38, 0.38):
    for y in (-0.16, 0.54):
        disc((x, y, 0.93), 0.17, 0.135, "z", "Trim", 1, 32, 0.022)
        if not LOD:
            lathe([(0.12, 0), (0.12, 0.007), (0.105, 0.007), (0.105, 0)], (x, y, 1.062), "z", "Trim", 28)
if not LOD:
    lathe([(0, 0), (0.028, 0), (0.02, 0.03), (0.007, 0.05), (0.004, 0.36), (0, 0.36)], (-0.66, 0.74, 0.935), "z", "Dark", 10)
    lathe([(0, -0.022), (0.016, -0.015), (0.022, 0), (0.016, 0.015), (0, 0.022)], (-0.66, 0.74, 1.30), "z", "Taillight", 12)
    prism([(0.02, 0.94), (0.0, 1.0), (0.05, 1.015), (0.28, 0.955), (0.28, 0.94)], -0.10, 0.10, "Body", 0.01)  # roof vent
    box((-0.075, 0.075), (-0.004, 0.012), (0.964, 0.994), "Dark", 0.003)

# --- Face ---------------------------------------------------------------------------------------------------
box((-0.90, 0.90), (-1.748, -1.70), (-0.045, 0.20), "Dark", 0.02)
for i in range(3):
    box((-0.40, 0.40), (-1.764, -1.735), (0.0 + i * 0.06, 0.026 + i * 0.06), "Hub", 0.006)
for s in SIDES:
    box(span(s, 0.44, 0.80), (-1.772, -1.72), (-0.012, 0.172), "Hub", 0.016)
    box(span(s, 0.465, 0.685), (-1.782, -1.74), (0.012, 0.148), "Headlight", 0.016)
    box(span(s, 0.705, 0.778), (-1.782, -1.74), (0.012, 0.148), "Stripe", 0.01)
    # Rally lamps on the bumper
    lathe([(0, 0), (0.07, 0.0), (0.112, 0.06), (0.118, 0.10), (0.106, 0.108), (0.098, 0.092), (0, 0.092)], (s * 0.26, -1.80, 0.06), "y", "Dark", 28, flip=-1)
    lathe([(0.099, 0.088), (0.085, 0.104), (0.05, 0.113), (0, 0.116)], (s * 0.26, -1.80, 0.06), "y", "Headlight", 28, flip=-1)
    if not LOD:
        box(span(s, 0.245, 0.275), (-1.85, -1.82), (-0.09, -0.04), "Hub", 0.004)
prism([(-1.66, -0.30), (-1.80, -0.29), (-1.86, -0.24), (-1.86, -0.13), (-1.81, -0.075), (-1.66, -0.07)], -1.03, 1.03, "Trim", 0.03)
box((-0.50, 0.50), (-1.872, -1.80), (-0.225, -0.135), "Dark", 0.015)
prism([(-1.82, -0.30), (-1.84, -0.28), (-1.62, -0.40), (-1.55, -0.40), (-1.55, -0.37)], -0.52, 0.52, "Hub", 0.008)
if not LOD:
    for x in (-0.36, -0.18, 0.0, 0.18, 0.36):
        box((x - 0.012, x + 0.012), (-1.882, -1.85), (-0.215, -0.145), "Hub", 0.004)
    for s in SIDES:
        disc((s * 0.82, -1.852, -0.185), 0.062, 0.016, "y", "Dark", -1, 20, 0.004)
        disc((s * 0.82, -1.86, -0.185), 0.048, 0.016, "y", "Stripe", -1, 20, 0.004)
    lathe([(0.032, -0.014), (0.058, -0.014), (0.058, 0.014), (0.032, 0.014), (0.032, -0.014)], (0.62, -1.885, -0.185), "x", "Taillight", 18)

# --- Tail ---------------------------------------------------------------------------------------------------
prism([(0.97, 0.20), (0.97, 0.40), (1.50, 0.395), (1.62, 0.36), (1.66, 0.30), (1.66, 0.20)], -0.83, 0.83, "Body", 0.04)
prism([(1.02, 0.32), (1.02, 0.414), (1.50, 0.409), (1.60, 0.378), (1.60, 0.32)], -0.16, 0.16, "Stripe", 0.004)
box((-0.90, 0.90), (1.70, 1.748), (-0.045, 0.20), "Dark", 0.02)
for s in SIDES:
    prism([(1.02, 0.32), (1.02, 0.412), (1.50, 0.407), (1.60, 0.376), (1.60, 0.32)], s * 0.19, s * 0.215, "Trim")
    box(span(s, 0.46, 0.84), (1.72, 1.765), (-0.012, 0.172), "Hub", 0.014)
    box(span(s, 0.48, 0.695), (1.74, 1.778), (0.008, 0.152), "Taillight", 0.014)
    box(span(s, 0.715, 0.82), (1.74, 1.778), (0.086, 0.152), "Stripe", 0.01)
    box(span(s, 0.715, 0.82), (1.74, 1.778), (0.008, 0.074), "Trim", 0.01)
    # Wing posts, braced
    prism([(1.36, 0.36), (1.52, 0.36), (1.60, 0.79), (1.46, 0.79)], s * 0.655, s * 0.715, "Trim", 0.01)
box((-0.27, 0.27), (1.742, 1.764), (0.0, 0.155), "Trim", 0.01)
text("BRICK 7", (0, 1.767, 0.076), 0.105, "back")
prism([(1.66, -0.30), (1.80, -0.29), (1.86, -0.24), (1.86, -0.13), (1.81, -0.075), (1.66, -0.07)], -1.03, 1.03, "Trim", 0.03)
box((-0.50, 0.50), (1.80, 1.872), (-0.225, -0.135), "Dark", 0.015)
wing = [(1.30, 0.772), (1.33, 0.80), (1.42, 0.822), (1.56, 0.838), (1.685, 0.862), (1.69, 0.846), (1.56, 0.80), (1.42, 0.775), (1.33, 0.762)]
prism(wing, -0.94, 0.94, "Body", 0.005)
prism([(1.645, 0.85), (1.69, 0.90), (1.70, 0.895), (1.69, 0.845)], -0.94, 0.94, "Stripe", 0.003)
for s in SIDES:
    prism([(1.26, 0.70), (1.24, 0.80), (1.34, 0.885), (1.70, 0.93), (1.73, 0.88), (1.71, 0.72), (1.62, 0.68)], s * 0.935, s * 0.965, "Trim", 0.008)
    if not LOD:
        prism([(1.30, 0.75), (1.30, 0.775), (1.66, 0.79), (1.66, 0.765)], s * 0.962, s * 0.969, "Stripe")
    # Twin exhausts
    for x in (0.30, 0.44):
        lathe([(0.038, -0.10), (0.052, -0.10), (0.052, 0.06), (0.046, 0.068), (0.038, 0.06), (0.038, -0.02)], (s * x, 1.83, -0.315), "y", "Hub", 20)
        disc((s * x, 1.80, -0.315), 0.04, 0.01, "y", "Dark", 1, 14, 0.002)
if not LOD:
    for x in (-0.18, -0.09, 0.0, 0.09, 0.18):
        prism([(1.60, -0.40), (1.60, -0.28), (1.83, -0.28), (1.86, -0.36)], x - 0.011, x + 0.011, "Dark", 0.004)

# --- Wheels: one left and one right; front and rear share the mesh ----------------------------------------------
for name, sx in (("Left", 1), ("Right", -1)):
    group = name
    groups[group] = []
    c = (0, 0, 0)  # built round its own centre, outside towards sx
    lathe([(0.275, -0.15), (0.31, -0.175), (0.395, -0.18), (0.43, -0.155), (0.436, -0.10), (0.436, 0.10), (0.43, 0.155), (0.395, 0.18), (0.31, 0.175), (0.275, 0.15)], c, "x", "Tyre", 32, flip=sx)
    for i in range(14 if LOD else 26):  # tread blocks, staggered
        for row, (a, b) in enumerate(((-0.168, -0.062), (-0.05, 0.05), (0.062, 0.168))):
            angle = 360 * (i + (0.5 if row == 1 else 0)) / (14 if LOD else 26)
            bm = bmesh.new()
            turn = Matrix.Rotation(math.radians(angle), 4, "X")
            bmesh.ops.create_cube(bm, size=1, matrix=turn @ Matrix.Translation(((a + b) / 2, 0, 0.434)) @ Matrix.Diagonal((b - a, 0.15 if LOD else 0.07, 0.032, 1)))
            add(bm, "Tyre")
    if not LOD:
        lathe([(0.345, 0.17), (0.345, 0.184), (0.362, 0.184), (0.362, 0.17)], c, "x", "Trim", 32, flip=sx)
    # Rim: lip, dish, brake disc behind the spokes
    lathe([(0.285, -0.14), (0.285, 0.15), (0.272, 0.162), (0.252, 0.152), (0.245, 0.09), (0.235, -0.12)], c, "x", "Hub", 28, flip=sx)
    lathe([(0.25, -0.08), (0.25, 0.0), (0, 0.0)], c, "x", "Dark", 24, flip=sx)
    if not LOD:
        lathe([(0.205, 0.0), (0.205, 0.018), (0.10, 0.018)], c, "x", "Hub", 28, flip=sx)
    for i in range(5):
        turn = math.radians(72 * i)
        outline = [(-0.032, 0.05), (0.032, 0.05), (0.055, 0.258), (-0.055, 0.258)]
        spoke = [(p * math.cos(turn) - q * math.sin(turn), p * math.sin(turn) + q * math.cos(turn)) for p, q in outline]
        prism(spoke, sx * 0.065, sx * 0.135, "Trim", 0.012, segments=1)
        if not LOD:
            b = turn + math.radians(36)
            disc((sx * 0.125, -0.062 * math.sin(b), 0.062 * math.cos(b)), 0.012, 0.018, "x", "Hub", sx, 8, 0.004)
    disc((sx * 0.06, 0, 0), 0.085, 0.085, "x", "Trim", sx, 24, 0.012)
    disc((sx * 0.14, 0, 0), 0.04, 0.02, "x", "Stripe", sx, 16, 0.008)

# --- Join: one mesh for the body and one per wheel keeps the number of draws low -------------------------------
root = bpy.data.objects.new("BrickCar", None)
scene.collection.objects.link(root)
# Each wheel spins and steers on its own node, so the node only carries a position.
NODES = {
    "Body": [(None, (0, 0, 0))],
    "Left": [("WheelFL", (1.02, -WHEEL_Y, WHEEL_Z)), ("WheelRL", (1.02, WHEEL_Y, WHEEL_Z))],
    "Right": [("WheelFR", (-1.02, -WHEEL_Y, WHEEL_Z)), ("WheelRR", (-1.02, WHEEL_Y, WHEEL_Z))],
}
triangles = 0
for name, parts in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    mesh = bpy.context.object
    mesh.name = mesh.data.name = name
    triangles += sum(len(p.vertices) - 2 for p in mesh.data.polygons) * len(NODES[name])
    for i, (label, place) in enumerate(NODES[name]):
        shown = mesh
        if i:
            shown = bpy.data.objects.new(name, mesh.data)
            scene.collection.objects.link(shown)
        shown.parent = root
        if label:
            node = bpy.data.objects.new(label, None)
            scene.collection.objects.link(node)
            node.parent, node.location = root, place
            shown.parent = node
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
print(f"CAR {'lod' if LOD else 'full'}: {triangles} triangles -> {OUT}")

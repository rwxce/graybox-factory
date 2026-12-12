# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Build the pilot with Blender --background --factory-startup --python tools/pilot.py."""
import bpy
from pathlib import Path
from math import radians
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[1] / 'public' / 'pilot.glb'


def paint(name, color, rough=.42, metal=.05, light=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes['Principled BSDF']
    rgba = [pow(c / 255, 2.2) for c in bytes.fromhex(color)] + [1]
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if light:
        shader.inputs['Emission Color'].default_value = rgba
        shader.inputs['Emission Strength'].default_value = light
    return m


orange = paint('Tangerine', 'ce4928', .3, .09, .12)
gold = paint('Safety stripe', 'ffb53b', .32)
pearl = paint('Porcelain', 'c9c6bb', .28, .12, .08)
rubber = paint('Graphite', '202637', .6)
steel = paint('Titanium', '596986', .27, .45)
glass = paint('Obsidian', '081219', .18, .24, .12)
aqua = paint('Electroluminescence', '91fff1', .25, 0, 2)
shine = paint('Sky', '719fc5', .27, 0, .35)


def vec(x, y, z):
    return Vector((x, -z, y))


def group(name, y):
    ob = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(ob)
    ob.location.z = y
    return ob


def piece(mat, x, y, z, w, h, d, radius=None, tilt=0):
    if radius is None:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14)
    else:
        bpy.ops.mesh.primitive_cube_add()
    obj = bpy.context.object
    obj.dimensions = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if radius:
        mod = obj.modifiers.new('Round', 'BEVEL')
        mod.width = radius
        mod.segments = 4
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    if radius:
        mod = obj.modifiers.new('Normals', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.materials.append(mat)
    obj.parent = pivot
    obj.location = vec(x, y, z) - pivot.location
    obj.rotation_euler.x = radians(tilt)


# EVA pressure garment, articulated at the hips, knees, elbows and shoulders.
pivot = group('Suit', .88)
piece(rubber, 0,1.10,0,.345,.57,.25,.115)
piece(orange, 0,1.33,0,.432,.33,.29,.118)
piece(rubber, 0,.914,0,.375,.235,.268,.096)
piece(steel, 0,.996,0,.363,.075,.287,.024)
piece(gold, 0,.996,.154,.104,.047,.02,.005)
for i in range(3):
    piece(steel,0,1.071+.05*i,.114,.213,.036,.053,.012)
piece(rubber,0,1.495,0,.325,.125,.303,.054)
piece(pearl,0,1.521,0,.306,.054,.286,.026)
piece(rubber,0,1.322,.15,.265,.182,.042,.016)
piece(steel,0,1.326,.173,.224,.141,.02,.009)
piece(aqua,-.024,1.346,.187,.134,.019,.012,.004)
piece(gold,.071,1.346,.187,.031,.019,.012,.004)
for s in (-1,1):
    piece(pearl,.172*s,1.36,.108,.053,.182,.059,.022)
    piece(steel,.187*s,.98,-.027,.073,.14,.18,.018)
    piece(rubber,.155*s,1.289,-.157,.068,.37,.09,.024)
piece(rubber,0,1.264,-.175,.345,.477,.152,.036)
piece(steel,0,1.28,-.238,.28,.356,.092,.032)
piece(rubber,0,1.293,-.286,.202,.263,.02,.008)
for i in range(5):
    piece(aqua if i<4 else gold,0,1.382-i*.046,-.301,.116,.018,.012,.003)

pivot = group('Helmet',1.694)
piece(pearl,0,1.69,0,.364,.396,.384)
piece(orange,0,1.744,-.036,.084,.307,.33,.039)
piece(rubber,0,1.702,.042,.373,.296,.351)
piece(glass,0,1.719,.105,.347,.216,.281)
piece(shine,0,1.777,.221,.147,.009,.012,.003,tilt=-30)
piece(aqua,0,1.722,.244,.118,.008,.006,.003)
piece(steel,0,1.578,.137,.164,.073,.085,.025)
for s in (-1,1):
    piece(rubber,s*.177,1.69,0,.052,.175,.157,.025)
    piece(orange,s*.197,1.69,0,.039,.127,.116,.018)
    piece(aqua,s*.218,1.715,.01,.011,.036,.036)
    piece(steel,s*.108,1.603,.138,.049,.072,.054,.023)
piece(steel,-.18,1.786,-.045,.021,.063,.078,.01)
piece(aqua,-.18,1.787,-.003,.018,.032,.01,.005)

for s, side in ((-1,'Left'),(1,'Right')):
    x = s*.263
    pivot = group('Arm'+side,1.416)
    pivot.location.x=x
    piece(rubber,x,1.267,0,.128,.362,.151,.062)
    piece(pearl,x,1.403,0,.169,.174,.198,.071)
    piece(orange,x,1.329,0,.155,.066,.171,.025)
    piece(gold,x,1.28,0,.133,.019,.156,.008)
    pivot = group('Elbow'+side,1.105)
    pivot.location.x=x
    piece(rubber,x,1.105,0,.132,.131,.15)
    piece(orange,x,.95,0,.132,.256,.154,.051)
    piece(steel,x,.844,0,.133,.054,.158,.016)
    piece(rubber,x,.749,.018,.115,.173,.147,.046)
    piece(pearl,x+.047*s,.77,.007,.039,.092,.102,.018)
    piece(rubber,x-.039*s,.76,.091,.063,.11,.057)
    x = s*.103
    pivot = group('Leg'+side,.882)
    pivot.location.x=x
    piece(rubber,x,.708,0,.167,.46,.217,.078)
    piece(orange,x+s*.065,.721,.006,.065,.247,.185,.032)
    piece(steel,x,.601,0,.178,.047,.218,.019)
    pivot = group('Knee'+side,.467)
    pivot.location.x=x
    piece(rubber,x,.458,0,.158,.181,.186)
    piece(steel,x,.461,.086,.144,.143,.078,.03)
    piece(orange,x,.294,0,.148,.299,.178,.065)
    piece(pearl,x,.212,.004,.161,.05,.191,.021)
    piece(rubber,x,.11,.038,.171,.178,.281,.054)
    piece(steel,x,.034,.045,.18,.068,.296,.021)
    piece(gold,x,.098,.173,.116,.023,.012,.005)

# Merge each rigid assembly, keeping the joints independently addressable.
for joint in [o for o in bpy.context.scene.objects if o.type == 'EMPTY']:
    bpy.ops.object.select_all(action='DESELECT')
    for child in joint.children:
        child.select_set(True)
        bpy.context.view_layer.objects.active = child
    bpy.ops.object.join()
    bpy.context.object.name = joint.name + 'Mesh'

bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True)

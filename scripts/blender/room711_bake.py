# Bake Room 711's light (direct + bounced, no colour) into lightmaps for the website's three.js room.
# The geometry and lights mirror src/website/room3dScene.ts. three.js is y-up; Blender is z-up:
# a three.js point (x, y, z) is Blender (x, -z, y). Every quad gets the UVs three.js's PlaneGeometry
# would give it, so each baked image drops straight onto the matching three.js mesh as its lightMap.
import bpy, math, sys, os, numpy as np
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join('build', 'blender', 'room711')
SAMPLES = int(os.environ.get('SAMPLES', '96'))
os.makedirs(OUT, exist_ok=True)
W, D, H = 30.0, 44.0, 13.0
MONA_Z, MONA_CY = 5.75, 1.6
CANA_Z = -D / 2 + 0.06

def B(p):  # three.js -> Blender
    x, y, z = p; return (x, -z, y)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = False
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.025, 0.04, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 1.0

def material(name, rgb, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']; bsdf.inputs['Base Color'].default_value = (*rgb, 1); bsdf.inputs['Roughness'].default_value = 0.9
    return m

WALL = material('wall', (0.06, 0.1, 0.22))     # midnight blue, as in the scene (#203560 is ~0.016/0.035/0.117 linear; a little brighter for bounce)
FLOOR = material('floor', (0.16, 0.08, 0.05))  # parquet
CANVAS = material('picture', (0.35, 0.3, 0.25))

def quad(name, corners, uvs, mat, bake_px=None):
    """corners/uvs in order a,b,c,d (three.js coordinates), returns the object."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([B(c) for c in corners], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='UVMap')
    for li, loop in enumerate(me.loops): me.uv_layers[0].data[li].uv = uvs[loop.vertex_index]
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob)
    if bake_px:
        img = bpy.data.images.new(name + '_lm', *bake_px, float_buffer=True)
        m2 = mat.copy(); me.materials[0] = m2
        n = m2.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m2.node_tree.nodes.active = n
        ob['img'] = img.name
    return ob

def box(name, centre, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(centre))
    ob = bpy.context.active_object; ob.name = name
    sx, sy, sz = size; ob.scale = (sx, sz, sy)
    ob.data.materials.append(mat); return ob

hw, hd = W / 2, D / 2
# Floor: PlaneGeometry(W, D) rotated -90° about x. u = (x + W/2)/W, v = (-z + D/2)/D. Normal must face up.
floor = quad('floor', [(-hw, 0, hd), (hw, 0, hd), (hw, 0, -hd), (-hw, 0, -hd)], [(0, 0), (1, 0), (1, 1), (0, 1)], FLOOR, (768, 1024))
# Walls (normals into the room). back z=-D/2 (the Cana's wall): u = (x+W/2)/W.
back = quad('wall_back', [(-hw, 0, -hd), (hw, 0, -hd), (hw, H, -hd), (-hw, H, -hd)], [(0, 0), (1, 0), (1, 1), (0, 1)], WALL, (1024, 448))
# front z=+D/2, rotated π: u = (-x + W/2)/W.
front = quad('wall_front', [(hw, 0, hd), (-hw, 0, hd), (-hw, H, hd), (hw, H, hd)], [(0, 0), (1, 0), (1, 1), (0, 1)], WALL, (1024, 448))
# left x=-W/2, rotated +π/2: u = (-z + D/2)/D.
left = quad('wall_left', [(-hw, 0, hd), (-hw, 0, -hd), (-hw, H, -hd), (-hw, H, hd)], [(0, 0), (1, 0), (1, 1), (0, 1)], WALL, (1024, 320))
# right x=+W/2, rotated -π/2: u = (z + D/2)/D.
right = quad('wall_right', [(hw, 0, -hd), (hw, 0, hd), (hw, H, hd), (hw, H, -hd)], [(0, 0), (1, 0), (1, 1), (0, 1)], WALL, (1024, 320))
for ob in (floor, back, front, left, right):
    ob.data.update(); ob.data.calc_normals_split() if hasattr(ob.data, 'calc_normals_split') else None

# Occluders and bounce surfaces: the Mona Lisa's free-standing wall, the Cana, the ceiling coves.
box('partition', (0, 2.2, MONA_Z + 0.27), (7.5, 4.4, 0.5), WALL)
box('cana', (0, 1.3 + 6.77 / 2, CANA_Z + 0.03), (9.94 + 0.84, 6.77 + 0.84, 0.06), CANVAS)
cove = material('cove', (0.03, 0.04, 0.07))
sw, sd = W * 0.7, D * 0.78
box('cove_l', (-(sw + (W - sw) / 2) / 2 - 0.0, H + 0.05, 0), ((W - sw) / 2, 0.1, D), cove)
box('cove_r', ((sw + (W - sw) / 2) / 2, H + 0.05, 0), ((W - sw) / 2, 0.1, D), cove)

def spot(name, pos, target, power, size, blend, color=(1.0, 0.89, 0.72)):
    d = bpy.data.lights.new(name, 'SPOT'); d.energy = power; d.spot_size = size; d.spot_blend = blend; d.color = color
    d.shadow_soft_size = 0.35
    ob = bpy.data.objects.new(name, d); scene.collection.objects.link(ob); ob.location = B(pos)
    direction = Vector(B(target)) - Vector(B(pos)); ob.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return ob

# Warm picture lights on the two masterpieces (positions from room3dScene.ts), and the side washes.
for sx in (-4, 4): spot('cana_' + str(sx), (sx, 11, -12), (sx / 2, 4.6, CANA_Z), 16000, 0.84 * 1.2, 0.55)
spot('mona', (0, 5, MONA_Z - 4.5), (0, MONA_CY, MONA_Z), 1500, 0.32 * 1.3, 0.5)
spot('wash_l', (-6, 11, 6), (-hw, 3, -2), 3500, 2.0, 0.8, (0.62, 0.74, 1.0))
spot('wash_r', (6, 11, 6), (hw, 3, -2), 4200, 2.0, 0.8)
spot('wash_c', (0, 12, 10), (0, 2, -12), 3000, 2.2, 0.8)
# The glass roof: a soft cool skylight over the middle of the room.
sky = bpy.data.lights.new('skylight', 'AREA'); sky.shape = 'RECTANGLE'; sky.size = sw; sky.size_y = sd
sky.energy = 8000; sky.color = (0.72, 0.82, 1.0)
so = bpy.data.objects.new('skylight', sky); scene.collection.objects.link(so); so.location = B((0, H - 0.05, 0))  # faces -Z (down) by default

scene.cycles.bake_type = 'DIFFUSE'
scene.render.bake.use_pass_direct = True; scene.render.bake.use_pass_indirect = True; scene.render.bake.use_pass_color = False
scene.render.bake.margin = 6
stats = {}
for ob in (floor, back, front, left, right):
    for o in scene.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='DIFFUSE')
    img = bpy.data.images[ob['img']]
    px = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)[..., :3]
    np.save(f'{OUT}/{ob.name}.npy', px)
    stats[ob.name] = (float(px.mean()), float(np.percentile(px, 99.5)))
    print('baked', ob.name, img.size[:], 'mean %.3f p99.5 %.3f' % stats[ob.name], flush=True)

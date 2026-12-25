# The Grande Galerie reconstruction: geometry, UVs and baked light, exported as GLB for three.js.
# Simplified from the Louvre's description: nine bays separated by columns supporting arches, with
# skylights in the vault (Percier and Fontaine, 1805–1810). Three bays are modelled here (rooms 710, 712, 716).
# three.js is y-up (gallery along -z); Blender is z-up: three (x, y, z) == Blender (x, -z, y).
import bpy, bmesh, math, os, sys, numpy as np
from mathutils import Vector, Matrix
OUT = sys.argv[sys.argv.index('--') + 1]; os.makedirs(OUT, exist_ok=True)
SAMPLES = int(os.environ.get('SAMPLES', '64'))
W, HW, RISE = 11.0, 7.5, 3.6           # width, wall height, vault rise (apex 11.1 m)
BAY, NB = 30.0, 3
L = BAY * NB + 6.0                     # three bays and a little beyond the last screen
SCREENS = [-BAY * (i + 1) for i in range(NB - 1)]   # bay boundaries (three z)
SKY_EVERY, SKY_LEN, SKY_W = 6.0, 3.0, 3.4

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.62, 0.75, 1); world.node_tree.nodes['Background'].inputs[1].default_value = 0.25

def mat(name, rgb, rough=0.8, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
# Light only: every surface bakes as the same neutral grey, so no colour bounces into the lightmaps
# (the colours come from the textures in three.js). The skylights are the gallery's daylight.
NEUTRAL = os.environ.get('NEUTRAL', '1') == '1'
M = {k: mat(k, (0.6, 0.6, 0.6) if NEUTRAL and k not in ('Glass', 'Doorway', 'Gilt') else c, r, mt) for k, c, r, mt in [
    ('Floor', (0.30, 0.17, 0.08), 0.4, 0), ('Wall', (0.50, 0.46, 0.40), 0.85, 0), ('Vault', (0.62, 0.58, 0.52), 0.85, 0),
    ('Marble', (0.80, 0.79, 0.76), 0.2, 0), ('Dado', (0.30, 0.27, 0.24), 0.5, 0), ('Gilt', (0.9, 0.7, 0.35), 0.3, 1.0),
    ('Bench', (0.25, 0.06, 0.06), 0.7, 0), ('Glass', (1, 1, 1), 0.1, 0), ('Doorway', (0.9, 0.7, 0.45), 0.8, 0)]}
def T(x, y, z): return Vector((x, -z, y))   # three -> Blender

objs = []
def new_obj(name, bm, material):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(M[material])
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); objs.append(ob); return ob

def box(name, c, s, material):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=Vector((s[0], s[2], s[1])), verts=bm.verts); bmesh.ops.translate(bm, vec=T(*c), verts=bm.verts)
    return new_obj(name, bm, material)

def vault_y(x):  # elliptical barrel vault profile
    t = min(1.0, abs(x) / (W / 2)); return HW + RISE * math.sqrt(max(0.0, 1 - t * t))

# Floor and walls.
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
bmesh.ops.scale(bm, vec=Vector((W, L, 1)), verts=bm.verts); bmesh.ops.translate(bm, vec=T(0, 0, -L / 2 + 3), verts=bm.verts)
new_obj('floor', bm, 'Floor')
for side in (-1, 1):
    bm = bmesh.new()
    vs = [bm.verts.new(T(side * W / 2, y, z)) for (y, z) in [(0, 3), (0, -L + 3), (HW, -L + 3), (HW, 3)]]
    f = bm.faces.new(vs if side > 0 else vs[::-1]); new_obj(f'wall_{"r" if side > 0 else "l"}', bm, 'Wall')
    box(f'dado_{side}', (side * (W / 2 - 0.03), 0.45, -L / 2 + 3), (0.06, 0.9, L), 'Dado')
    prof = [(0, -0.55), (0.06, -0.55), (0.06, -0.45), (0.12, -0.40), (0.14, -0.28), (0.24, -0.20), (0.26, -0.10), (0.42, -0.04), (0.46, 0.0), (0, 0.0)]
    bm = bmesh.new(); rings = []
    for zz in (3.0, -L + 3):
        rings.append([bm.verts.new(T(side * (W / 2 - d), HW + y, zz)) for d, y in prof])
    for i in range(len(prof) - 1):
        q = (rings[0][i], rings[0][i + 1], rings[1][i + 1], rings[1][i])
        bm.faces.new(q if side > 0 else q[::-1])
    co = new_obj(f'cornice_{side}', bm, 'Gilt')
# End walls (behind the entrance and beyond the last bay).
for z, name in [(3, 'end_near'), (-L + 3, 'end_far')]:
    bm = bmesh.new(); pts = [(-W / 2, 0)] + [(x, vault_y(x)) for x in np.linspace(-W / 2, W / 2, 24)] + [(W / 2, 0)]
    vs = [bm.verts.new(T(x, y, z)) for x, y in pts]; f = bm.faces.new(vs if z < 0 else vs[::-1]); new_obj(name, bm, 'Vault')

# The vault, with rectangular skylight openings along the crown.
SEG = 28
xs = np.linspace(-W / 2, W / 2, SEG + 1)
zs_breaks = [3.0]
sky_z = []
z = -3.0
while z - SKY_LEN > -L + 4:
    if all(abs(z - SKY_LEN / 2 - s) > 4 for s in SCREENS): sky_z.append(z)
    z -= SKY_EVERY
for z0 in sky_z: zs_breaks += [z0, z0 - SKY_LEN]
zs_breaks += [-L + 3]; zs_breaks = sorted(set(zs_breaks), reverse=True)
bm = bmesh.new()
for i in range(len(zs_breaks) - 1):
    za, zb = zs_breaks[i], zs_breaks[i + 1]
    is_sky = any(abs(za - z0) < 1e-6 for z0 in sky_z)
    for j in range(SEG):
        xa, xb = xs[j], xs[j + 1]
        if is_sky and abs((xa + xb) / 2) < SKY_W / 2: continue
        v = [bm.verts.new(T(xa, vault_y(xa), za)), bm.verts.new(T(xb, vault_y(xb), za)), bm.verts.new(T(xb, vault_y(xb), zb)), bm.verts.new(T(xa, vault_y(xa), zb))]
        bm.faces.new(v[::-1])
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
new_obj('vault', bm, 'Vault')
# Skylight glazing just above each opening, and a gilded rib across the vault between skylights.
for k, z0 in enumerate(sky_z):
    box(f'glass_{k}', (0, vault_y(0) + 0.25, z0 - SKY_LEN / 2), (SKY_W + 0.2, 0.05, SKY_LEN + 0.2), 'Glass')
    # Light well walls around the opening.
    for sx in (-1, 1): box(f'well_{k}_{sx}', (sx * (SKY_W / 2 + 0.05), vault_y(SKY_W / 2) + 0.15, z0 - SKY_LEN / 2), (0.1, 0.6, SKY_LEN), 'Vault')
for k in range(len(sky_z) - 1):
    zc = (sky_z[k] - SKY_LEN + sky_z[k + 1]) / 2
    bm = bmesh.new()
    for j in range(SEG):
        xa, xb = xs[j], xs[j + 1]
        for (dz0, dz1) in [(-0.18, 0.18)]:
            v = [bm.verts.new(T(xa, vault_y(xa) - 0.12, zc + dz0)), bm.verts.new(T(xb, vault_y(xb) - 0.12, zc + dz0)), bm.verts.new(T(xb, vault_y(xb) - 0.12, zc + dz1)), bm.verts.new(T(xa, vault_y(xa) - 0.12, zc + dz1))]
            bm.faces.new(v[::-1])
    new_obj(f'rib_{k}', bm, 'Gilt')

# The bay screens: a central arch flanked by two flat-topped openings, on paired white marble columns.
def column(name, x, z):
    bm = bmesh.new()
    prof = [(0.0, 0), (0.46, 0), (0.46, 0.18), (0.40, 0.24), (0.36, 0.34), (0.34, 0.38)]   # base
    prof += [(0.33, 0.4 + k * 0.4) for k in range(11)]                                     # shaft with slight entasis below
    prof += [(0.30, 4.55), (0.34, 4.62), (0.33, 4.66)]                                       # astragal
    prof += [(0.36, 4.75), (0.42, 4.95), (0.48, 5.05), (0.52, 5.1), (0.52, 5.2), (0.0, 5.2)]  # capital bell and abacus
    geom = [bm.verts.new((r, 0, y)) for r, y in prof]
    edges = [bm.edges.new((geom[i], geom[i + 1])) for i in range(len(geom) - 1)]
    bmesh.ops.spin(bm, geom=geom + edges, cent=(0, 0, 0), axis=(0, 0, 1), steps=24, angle=2 * math.pi)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.translate(bm, vec=T(x, 0, z), verts=bm.verts)
    return new_obj(name, bm, 'Marble')
SPRING, ARCH_R, SIDE_X, THICK = 5.2, 2.6, 2.95, 1.3
for si, zs in enumerate(SCREENS):
    for sx in (-1, 1):
        for dz in (-0.42, 0.42):
            column(f'col_{si}_{sx}_{dz}', sx * SIDE_X, zs + dz)
            column(f'colw_{si}_{sx}_{dz}', sx * (W / 2 - 0.55), zs + dz)
        # Entablature over the side opening, and the solid wall above it up to the vault.
        box(f'lintel_{si}_{sx}', (sx * (SIDE_X + W / 2 - 0.55) / 2, SPRING + 0.3, zs), (W / 2 - 0.55 - SIDE_X + 1.1, 0.6, THICK), 'Marble')
    # The spandrel wall above the springing, pierced by the central arch.
    bm = bmesh.new()
    ring = [(ARCH_R * math.cos(a), SPRING + 0.6 + ARCH_R * math.sin(a)) for a in np.linspace(0, math.pi, 20)]
    outer_top = [(x, vault_y(x) - 0.05) for x in np.linspace(W / 2, -W / 2, 20)]
    poly = [(W / 2, SPRING + 0.6)] + outer_top + [(-W / 2, SPRING + 0.6)] + ring[::-1]
    for zz, rev in [(zs + THICK / 2, False), (zs - THICK / 2, True)]:
        vs = [bm.verts.new(T(x, y, zz)) for x, y in poly]; bm.faces.new(vs[::-1] if rev else vs)
    new_obj(f'spandrel_{si}', bm, 'Vault')
    # The arch's soffit band, gilded.
    bm = bmesh.new(); prev = None
    for k, (x, y) in enumerate(ring):
        a = bm.verts.new(T(x, y, zs + THICK / 2)); b = bm.verts.new(T(x, y, zs - THICK / 2))
        if prev: bm.faces.new((prev[0], prev[1], b, a))
        prev = (a, b)
    new_obj(f'soffit_{si}', bm, 'Gilt')
    box(f'imposts_{si}', (0, SPRING + 0.3, zs), (2 * SIDE_X - 0.6, 0.12, THICK + 0.1), 'Gilt')

# Benches along the centre of each bay.
for b in range(NB):
    zc = -BAY * b - BAY / 2
    cush = box(f'bench_{b}', (0, 0.4, zc), (0.95, 0.16, 4.0), 'Bench')
    bev = cush.modifiers.new('bevel', 'BEVEL'); bev.width = 0.06; bev.segments = 4
    box(f'benchbase_{b}', (0, 0.16, zc), (0.8, 0.32, 3.8), 'Dado')
# The doorway on the left wall near the end, toward the Salle des États (a simplified transition).
DOOR_Z = -L + 9
box('door_glow', (-W / 2 - 0.4, 2.6, DOOR_Z), (0.05, 5.2, 3.6), 'Doorway')
box('door_frame_t', (-W / 2 + 0.05, 5.35, DOOR_Z), (0.3, 0.3, 4.2), 'Gilt')
for dz in (-1.95, 1.95): box(f'door_frame_{dz}', (-W / 2 + 0.05, 2.6, DOOR_Z + dz), (0.3, 5.2, 0.3), 'Gilt')

for ob in objs:
    if ob.modifiers:
        bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
        ob.select_set(False)
# The shell faces inward: every face of the floor, walls, end walls, vault and ribs is turned toward the
# gallery's centre line, so it renders from inside and its light is baked from the room side.
for ob in objs:
    slab = ob.name.startswith('spandrel')
    if not slab and not any(ob.name.startswith(p) for p in ('floor', 'wall_', 'end_', 'vault', 'rib_')): continue
    bm = bmesh.new(); bm.from_mesh(ob.data)
    mid_y = sum(v.co.y for v in bm.verts) / max(1, len(bm.verts))
    for f in bm.faces:
        c = f.calc_center_median()
        want = Vector((0, 1 if c.y > mid_y else -1, 0)) if slab else Vector((0, c.y, 4.5)) - c
        if f.normal.dot(want) < 0: f.normal_flip()
    bm.to_mesh(ob.data); bm.free()

# Box-mapped UVs in metres (UV0) for tiling textures; a unique lightmap UV (UV1).
for ob in objs:
    me = ob.data
    for nm in ('UVMap', 'Lightmap'):
        if nm not in me.uv_layers: me.uv_layers.new(name=nm)
    uv0 = me.uv_layers['UVMap']
    for poly in me.polygons:
        n = poly.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            co = ob.matrix_world @ me.vertices[me.loops[li].vertex_index].co
            u, v = [(co.y, co.z), (co.x, co.z), (co.x, co.y)][ax]
            uv0.data[li].uv = (u, v)
bpy.ops.object.select_all(action='DESELECT')
for ob in objs:
    if ob.data.materials[0].name in ('Glass', 'Gilt', 'Doorway'): continue
    ob.select_set(True)
bpy.context.view_layer.objects.active = [o for o in objs if o.select_get()][0]
# One lightmap atlas per surface family, so the long floor and walls keep their resolution.
families = {'floor': (['floor'], 512, 4096), 'walls': (['wall_l', 'wall_r', 'dado'], 1024, 2048), 'vault': (['vault', 'end_', 'well_', 'spandrel'], 2048, 2048), 'stone': (['col', 'lintel', 'bench'], 2048, 2048)}
for fam, (prefixes, w, h) in families.items():
    group = [o for o in objs if any(o.name.startswith(p) for p in prefixes)]
    bpy.ops.object.select_all(action='DESELECT')
    for o in group: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers['Lightmap']
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.uv.pack_islands(margin=0.003) if False else None
    img = bpy.data.images.new(f'lm_{fam}', w, h, float_buffer=True)
    for o in group:
        m2 = o.data.materials[0].copy(); m2.name = o.data.materials[0].name + '_' + fam; o.data.materials[0] = m2
        n = m2.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m2.node_tree.nodes.active = n
        uvn = m2.node_tree.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'Lightmap'; m2.node_tree.links.new(uvn.outputs[0], n.inputs[0])
        o['family'] = fam

# Daylight: each skylight is an area light facing down; the sky also fills through the glazing.
for k, z0 in enumerate(sky_z):
    d = bpy.data.lights.new(f'sky{k}', 'AREA'); d.shape = 'RECTANGLE'; d.size = SKY_W; d.size_y = SKY_LEN; d.energy = 5200; d.color = (0.96, 0.98, 1.0)
    o = bpy.data.objects.new(f'sky{k}', d); sc.collection.objects.link(o); o.location = T(0, vault_y(0) + 0.1, z0 - SKY_LEN / 2)
d = bpy.data.lights.new('door', 'AREA'); d.size = 3.4; d.size_y = 5; d.energy = 1500; d.color = (1.0, 0.8, 0.55)
o = bpy.data.objects.new('door', d); sc.collection.objects.link(o); o.location = T(-W / 2 - 0.2, 2.6, DOOR_Z); o.rotation_euler = (0, math.radians(90), 0)
# Hide the glass from rays so daylight passes into the gallery.
for ob in objs:
    if ob.data.materials[0].name.startswith('Glass'): ob.visible_camera = True; ob.visible_shadow = False; ob.visible_diffuse = False; ob.visible_glossy = False

sc.cycles.bake_type = 'DIFFUSE'; sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False; sc.render.bake.margin = 4
for fam in ([] if os.environ.get('SKIP_BAKE') else families):
    group = [o for o in objs if o.get('family') == fam]
    bpy.ops.object.select_all(action='DESELECT')
    for o in group: o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.bake(type='DIFFUSE', margin=4, use_clear=True)
    img = bpy.data.images[f'lm_{fam}']
    px = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)[..., :3]
    np.save(f'{OUT}/lm_{fam}.npy', px); print('baked', fam, img.size[:], 'mean %.3f p99.5 %.3f' % (px.mean(), np.percentile(px, 99.5)), flush=True)

# Export: geometry with both UV sets; three.js assigns its own materials by name.
for ob in objs:
    for m in ob.data.materials:
        for n in list(m.node_tree.nodes):
            if n.type in ('TEX_IMAGE', 'UVMAP'): m.node_tree.nodes.remove(n)
bpy.ops.object.select_all(action='SELECT')
for ob in [o for o in sc.objects if o.type == 'LIGHT']: ob.select_set(False)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/galerie.glb', export_format='GLB', use_selection=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_apply=True, export_yup=True)
import json; json.dump({'L': L, 'W': W, 'HW': HW, 'RISE': RISE, 'BAY': BAY, 'screens': SCREENS, 'sky': sky_z, 'skyLen': SKY_LEN, 'skyW': SKY_W, 'door': DOOR_Z}, open(f'{OUT}/layout.json', 'w'))
print('exported')

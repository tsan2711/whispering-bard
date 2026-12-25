"""Blender: web copies of the spirits and the world kit. blender -b [spirit.blend] -P export.py -- <vfx-forge> <out.glb> [spirit]
The web copy is one posed, thinned mesh: no skeleton, no weights, no clips, no hidden body. Colours say how the shader moves it."""
import bpy, re, sys, bmesh
from pathlib import Path
forge, out, *who = sys.argv[sys.argv.index('--') + 1:]
A = Path(forge) / 'Lumen7/Assets'
KEEP = {'EYE_Close', 'EYE_Joy', 'MTH_Joy', 'MTH_Fun'}

def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def thin(o, ratio):
    m = o.modifiers.new('Thin', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    select([o]); bpy.ops.object.modifier_move_to_index(modifier='Thin', index=0); bpy.ops.object.modifier_apply(modifier='Thin')

POSES = {  # where each limb points in the web pose, (x, y, z) with the spirit facing -Y
    'sun': {'L_UpperArm': (.95, -.10, .30), 'L_LowerArm': (.42, -.18, .90), 'L_Hand': (.20, -.10, .97), 'R_UpperArm': (-.55, -.05, -.83), 'R_LowerArm': (-.45, -.40, -.80), 'R_Hand': (-.50, -.35, -.79)},
    'star': {'L_UpperArm': (.80, -.12, -.58), 'L_LowerArm': (.80, -.45, -.10), 'L_Hand': (.85, -.45, .15), 'R_UpperArm': (-.80, -.12, -.58), 'R_LowerArm': (-.80, -.45, -.10), 'R_Hand': (-.85, -.45, .15), 'L_UpperLeg': (.05, -.16, -.98), 'L_LowerLeg': (.03, .30, -.95)},
    'moon': {'L_UpperArm': (.52, -.10, -.85), 'L_LowerArm': (.12, -.62, -.77), 'L_Hand': (.05, -.55, -.83), 'R_UpperArm': (-.52, -.10, -.85), 'R_LowerArm': (-.12, -.62, -.77), 'R_Hand': (-.05, -.55, -.83)},
}
if who:
    from mathutils import Matrix, Vector
    rig = bpy.data.objects['Rig']
    if rig.animation_data: rig.animation_data_clear()
    for o in list(bpy.data.objects):
        if o.type not in ('MESH', 'ARMATURE'): bpy.data.objects.remove(o)
    for b in rig.pose.bones: b.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    for name, to in POSES[who[0]].items():
        b = rig.pose.bones[name]; side = name[:2]
        tip = {'UpperArm': 'LowerArm', 'LowerArm': 'Hand', 'Hand': 'Middle1', 'UpperLeg': 'LowerLeg', 'LowerLeg': 'Foot'}[name[2:]]
        turn = (rig.pose.bones[side + tip].head - b.head).rotation_difference(Vector(to)).to_matrix().to_4x4()
        at = Matrix.Translation(b.head); b.matrix = at @ turn @ at.inverted() @ b.matrix; bpy.context.view_layer.update()
    def under(root): return {root} | {c.name for c in rig.data.bones[root].children_recursive}
    head, arm = under('Head'), under('L_LowerArm')
    print('PIVOT', who[0], *(f'{n}={[round(v, 4) for v in (p.x, p.z, -p.y)]}' for n, p in ((n, rig.pose.bones[n].head) for n in ('Head', 'L_LowerArm', 'L_Hand', 'L_FaceEye'))))
    made = []
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        for m in [m for m in o.modifiers if m.type == 'SOLIDIFY']: o.modifiers.remove(m)
        if o.name == 'Body':  # only the hands and the neck show
            show = {g.index for g in o.vertex_groups if re.search(r'Hand|Thumb|Index|Middle|Ring|Little|LowerArm|Neck|Head', g.name)}
            hide = {v.index for v in o.data.vertices if sum(g.weight for g in v.groups if g.group in show) < .5}
            b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[i] for i in hide], context='VERTS'); b.to_mesh(o.data); b.free()
        o.data.calc_loop_triangles(); n = len(o.data.loop_triangles); keys = o.data.shape_keys.key_blocks if o.data.shape_keys else []
        if not keys and n > 3500: thin(o, max(.42, 3500 / n) if n < 12000 else .42)
        for k in keys: k.value = 0
        def bake():
            bpy.context.view_layer.update(); return bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())
        mesh = bake(); shapes = {}
        for k in keys:
            if k.name in KEEP: k.value = 1; m = bake(); shapes[k.name] = [v.co.copy() for v in m.vertices]; k.value = 0
        names = [g.name for g in o.vertex_groups]
        while mesh.color_attributes: mesh.color_attributes.remove(mesh.color_attributes[0])
        col = mesh.color_attributes.new('Move', 'FLOAT_COLOR', 'POINT')
        for v in mesh.vertices:  # red: head, green: how loose hair or cloth hangs, blue: waving forearm
            w = [(names[g.group], g.weight) for g in v.groups]; total = sum(x for _, x in w) or 1
            loose = sum(x * (int(t[1]) / 4) for n, x in w for t in [re.match(r'(?:Bang|Side|Back|Coat|Scarf|Trail|Sash|Sleeve|Hat)\w*?_(\d)$', n)] if t)
            col.data[v.index].color = (sum(x for n, x in w if n in head) / total, loose / total, sum(x for n, x in w if n in arm) / total, 1)
        mesh.color_attributes.active_color_index = mesh.color_attributes.render_color_index = 0
        new = bpy.data.objects.new('new', mesh); bpy.context.collection.objects.link(new); new.matrix_world = o.matrix_world
        for k, at in shapes.items():
            if not new.data.shape_keys: new.shape_key_add(name='Basis')
            s = new.shape_key_add(name=k)
            for i, p in enumerate(at): s.data[i].co = p
        made.append((o.name, new, o))
    for name, new, old in made:
        bpy.data.objects.remove(old); new.name = new.data.name = name
        m = bpy.data.materials.new(name); new.data.materials.clear(); new.data.materials.append(m)
    bpy.data.objects.remove(rig)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    KIT = {k: 'Sun' for k in 'CloudA CloudB CloudFar Crescent Crystals HouseLilac HouseMint HousePeach Isle Islet Lantern Lily Grass Planet PuffA Ring Temple Tower Gate'.split()}
    mat = bpy.data.materials.new('Prop'); done = []
    for k, c in KIT.items():
        before = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=str(A / c / 'Art/Props' / (k + '.fbx')))
        o = next(o for o in set(bpy.data.objects) - before if o.type == 'MESH'); select([o]); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.name = o.data.name = k; o.data.calc_loop_triangles(); n = len(o.data.loop_triangles)
        if n > 5000 and k.startswith(('Cloud', 'Puff')): thin(o, max(.3, 5000 / n))  # buildings and isles break when thinned
        if k == 'Tower':  # the telescope's bracket is near black: make it bronze like the tube
            for c in o.data.color_attributes[0].data:
                if max(c.color[:3]) < .16: c.color = (.42, .17, .05, 1)
        o.data.materials.clear(); o.data.materials.append(mat); done.append(o)
    sys.path.insert(0, str(Path(__file__).parent)); import tree
    
    for o in (tree.build(), tree.bush()): o.data.materials.append(mat)
    # A clearing without its plants (leafier ones are planted by the page), for the two spirits who stand on an islet.
    b = bmesh.new(); b.from_mesh(bpy.data.objects['Islet'].data); left = set(b.verts); tall = []
    while left:
        part, todo = set(), [left.pop()]
        while todo:
            v = todo.pop(); part.add(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left: left.discard(w); todo.append(w)
        if max(v.co.x for v in part) - min(v.co.x for v in part) < 2: tall += part
    bmesh.ops.delete(b, geom=tall, context='VERTS'); clear = bpy.data.meshes.new('Clearing'); b.to_mesh(clear); ca = clear.color_attributes; ca.active_color_index = ca.render_color_index = 0; clear.materials.append(mat); bpy.context.collection.objects.link(bpy.data.objects.new('Clearing', clear))
for o in bpy.data.objects:
    if o.type == 'MESH': o.data.calc_loop_triangles(); print('OUT', o.name, len(o.data.loop_triangles))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=False, export_animations=False, export_morph=True, export_morph_normal=False, export_skins=False, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_materials='EXPORT', export_tangents=False)

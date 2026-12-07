"""いただいた火花の3Dモデル（Tripo製・200万ポリゴン）を、顔をきれいに保ったまま軽くして、
骨を入れて「歩く」「立つ」の動きをつけた GLB にする"""
import bpy, bmesh, math, sys
import numpy as np
from mathutils import Vector, Matrix

SRC = '/home/claude/chr/sparkle.glb'; OUT = '/home/claude/bl/hanabi.glb'
USEVG = False
RATIO = float(sys.argv[-1]) if sys.argv[-1].replace('.', '').isdigit() else .07
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]
for o in bpy.data.objects:
    if o is not ob and o.type == 'EMPTY': pass
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
# 親の変換を焼きこむ
mw = ob.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
# glTF 座標：x 右, y 上, z 前 → Blender：(x, -z, y)
def gl(v): return (v[0], v[2], -v[1])
co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
GX, GY, GZ = co[:, 0], co[:, 2], -co[:, 1]
print('verts', len(co), 'h', GY.min(), GY.max())

bm = bmesh.new(); bm.from_mesh(me); n0 = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free(); print('merged', n0, '->', len(me.vertices))
co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
GX, GY, GZ = co[:, 0], co[:, 2], -co[:, 1]
# ---- 1) 顔を守りながら軽くする：顔・頭の前側は重みを高く ----
vg = ob.vertex_groups.new(name='keep')
HEAD = np.array([0.05, 0.88, 0.03])
d = np.sqrt((GX - HEAD[0]) ** 2 + ((GY - HEAD[1]) * .9) ** 2 + (GZ - HEAD[2]) ** 2)
w = np.clip(1.2 - (d - .07) / .07, 0, 1) * np.where(GZ > -.02, 1, .5)
w = np.maximum(w, np.where((GY < .08), .35, 0))  # 靴も少しだけ守る
for i in np.nonzero(w > .01)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
md = ob.modifiers.new('dec', 'DECIMATE'); md.decimate_type = 'COLLAPSE'; md.ratio = RATIO; md.vertex_group = 'keep' if USEVG else ''; md.vertex_group_factor = 2.0; md.invert_vertex_group = True; md.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='dec')
[ob.vertex_groups.remove(g) for g in list(ob.vertex_groups)]
print('after decimate', len(me.vertices), len(me.polygons))
try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
except Exception as e: print('cn', e)
for p in me.polygons: p.use_smooth = True

# ---- 2) 骨 ----
co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
GX, GY, GZ = co[:, 0], co[:, 2], -co[:, 1]
C = .07  # 体の中心（x）
def legR(y):  # 右足（画面の左）の軸：高さ y での (x, z)
    ys = [0, .03, .08, .13, .18, .22, .26, .30, .34, .40]; xs = [-.012, -.012, -.013, -.013, -.015, -.014, -.002, .002, .004, .012]; zs = [.038, .038, .024, .032, .033, .037, .061, .069, .072, .06]
    return np.interp(y, ys, xs), np.interp(y, ys, zs)
def legL(y):
    x, z = legR(y); x = 2 * C - x
    zb = np.interp(y, [0, .13, .3], [.084, .077, .06]); return x, zb
arm = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
def B(x, y, z): return Vector((x, -z, y))
def bone(n, h, t, par=None):
    b = arm.edit_bones.new(n); b.head = B(*h); b.tail = B(*t); b.roll = 0
    if par: b.parent = arm.edit_bones[par]; b.use_connect = False
    return b
bone('root', (C, 0, .05), (C, .1, .05))
bone('hips', (C, .40, .05), (C, .55, .04), 'root')
bone('spine', (C, .55, .04), (C, .74, .03), 'hips')
bone('head', (C, .74, .03), (C, .98, .03), 'spine')
for s, f in (('R', legR), ('L', legL)):
    hx, hz = f(.40); kx, kz = f(.22); ax, az = f(.07)
    bone('thigh' + s, (hx, .40, hz), (kx, .22, kz), 'hips')
    bone('shin' + s, (kx, .22, kz), (ax, .07, az), 'thigh' + s)
    bone('foot' + s, (ax, .07, az), (ax, .01, az + .07), 'shin' + s)
bpy.ops.object.mode_set(mode='OBJECT')

# ---- 3) 重み（形から計算）----
W = {n: np.zeros(len(co)) for n in ['hips', 'spine', 'head', 'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL']}
up = np.ones(len(co))
for s, f in (('R', legR), ('L', legL)):
    ax, az = f(GY); dd = np.sqrt((GX - ax) ** 2 + ((GZ - az) * .8) ** 2)
    rad = np.where(GY < .14, .055, .04)
    inleg = (dd < rad) & (GY < .40)
    fade = np.clip((.40 - GY) / .06, 0, 1)  # 付け根でおしりへ
    lw = inleg * fade
    k = np.clip((GY - .19) / .06, 0, 1)  # ひざで太ももとすねをまぜる
    ft = np.clip((.085 - GY) / .03, 0, 1)
    W['thigh' + s] += lw * k; W['shin' + s] += lw * (1 - k) * (1 - ft); W['foot' + s] += lw * (1 - k) * ft
    up -= lw
up = np.clip(up, 0, 1)
hd = np.clip((GY - .70) / .06, 0, 1); sp = np.clip((GY - .50) / .08, 0, 1)
W['head'] += up * hd; W['spine'] += up * (1 - hd) * sp; W['hips'] += up * (1 - hd) * (1 - sp)
for n, a in W.items():
    g = ob.vertex_groups.new(name=n)
    idx = np.nonzero(a > .002)[0]
    for i in idx: g.add([int(i)], float(a[i]), 'REPLACE')
ob.parent = rig; m = ob.modifiers.new('arm', 'ARMATURE'); m.object = rig

# ---- 4) 動き ----
scn = bpy.context.scene; scn.render.fps = 30
rig.animation_data_create()
def act(name, n, fn):
    a = bpy.data.actions.new(name); rig.animation_data.action = a
    for f in range(n + 1):
        t = f / n * 2 * math.pi
        for bn, (rx, ry, rz, loc) in fn(t).items():
            pb = rig.pose.bones[bn]; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (rx, ry, rz); pb.keyframe_insert('rotation_euler', frame=f + 1)
            if loc is not None: pb.location = loc; pb.keyframe_insert('location', frame=f + 1)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, a); rig.animation_data.action = None
    return a
def walk(t):
    sw = math.sin(t); k = .5 + .5 * math.cos(t)
    out = {}
    out['thighR'] = (-.42 * sw, 0, 0, None); out['thighL'] = (.42 * sw, 0, 0, None)
    out['shinR'] = (.7 * max(0, math.sin(t + 1.4)) + .08, 0, 0, None); out['shinL'] = (.7 * max(0, math.sin(t + 1.4 + math.pi)) + .08, 0, 0, None)
    out['footR'] = (.25 * math.sin(t - .6), 0, 0, None); out['footL'] = (.25 * math.sin(t - .6 + math.pi), 0, 0, None)
    out['hips'] = (0, .05 * sw, 0, None); out['spine'] = (.03, -.07 * sw, 0, None); out['head'] = (0, .03 * sw, 0, None)
    out['root'] = (0, 0, 0, (0, 0, .012 * abs(math.cos(t))))
    return out
def idle(t):
    b = math.sin(t)
    return {'thighR': (0, 0, 0, None), 'thighL': (0, 0, 0, None), 'shinR': (0, 0, 0, None), 'shinL': (0, 0, 0, None), 'footR': (0, 0, 0, None), 'footL': (0, 0, 0, None),
            'hips': (0, .02 * b, 0, None), 'spine': (.015 * b, 0, .015 * math.sin(t * .5), None), 'head': (.03 * math.sin(t + 1), .04 * math.sin(t * .5), .03 * b, None), 'root': (0, 0, 0, (0, 0, .002 * b))}
act('walk', 32, walk); act('idle', 90, idle)
# ---- 5) テクスチャを小さく ----
for im in bpy.data.images:
    n = im.name.lower(); s = 2048 if 'basecolor' in n else 1024 if 'normal' in n else 512
    if im.size[0] > s: im.scale(s, s)
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_skins=True,
                          export_yup=True, export_image_format='JPEG', export_jpeg_quality=88, export_texcoords=True, export_normals=True, export_tangents=False, export_def_bones=True)
import os; print('SIZE', os.path.getsize(OUT))

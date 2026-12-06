"""Blender (bpy) 用の小さな道具箱。座標はゲームと同じ（x右・y上・z手前）で書く。
glTF 書き出し（+Y up）で Blender の (x, y, z) → (x, z, -y) になるので、ゲーム座標 (gx, gy, gz) は Blender の (gx, -gz, gy)。"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def G(x, y, z):
    return Vector((x, -z, y))

_MATS = {}
def mat(name, col, rough=.7, metal=0., emis=None, ei=1., vcol=False, alpha=None):
    if name in _MATS: return _MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    c = col if isinstance(col, (tuple, list)) else hex2(col)
    b.inputs['Base Color'].default_value = (c[0], c[1], c[2], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emis is not None:
        e = hex2(emis) if not isinstance(emis, (tuple, list)) else emis
        b.inputs['Emission Color'].default_value = (e[0], e[1], e[2], 1); b.inputs['Emission Strength'].default_value = ei
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    if vcol:
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    _MATS[name] = m; return m

def hex2(h):
    if isinstance(h, int): h = '%06x' % h
    h = h.lstrip('#'); r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b))

_COL = None
def new_coll(name):
    global _COL
    c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); _COL = c; return c

def to_obj(bm, name, m, smooth=False, parent=None, vcols=None, fcols=None):
    me = bpy.data.meshes.new(name)
    if smooth:
        for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free()
    if vcols is not None:
        ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        for li, lp in enumerate(me.loops):
            c = vcols(me.vertices[lp.vertex_index].co)
            ca.data[li].color = (c[0], c[1], c[2], 1)
    if fcols is not None:
        ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        for poly in me.polygons:
            c = fcols(poly.center)
            for li in poly.loop_indices: ca.data[li].color = (c[0], c[1], c[2], 1)
    if isinstance(m, list):
        for mm in m: me.materials.append(mm)
    else: me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    (_COL or bpy.context.scene.collection).objects.link(o)
    if parent: o.parent = parent
    return o

def xf(bm, loc=(0, 0, 0), ry=0, rx=0, rz=0, s=(1, 1, 1)):
    """ゲーム座標の変換：拡大→回転（x, y, z の順）→移動"""
    S = Matrix.Diagonal((s[0], s[2], s[1], 1))  # game sx,sy,sz → blender x,(y=game z),(z=game y)
    R = (Matrix.Rotation(ry, 4, 'Z') @ Matrix.Rotation(-rz, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')) if True else Matrix()
    # game X 回り = blender X 回り（y と z が入れ替わり、z は符号反転 → 向きはそのまま）
    # game Z 回り = blender -Y 回り
    M = Matrix.Translation(G(*loc)) @ R @ S
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm

def box(w, h, d, bev=0, seg=1):
    """幅w（x）・高さh（y）・奥行d（z）の箱。底が y=0"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    if bev > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    return bm

def cyl(r1, r2, h, seg=24, cap=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts); return bm

def sphere(r, seg=24, rings=14):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); return bm

def ico(r, sub=2):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); return bm

def torus(R, r, seg=32, rseg=10):
    bm = bmesh.new(); vs = []
    for i in range(seg):
        a = i / seg * math.tau; ring = []
        for j in range(rseg):
            b = j / rseg * math.tau; rr = R + r * math.cos(b)
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), r * math.sin(b))))
        vs.append(ring)
    for i in range(seg):
        for j in range(rseg):
            a, b, c, d = vs[i][j], vs[(i + 1) % seg][j], vs[(i + 1) % seg][(j + 1) % rseg], vs[i][(j + 1) % rseg]
            bm.faces.new((a, b, c, d))
    return bm

def lathe(prof, seg=32):
    """prof：[(半径, 高さ), ...] 下から上へ。半径0の点は極"""
    bm = bmesh.new(); rings = []
    for (r, h) in prof:
        if r <= 1e-4: rings.append([bm.verts.new((0, 0, h))])
        else: rings.append([bm.verts.new((r * math.cos(i / seg * math.tau), r * math.sin(i / seg * math.tau), h)) for i in range(seg)])
    for k in range(len(rings) - 1):
        A, B = rings[k], rings[k + 1]
        for i in range(seg):
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: bm.faces.new((A[0], B[i], B[(i + 1) % seg]))
            elif len(B) == 1: bm.faces.new((A[i], A[(i + 1) % seg], B[0]))
            else: bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm

def prism(pts, h, bev=0):
    """xz 平面の多角形（ゲーム座標の x, z）を高さ h だけ立ち上げる"""
    bm = bmesh.new(); bot = [bm.verts.new((x, -z, 0)) for x, z in pts]; top = [bm.verts.new((x, -z, h)) for x, z in pts]
    n = len(pts); bm.faces.new(bot[::-1]); bm.faces.new(top)
    for i in range(n): bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=1, affect='EDGES', profile=.5, clamp_overlap=True)
    return bm

def merge(*bms):
    out = bmesh.new()
    for b in bms:
        me = bpy.data.meshes.new('_t'); b.to_mesh(me); b.free(); out.from_mesh(me); bpy.data.meshes.remove(me)
    return out

def put(bm, name, m, loc=(0, 0, 0), ry=0, rx=0, rz=0, s=(1, 1, 1), smooth=False, parent=None, vcols=None):
    xf(bm, loc, ry, rx, rz, s); return to_obj(bm, name, m, smooth, parent, vcols)

def empty(name, loc=(0, 0, 0), ry=0, parent=None):
    o = bpy.data.objects.new(name, None); (_COL or bpy.context.scene.collection).objects.link(o)
    o.location = G(*loc); o.rotation_euler = (0, 0, ry)
    if parent: o.parent = parent
    return o

def export(path, sel=None):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True,
                              export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False,
                              export_materials='EXPORT', export_extras=False, export_cameras=False, export_lights=False,
                              export_animations=False)

def put_obj(bm, name, m, loc=(0, 0, 0), ry=0, rx=0, smooth=False, parent=None, vcols=None):
    """メッシュは原点のまま、オブジェクトの位置・向きで置く（three.js 側で位置を読むため）"""
    o = to_obj(bm, name, m, smooth, parent, vcols); o.location = G(*loc); o.rotation_euler = (rx, 0, ry); return o

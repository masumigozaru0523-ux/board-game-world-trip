"""最終章のボス「盤の守り神」：世界の駒が集まってできた大きな守り神。パーツごとに動かせるよう、空のオブジェクトの下に分ける"""
import sys; sys.path.insert(0, '/home/claude/bl')
from bl_lib import *
import bmesh, math, random
from mathutils import Vector, noise, Matrix

reset(); new_coll('kami'); R = random.Random(3)
M = dict(
    robe=mat('k_robe', '#ffffff', .6, vcol=True), lac=mat('k_lac', '#2a1838', .3, .2), gold=mat('k_gold', '#e8b848', .25, .95),
    ivory=mat('k_ivory', '#f2e6cc', .35), red=mat('k_red', '#c82828', .4), black=mat('k_black', '#16121a', .25, .1), white=mat('k_white', '#f6f4ee', .25),
    eye=mat('k_eye', '#ffe08a', .2, 0, emis='#ffb030', ei=6), core=mat('k_core', '#b060ff', .15, 0, emis='#9a40ff', ei=4),
    aura=mat('k_aura', '#80d8ff', .2, 0, emis='#40c0ff', ei=3), wood=mat('k_wood', '#d8a868', .5), dieW=mat('k_dieW', '#fbf8f2', .3), dot=mat('k_dot', '#1a1a1a', .4),
    face=mat('k_face', '#0c0a14', .5), dart1=mat('k_d1', '#1a1a1a', .5), dart2=mat('k_d2', '#f0e0b0', .5), dart3=mat('k_d3', '#c82020', .5),
)
root = empty('kami')
# ---------- 衣（市松もようのすそ）----------
prof = [(2.9 - .38 * h - .03 * h * h, h) for h in [i * .325 for i in range(13)]]
seg = 96; bm = bmesh.new(); rings = []
for k, (r, h) in enumerate(prof):
    ring = []
    for i in range(seg):
        a = i / seg * math.tau; w = (math.sin(a * 6) * .18 + math.sin(a * 11 + 1) * .08) * (1 - h / 4)
        y = h + (math.sin(a * 5) * .25 if k == 0 else 0)
        ring.append(bm.verts.new(G(math.cos(a) * (r + w), y, math.sin(a) * (r + w))))
    rings.append(ring)
for k in range(len(rings) - 1):
    for i in range(seg): bm.faces.new((rings[k][i], rings[k][(i + 1) % seg], rings[k + 1][(i + 1) % seg], rings[k + 1][i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.08)
def chk(co):
    a = math.atan2(co.y, co.x); h = co.z
    q = (int((a + math.pi) / math.tau * 16) + int(h / .65)) % 2
    edge = h < .33
    if edge: return (.9, .7, .25)
    return (.92, .88, .80) if q else (.10, .08, .14)
to_obj(bm, 'k_robe', M['robe'], True, root, fcols=chk)
# 足もとの光の輪
t = torus(3.2, .08, 64, 6); to_obj(t, 'k_aura', M['aura'], False, root)
# ---------- 胴：大きな将棋の駒（王将）----------
def piece(w, h, t, taper=.9):
    pts = [(-w / 2, 0), (w / 2, 0), (w * .4, h * .78), (0, h), (-w * .4, h * .78)]
    bm = bmesh.new(); f = [bm.verts.new((x, -t / 2, y)) for x, y in pts]; b = [bm.verts.new((x * taper, t / 2, y * .96)) for x, y in pts]
    bm.faces.new(f[::-1]); bm.faces.new(b)
    for i in range(5): bm.faces.new((f[i], f[(i + 1) % 5], b[(i + 1) % 5], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(w, h) * .04, segments=3, affect='EDGES', profile=.5, clamp_overlap=True)
    return bm
body = empty('k_body', (0, 3.4, 0), parent=root)
b = piece(3.4, 4.6, 1.5); to_obj(b, 'k_torso', M['lac'], False, body)
fr = piece(3.6, 4.85, .2, 1); xf(fr, (0, -.1, .66)); to_obj(fr, 'k_torsoRim', M['gold'], False, body)
pl = piece(2.9, 4.0, .1, 1); xf(pl, (0, .15, .78)); o = to_obj(pl, 'kanji_王将_body', M['wood'], False, body)
# 胸の宝珠
s = sphere(.38, 20, 12); xf(s, (0, 1.4, .95)); to_obj(s, 'k_core', M['core'], True, body)
t = torus(.45, .07, 32, 6); xf(t, (0, 1.4, .92), rx=math.pi / 2); to_obj(t, 'k_coreRing', M['gold'], True, body)
# 肩：シャンチーの円い駒
for sx in (-1, 1):
    d = cyl(.95, .95, .38, 32); xf(d, (0, 0, -.19), rx=math.pi / 2); o = to_obj(d, 'kanji_帥_sh%d' % (sx + 1), M['ivory'], True, body)
    o.location = G(sx * 2.0, 3.6, 0); o.rotation_euler = (0, 0, -sx * 1.25)
    r = torus(.88, .06, 32, 6); xf(r, (0, 0, 0), rx=math.pi / 2); o2 = to_obj(r, 'k_shRing', M['red'], True, body); o2.location = G(sx * 2.0, 3.6, 0); o2.rotation_euler = (0, 0, -sx * 1.25)
# 背中のマント
cp = bmesh.new(); rows = []
for j in range(9):
    y = 4.4 - j * .55; row = []
    for i in range(13):
        a = math.pi * (1.1 + .8 * i / 12); r = 1.7 + j * .2 + math.sin(i * 1.3 + j) * .06
        row.append(cp.verts.new(G(math.cos(a) * r, y, math.sin(a) * r * .8 - .2)))
    rows.append(row)
for j in range(8):
    for i in range(12): cp.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
bmesh.ops.recalc_face_normals(cp, faces=cp.faces); bmesh.ops.solidify(cp, geom=cp.faces[:], thickness=.06)
to_obj(cp, 'k_cape', M['lac'], True, body)
# 首の金の輪
t = torus(.75, .14, 36, 8); xf(t, (0, 4.55, 0)); to_obj(t, 'k_collar', M['gold'], True, body)
# ---------- 頭：チェスのキングの冠 ----------
head = empty('k_head', (0, 8.3, 0), parent=root)
s = sphere(.95, 28, 18); xf(s, (0, .7, 0), s=(1, 1.1, .95)); to_obj(s, 'k_skull', M['face'], True, head)
for sx in (-1, 1):
    e = sphere(.17, 14, 10); xf(e, (sx * .36, .82, .82), s=(1.3, .7, .6)); to_obj(e, 'k_eye', M['eye'], True, head)
crown = lathe([(0, 1.3), (1.0, 1.3), (1.05, 1.45), (.85, 1.6), (1.0, 2.25), (1.15, 2.5), (.75, 2.65), (0, 2.7)], 32)
to_obj(crown, 'k_crown', M['gold'], True, head)
for i in range(8):
    a = i / 8 * math.tau; g = sphere(.13, 10, 8); xf(g, (math.cos(a) * 1.05, 2.0, math.sin(a) * 1.05)); to_obj(g, 'k_gem', M['red'] if i % 2 else M['core'], True, head)
c1 = box(.22, 1.1, .22, .03); xf(c1, (0, 2.65, 0)); to_obj(c1, 'k_cross', M['gold'], False, head)
c2 = box(.8, .22, .22, .03); xf(c2, (0, 3.2, 0)); to_obj(c2, 'k_cross2', M['gold'], False, head)
# ---------- 腕：碁石がつらなった腕と手 ----------
for sx, nm in ((-1, 'L'), (1, 'R')):
    arm = empty('k_arm' + nm, (sx * 2.3, 7.0, 0), parent=root)
    for k in range(5):
        r = .5 - k * .05; st = sphere(r, 20, 10); xf(st, (sx * (.4 + k * .62), -.35 - k * .55, .15 * k), s=(1, .55, 1))
        to_obj(st, 'k_stone', M['black'] if k % 2 == 0 else M['white'], True, arm)
    hand = empty('k_hand' + nm, (sx * 3.5, -3.3, .8), parent=arm)
    # 指：小さな駒が5つ、扇のように
    for f in range(5):
        p = piece(.36, .9, .16); a = (f - 2) * .32
        o = to_obj(p, 'k_finger', M['ivory'], False, hand); o.rotation_euler = (math.pi * .9, a * sx, 0)
    if nm == 'R':  # 右手：女王の杖
        rod = cyl(.09, .09, 6.2, 10); xf(rod, (0, -2.6, 0)); to_obj(rod, 'k_staff', M['gold'], True, hand)
        q = lathe([(0, 0), (.45, 0), (.3, .35), (.24, 1.1), (.5, 1.25), (.5, 1.35), (.3, 1.45), (.55, 2.0), (.35, 2.1), (0, 2.15)], 24); xf(q, (0, 3.5, 0))
        to_obj(q, 'k_queen', M['white'], True, hand)
        for i in range(8):
            a = i / 8 * math.tau; g = sphere(.09, 8, 6); xf(g, (math.cos(a) * .5, 5.55, math.sin(a) * .5)); to_obj(g, 'k_qgem', M['gold'], True, hand)
        g = sphere(.3, 16, 10); xf(g, (0, 5.9, 0)); to_obj(g, 'k_qorb', M['core'], True, hand)
    else:  # 左手：ボウリングの玉
        g = sphere(.85, 28, 16); xf(g, (0, .3, .5)); to_obj(g, 'k_ball', M['black'], True, hand)
        for i, (dx, dy) in enumerate([(-.2, .25), (.2, .25), (0, -.15)]):
            hl = sphere(.12, 10, 6); xf(hl, (dx, .3 + dy, 1.3)); to_obj(hl, 'k_hole', M['core'], True, hand)
# ---------- 後光：駒の輪 ----------
halo = empty('k_halo', (0, 8.6, -1.4), parent=root)
t = torus(3.6, .12, 72, 8); xf(t, (0, 0, 0), rx=math.pi / 2); to_obj(t, 'k_haloRing', M['gold'], True, halo)
t = torus(3.15, .05, 72, 6); xf(t, (0, 0, 0), rx=math.pi / 2); to_obj(t, 'k_haloRing2', M['aura'], True, halo)
for i in range(12):
    a = i / 12 * math.tau; x, y = math.cos(a) * 3.6, math.sin(a) * 3.6
    if i % 2 == 0:
        p = lathe([(0, 0), (.32, 0), (.32, .08), (.22, .16), (.12, .5), (.2, .55), (.12, .6), (.2, .78), (.1, .92), (0, .95)], 16)
        o = to_obj(p, 'k_hpawn', M['white'] if i % 4 == 0 else M['black'], True, halo)
    else:
        p = piece(.55, .75, .2); o = to_obj(p, 'k_hpiece', M['wood'], False, halo)
    o.location = G(x, y - .4, 0); o.rotation_euler = (0, 0, 0)
# ---------- まわりを回るもの：サイコロ・ダーツの的・大きな碁石 ----------
orbs = empty('k_orbs', (0, 5.5, 0), parent=root)
dz = box(1.0, 1.0, 1.0, .14, 3); xf(dz, (0, -.5, 0)); o = to_obj(dz, 'k_die', M['dieW'], False, orbs); o.location = G(4.6, 0, 1)
for px, py, pz in [(0, .51, 0), (-.25, .51, -.25), (.25, .51, .25)]:
    p = sphere(.09, 8, 6); xf(p, (px, py - .5, pz)); to_obj(p, 'k_pip', M['dot'], True, o)
db = bmesh.new()
cols = [M['dart1'], M['dart2']]
dart = empty('k_dart', (-4.4, .8, -1.2), parent=orbs)
for i in range(20):
    a0 = i / 20 * math.tau; b = bmesh.new(); vs = [b.verts.new((0, 0, 0))]
    for q in range(4):
        a = a0 + q / 3 * math.tau / 20; vs.append(b.verts.new((math.cos(a) * .9, math.sin(a) * .9, 0)))
    for q in range(3): b.faces.new((vs[0], vs[q + 1], vs[q + 2]))
    xf(b, (0, 0, 0), rx=-math.pi / 2); to_obj(b, 'k_dseg', cols[i % 2], False, dart)
t = torus(.9, .06, 40, 5); xf(t, (0, 0, .01), rx=math.pi / 2); to_obj(t, 'k_dring', M['dart3'], True, dart)
t = sphere(.12, 10, 6); xf(t, (0, 0, .03)); to_obj(t, 'k_bull', M['dart3'], True, dart)
gs = sphere(.9, 24, 12); xf(gs, (0, 0, 0), s=(1, .5, 1)); o = to_obj(gs, 'k_gostone', M['white'], True, orbs); o.location = G(.6, 1.6, -4.4)
export('/home/claude/bl/kami.glb')
import os; print('SIZE', os.path.getsize('/home/claude/bl/kami.glb'))

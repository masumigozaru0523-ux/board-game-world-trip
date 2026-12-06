"""最終章：天空の盤の島（すべての盤がひとつになる場所）"""
import sys; sys.path.insert(0, '/home/claude/bl')
from bl_lib import *
import bmesh, math, random
from mathutils import Vector, noise

reset(); new_coll('island'); R = random.Random(7)

# ---------- 材質 ----------
M = dict(
    terr=mat('terr', '#ffffff', .95, vcol=True), grass=mat('grass', '#ffffff', .95, vcol=True),
    stone=mat('stone', '#d8d0c0', .85), stone2=mat('stone2', '#b8ae9c', .9), paveD=mat('paveD', '#8a8478', .9),
    marble=mat('marble', '#f4f0e8', .35), gold=mat('gold', '#e0b040', .3, .9), red=mat('red', '#c8281e', .45), black=mat('black', '#1a1614', .5),
    wood=mat('wood', '#a87650', .65), woodD=mat('woodD', '#6a4022', .7), lane=mat('lane', '#d8b07a', .3), gut=mat('gut', '#3a3a44', .4, .4),
    pin=mat('pin', '#f8f6f0', .25), pinR=mat('pinR', '#d02020', .3), ivory=mat('ivory', '#f2e8d0', .4), jade=mat('jade', '#2a8a6a', .35),
    rope=mat('rope', '#e8d8b0', .9), cloth=mat('cloth', '#f4ecd8', .8), sail=mat('sail', '#e84a3a', .7), brass=mat('brass', '#c8a050', .35, .8),
    crystal=mat('crystal', '#7ae0ff', .1, 0, emis='#40c8ff', ei=2.5), lamp=mat('lamp', '#fff0c0', .4, 0, emis='#ffd080', ei=3),
    sakura=mat('sakura', '#ffffff', .8, vcol=True), bark=mat('bark', '#5a3a2a', .9), leaf=mat('leaf', '#ffffff', .85, vcol=True),
    checkW=mat('checkW', '#f0e4cc', .4), checkB=mat('checkB', '#3a2a22', .4), shogiB=mat('shogiB', '#e8c070', .45), line=mat('line', '#2a1a10', .8),
    dieW=mat('dieW', '#fbf8f2', .3), dieDot=mat('dieDot', '#1a1a1a', .4), dieR=mat('dieR', '#d02020', .4), water=mat('water', '#5ab8e8', .05, 0, emis='#1a6aa0', ei=.4),
    dart1=mat('dart1', '#1a1a1a', .5), dart2=mat('dart2', '#f0e0b0', .5), dart3=mat('dart3', '#c82020', .5), dart4=mat('dart4', '#1a8a3a', .5),
    hull=mat('hull', '#7a4a28', .6), env=mat('env', '#f4eee0', .7), envS=mat('envS', '#2a5a8a', .7),
)

# ---------- 島の形 ----------
def outline(a, R0, k):
    return R0 + 3.5 * math.sin(3 * a + k) + 2.2 * math.sin(7 * a + 2 * k) + 1.2 * math.sin(13 * a + k * 3)

def floating_rock(name, cx, cz, R0, depth, top_y=0., k=0., seg=72, rings=10, grassy=True, scale_y=1., ax=1., az=1.):
    """上が平らな浮島。上面（草）と下の岩（つらら状）を別オブジェクトで"""
    bm = bmesh.new(); pts = []
    for i in range(seg):
        a = i / seg * math.tau; r = outline(a, R0, k); pts.append((a, r))
    # 上面：中心からの同心リング
    center = bm.verts.new(G(cx, top_y, cz)); prev = None; ringsV = []
    NR = 6
    for j in range(1, NR + 1):
        t = j / NR; ring = []
        for a, r in pts:
            rr = r * t; x, z = cx + math.cos(a) * rr * ax, cz + math.sin(a) * rr * az
            ring.append(bm.verts.new(G(x, top_y + (0 if t < .9 else -.05 * (t - .9) * 10), z)))
        ringsV.append(ring)
    for i in range(seg): bm.faces.new((center, ringsV[0][(i + 1) % seg], ringsV[0][i]))
    for j in range(NR - 1):
        A, B = ringsV[j], ringsV[j + 1]
        for i in range(seg): bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    def gc(co):
        n = noise.noise(Vector((co.x * .08, co.y * .08, 3.3)))
        return (0.16 + .05 * n, .42 + .08 * n, .10 + .03 * n) if grassy else (.42, .40, .36)
    top = to_obj(bm, name + '_top', M['grass'], vcols=gc)
    # 下の岩：外周から下へ
    bm = bmesh.new(); rows = []
    for j in range(rings + 1):
        t = j / rings; ys = top_y - .15 - (t ** 1.35) * depth * scale_y
        shrink = (1 - t) ** .85 if j < rings else 0
        row = []
        for i, (a, r) in enumerate(pts):
            if j == rings: row = [bm.verts.new(G(cx, ys - depth * .15, cz))]; break
            n = noise.noise(Vector((math.cos(a) * 2 + k, math.sin(a) * 2, t * 3))) * .18
            rr = r * (shrink * (1.02 if j == 0 else 1) + (n if j > 0 else 0)) + (.4 if j == 1 else 0)
            ys2 = ys + (noise.noise(Vector((a * 3, t * 5, k))) * depth * .08 if 0 < j else 0)
            row.append(bm.verts.new(G(cx + math.cos(a) * rr * ax, ys2, cz + math.sin(a) * rr * az)))
        rows.append(row)
    for j in range(rings):
        A, B = rows[j], rows[j + 1]
        for i in range(seg):
            if len(B) == 1: bm.faces.new((A[i], A[(i + 1) % seg], B[0]))
            else: bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    def rc(co):
        h = (co.z - top_y) / max(1, depth)  # 0..-1（blender z = game y）
        n = noise.noise(Vector((co.x * .3, co.y * .3, co.z * .6))) * .5 + .5
        strata = .5 + .5 * math.sin(co.z * 2.2 + n * 2)
        if h > -.06: return (.30, .20, .10)  # 土
        base = (.38 + .1 * strata, .32 + .08 * strata, .26 + .06 * strata)
        d = min(1, -h)
        return tuple(c * (1 - .55 * d) * (.8 + .4 * n) for c in base)
    o = to_obj(bm, name + '_rock', M['terr'], smooth=True, vcols=rc)
    return top, o

floating_rock('main', 0, 10, 46, 42, k=.4, ax=1.1, az=.88)
floating_rock('altar', 0, -60, 16, 26, k=2.1)
# まわりの小さな浮島
ISL = [(-78, 6, -30, 9, .6), (84, -4, -18, 11, 1.7), (-64, 14, 60, 7, 2.9), (70, 10, 64, 8, 4.1), (-30, 22, -110, 10, 5.3), (40, -12, -100, 7, 6.1), (110, 18, 20, 6, 7.2), (-110, -8, 20, 8, 8.4)]
for n, (x, y, z, r, k) in enumerate(ISL):
    floating_rock('islet%d' % n, x, z, r, r * 2.2, top_y=y, k=k, seg=36, rings=7)

# 浮島の下にさがる光る結晶
for n in range(26):
    a = R.random() * math.tau; rr = R.random() * 30
    x, z = math.cos(a) * rr, 10 + math.sin(a) * rr
    h = 2 + R.random() * 4; y = -10 - R.random() * 14
    b = cyl(.0, .5 + R.random() * .5, h, 6); xf(b, (0, -h, 0)); put(b, 'crys%d' % n, M['crystal'], (x, y + h, z), ry=R.random())

# ---------- 桟橋と飛行船（南） ----------
put(box(6, .35, 18, .05), 'dock', M['wood'], (0, -.35, 58))
for z in range(50, 68, 3):
    for s in (-1, 1):
        put(cyl(.18, .18, 6, 8), 'dpost', M['woodD'], (s * 3.1, -5.5, z))
        put(cyl(.06, .06, 1.1, 6), 'drail', M['woodD'], (s * 2.8, 0, z))
for s in (-1, 1): put(box(.12, .12, 18), 'drailt', M['wood'], (s * 2.8, 1.1, 58))
for z in (52, 60, 66):
    for s in (-1, 1):
        put(cyl(.05, .05, 2.4, 6), 'dlampP', M['black'], (s * 2.8, 0, z)); put(sphere(.22, 12, 8), 'dlamp', M['lamp'], (s * 2.8, 2.6, z))
# 飛行船：船体・気球・プロペラ・帆
ship = empty('airship', (9, 0, 60))
hull = lathe([(0, -7), (.9, -6.4), (1.6, -4.5), (1.9, -1), (1.9, 2), (1.6, 4.6), (.8, 6.6), (0, 7.2)], 28)
xf(hull, (0, 0, 0), rx=math.pi / 2, s=(1, .55, 1)); to_obj(hull, 'hull', M['hull'], True, ship).location = G(0, -.6, 0)
deck = box(3.2, .2, 12, .05); xf(deck, (0, .15, 0)); to_obj(deck, 'deck', M['wood'], parent=ship)
for z in (-4, 0, 4):
    p = cyl(.1, .1, 6.5, 8); xf(p, (0, 0, z)); to_obj(p, 'mast', M['woodD'], parent=ship)
env = sphere(1, 32, 18); xf(env, (0, 8.8, 0), s=(4.2, 3.6, 10)); to_obj(env, 'envelope', M['env'], True, ship)
for z in (-6, -2, 2, 6):
    f = (1 - (z / 10) ** 2) ** .5
    t = torus(1, .045, 40, 6); bmesh.ops.scale(t, vec=(4.2 * f + .04, 3.6 * f + .04, 1), verts=t.verts)
    bmesh.ops.rotate(t, verts=t.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
    # 回したあと：元の y（3.6）が上下に。位置へ
    bmesh.ops.translate(t, vec=G(0, 8.8, z), verts=t.verts)
    to_obj(t, 'envband', M['envS'], parent=ship)
for s in (-1, 1):
    fin = box(.15, 3, 2.6, .05); xf(fin, (s * 1.8, 7.4, -9.2), rz=s * .7); to_obj(fin, 'fin', M['envS'], parent=ship)
    for k in range(3):
        rp = cyl(.025, .025, 4.6, 4); xf(rp, (s * 1.4, 1.2, -4 + k * 4), rz=-s * .5); to_obj(rp, 'rope', M['rope'], parent=ship)
    pr = box(.1, 1.6, .25); xf(pr, (s * 2.3, 2.6, -6.6)); to_obj(pr, 'prop', M['brass'], parent=ship)
    hb = cyl(.2, .2, .6, 10); xf(hb, (s * 2.3, 2.6, -6.3), rx=math.pi / 2); to_obj(hb, 'hub', M['brass'], parent=ship)
sail = box(.05, 3, 2.4); xf(sail, (0, 2.6, 4)); to_obj(sail, 'sail', M['sail'], parent=ship)
cab = box(2.4, 1.8, 3, .08); xf(cab, (0, .3, -3.6)); to_obj(cab, 'cabin', M['woodD'], parent=ship)
for z in (-4.4, -2.8):
    w = box(2.45, .6, .7); xf(w, (0, 1.1, z)); to_obj(w, 'cabwin', M['lamp'], parent=ship)
fig = sphere(.35, 14, 10); xf(fig, (0, .4, 7.1)); to_obj(fig, 'figure', M['gold'], True, ship)

# ---------- 参道（桟橋から中央の広場へ）----------
put(box(5.2, .06, 34), 'path', M['stone'], (0, 0, 32))
for z in range(16, 49, 2):
    for s in (-1, 1): put(box(.5, .22, 1.8, .06), 'curb', M['stone2'], (s * 2.85, 0, z + .5))
for i in range(15):
    for j in range(3):
        if R.random() < .5: put(box(1.6, .02, .9), 'slab', M['stone2'], (-1.7 + j * 1.7, .06, 16.5 + i * 2.2 + R.random() * .4))
# 石灯籠
def toro(x, z, name):
    put(cyl(.5, .6, .4, 6), name + 'a', M['stone2'], (x, 0, z)); put(cyl(.18, .18, 1.4, 8), name + 'b', M['stone2'], (x, .4, z))
    put(cyl(.55, .4, .25, 6), name + 'c', M['stone2'], (x, 1.8, z)); put(box(.7, .6, .7), name + 'd', M['stone'], (x, 2.05, z))
    put(box(.72, .4, .72), name + 'e', M['lamp'], (x, 2.15, z)); put(cyl(.75, .1, .55, 6), name + 'f', M['stone2'], (x, 2.65, z))
    put(sphere(.14, 8, 6), name + 'g', M['stone2'], (x, 3.25, z))
for z in (47, 40, 17):
    for s in (-1, 1): toro(s * 4.2, z, 'toro')

# 鳥居（参道の入口）
def torii(x, z, sc=1., name='torii'):
    for s in (-1, 1):
        put(cyl(.42 * sc, .36 * sc, 8 * sc, 18), name + 'P', M['red'], (x + s * 3.3 * sc, 0, z), smooth=True)
        put(cyl(.55 * sc, .55 * sc, .6 * sc, 18), name + 'F', M['black'], (x + s * 3.3 * sc, 0, z), smooth=True)
    put(box(8.2 * sc, .5 * sc, .55 * sc, .04), name + 'N', M['red'], (x, 6.3 * sc, z))
    kas = box(10.4 * sc, .55 * sc, .8 * sc, .05); bmesh.ops.bevel(kas, geom=kas.edges[:], offset=.02, segments=1, affect='EDGES')
    # 笠木：両はしを反らせる
    for v in kas.verts:
        gx = v.co.x; v.co.z += (abs(gx) / (5.2 * sc)) ** 2 * .55 * sc
    put(kas, name + 'K', M['black'], (x, 7.7 * sc, z))
    put(box(9.6 * sc, .35 * sc, .7 * sc), name + 'K2', M['red'], (x, 7.35 * sc, z))
    put(box(.4 * sc, 1.3 * sc, .3 * sc), name + 'G', M['red'], (x, 6.8 * sc, z))
    put(box(1.3 * sc, .9 * sc, .12 * sc), name + 'Gb', M['black'], (x, 6.6 * sc, z + .22 * sc))
torii(0, 44, 1., 'torii')

# ---------- 駒の回廊：世界のゲームの像（参道の両わき）----------
def pedestal(x, z, n):
    put(box(3, .6, 3, .06), 'ped%d' % n, M['stone2'], (x, 0, z)); put(box(2.5, .5, 2.5, .05), 'ped%db' % n, M['marble'], (x, .6, z))
    put(box(2.7, .12, 2.7, .03), 'ped%dc' % n, M['gold'], (x, 1.1, z))
Y0 = 1.22
def shogi_piece_bm(w, h, t):
    pts = [(-w / 2, 0), (w / 2, 0), (w * .38, h * .78), (0, h), (-w * .38, h * .78)]
    bm = bmesh.new(); f = [bm.verts.new((x, -t / 2, y)) for x, y in pts]; b = [bm.verts.new((x * .9, t / 2, y * .95)) for x, y in pts]
    bm.faces.new(f[::-1]); bm.faces.new(b)
    for i in range(5): bm.faces.new((f[i], f[(i + 1) % 5], b[(i + 1) % 5], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(w, h) * .03, segments=2, affect='EDGES', profile=.5, clamp_overlap=True)
    return bm
def chess_king_bm(H):
    k = H / 6
    return lathe([(0, 0), (1.05 * k, 0), (1.05 * k, .25 * k), (.85 * k, .45 * k), (.9 * k, .6 * k), (.55 * k, .9 * k), (.42 * k, 2.4 * k), (.38 * k, 3.4 * k), (.7 * k, 3.6 * k), (.7 * k, 3.75 * k), (.45 * k, 3.9 * k), (.62 * k, 4.6 * k), (.72 * k, 4.9 * k), (.5 * k, 5.05 * k), (0, 5.1 * k)], 28)
def pawn_bm(H):
    k = H / 4
    return lathe([(0, 0), (1 * k, 0), (1 * k, .25 * k), (.8 * k, .45 * k), (.45 * k, .8 * k), (.32 * k, 2.1 * k), (.6 * k, 2.25 * k), (.6 * k, 2.4 * k), (.3 * k, 2.55 * k), (.55 * k, 2.9 * k), (.62 * k, 3.25 * k), (.5 * k, 3.65 * k), (.25 * k, 3.9 * k), (0, 4 * k)], 24)
def chess_piece(kind, H):
    k = H / 5
    if kind == 'K': b = chess_king_bm(H); c1 = box(.18 * k, .9 * k, .18 * k); xf(c1, (0, 5.05 * k, 0)); c2 = box(.6 * k, .18 * k, .18 * k); xf(c2, (0, 5.5 * k, 0)); xf(b, (0, 0, 0)); return [b, c1, c2]
    if kind == 'Q':
        b = lathe([(0, 0), (1 * k, 0), (1 * k, .25 * k), (.8 * k, .45 * k), (.5 * k, .85 * k), (.36 * k, 2.6 * k), (.66 * k, 2.8 * k), (.66 * k, 2.95 * k), (.42 * k, 3.1 * k), (.7 * k, 4.2 * k), (.5 * k, 4.3 * k), (0, 4.35 * k)], 28)
        out = [b]
        for i in range(8):
            a = i / 8 * math.tau; s = sphere(.14 * k, 10, 6); xf(s, (math.cos(a) * .66 * k, 4.3 * k, math.sin(a) * .66 * k)); out.append(s)
        s = sphere(.2 * k, 12, 8); xf(s, (0, 4.6 * k, 0)); out.append(s); return out
    if kind == 'R':
        b = lathe([(0, 0), (1 * k, 0), (1 * k, .25 * k), (.8 * k, .45 * k), (.6 * k, .85 * k), (.55 * k, 2.9 * k), (.8 * k, 3.1 * k), (.8 * k, 3.7 * k), (0, 3.7 * k)], 24)
        out = [b]
        for i in range(6):
            a = (i + .5) / 6 * math.tau; m = box(.36 * k, .45 * k, .3 * k); xf(m, (math.cos(a) * .66 * k, 3.7 * k, math.sin(a) * .66 * k), ry=-a); out.append(m)
        return out
    if kind == 'N':
        b = lathe([(0, 0), (1 * k, 0), (1 * k, .25 * k), (.8 * k, .45 * k), (.7 * k, .9 * k), (0, .9 * k)], 24)
        head = [(-.55, 0), (.6, 0), (.7, 1.2), (.4, 2.2), (.75, 2.7), (.9, 3.1), (.2, 3.4), (-.3, 3.6), (-.75, 2.6), (-.6, 1.4)]
        h = prism([(x * k, y * k) for x, y in head], .7 * k, bev=.05 * k)
        # prism は xz 平面 → 横に立てる
        bmesh.ops.rotate(h, verts=h.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
        bmesh.ops.translate(h, vec=(0, -.35 * k, .9 * k), verts=h.verts)
        return [b, h]
    return [pawn_bm(H)]
def die_bm(s):
    b = box(s, s, s, s * .14, 3); return b

# 8つの像
GAL = [(-6.5, 34, 'shogi'), (6.5, 34, 'chess'), (-6.5, 30, 'xiangqi'), (6.5, 30, 'go'), (-6.5, 26, 'tavla'), (6.5, 26, 'oware'), (-6.5, 22, 'bowling'), (6.5, 22, 'darts')]
for n, (x, z, kind) in enumerate(GAL):
    pedestal(x, z, n); face = math.pi / 2 if x < 0 else -math.pi / 2
    if kind == 'shogi':
        put_obj(shogi_piece_bm(1.7, 2.3, .5), 'kanji_王将_%d' % n, M['shogiB'], (x, Y0, z), ry=face)
    elif kind == 'chess':
        for i, b in enumerate(chess_piece('K', 3.2)): put(b, 'cking%d' % i, M['marble'], (x, Y0, z), smooth=i == 0)
    elif kind == 'xiangqi':
        b = cyl(1.1, 1.1, .45, 36); xf(b, (0, 0, -.22), rx=math.pi / 2); put_obj(b, 'kanji_帥_%d' % n, M['ivory'], (x, Y0 + 1.15, z), ry=face, smooth=True)
        t = torus(1.0, .06, 36, 6); put(t, 'xqring', M['red'], (x, Y0 + 1.15, z), rx=math.pi / 2, ry=face)
        put(box(.7, .25, .7), 'xqstand', M['woodD'], (x, Y0, z))
    elif kind == 'go':
        put(lathe([(0, 0), (.6, 0), (1.05, .25), (1.2, .7), (1.0, .95), (0, .95)], 28), 'gobowl', M['woodD'], (x, Y0, z), smooth=True)
        for i in range(9):
            a = i * 2.4; r = .3 + (i % 3) * .25; s = sphere(.32, 16, 8); bmesh.ops.scale(s, vec=(1, 1, .45), verts=s.verts)
            put(s, 'gostone', M['black'] if i % 2 else M['marble'], (x + math.cos(a) * r, Y0 + 1.0 + (i // 3) * .12, z + math.sin(a) * r), smooth=True)
    elif kind == 'tavla':
        for i, (dx, dz, ry) in enumerate([(-.5, .2, .3), (.55, -.3, .9)]):
            put(die_bm(1.1), 'die%d' % i, M['dieW'], (x + dx, Y0, z + dz), ry=ry, smooth=False)
            pips = [(0, 0)] if i == 0 else [(-.25, -.25), (.25, .25), (0, 0), (-.25, .25), (.25, -.25)]
            for px, pz in pips:
                p = sphere(.1, 10, 6); put(p, 'pip', M['dieR'] if i == 0 else M['dieDot'], (x + dx + math.cos(ry) * px + math.sin(ry) * pz, Y0 + 1.1, z + dz - math.sin(ry) * px + math.cos(ry) * pz))
    elif kind == 'oware':
        put(box(2.3, .5, 1.1, .12, 2), 'oware', M['wood'], (x, Y0, z))
        for c in range(6):
            for r in (-1, 1):
                put(cyl(.15, .15, .06, 12), 'owcup', M['woodD'], (x - .95 + c * .38, Y0 + .48, z + r * .26))
                for q in range(3): put(sphere(.06, 8, 5), 'owseed', M['jade'], (x - .95 + c * .38 + (q - 1) * .06, Y0 + .53, z + r * .26 + (q % 2) * .05))
    elif kind == 'bowling':
        pin = lathe([(0, 0), (.32, 0), (.42, .5), (.5, 1.1), (.42, 1.6), (.2, 2.1), (.17, 2.35), (.26, 2.7), (.25, 2.95), (.12, 3.1), (0, 3.12)], 24)
        put(pin, 'bpin', M['pin'], (x, Y0, z), smooth=True)
        for y in (2.22, 2.42): put(torus(.2, .03, 24, 6), 'bpinR', M['pinR'], (x, Y0 + y, z), rx=0)
        put(sphere(.55, 24, 14), 'bball', M['black'], (x + .75, Y0 + .55, z + .5), smooth=True)
    elif kind == 'darts':
        cols = [M['dart1'], M['dart2']]
        for i in range(20):
            a0 = i / 20 * math.tau; b = bmesh.new(); seg = 3; vs = [b.verts.new((0, 0, 0))]
            for q in range(seg + 1):
                a = a0 + q / seg * math.tau / 20; vs.append(b.verts.new((math.cos(a) * 1.15, math.sin(a) * 1.15, 0)))
            for q in range(seg): b.faces.new((vs[0], vs[q + 1], vs[q + 2]))
            xf(b, (0, 0, 0), rx=-math.pi / 2); put(b, 'dseg', cols[i % 2], (x, Y0 + 1.5, z), ry=face)
        for rr, w, cc in ((1.15, .1, 'dart3'), (.72, .08, 'dart4'), (.12, .12, 'dart3')):
            t = torus(rr, w / 2, 40, 4); put(t, 'dring', M[cc], (x + (.03 if x < 0 else -.03), Y0 + 1.5, z), rx=math.pi / 2, ry=face)
        put(cyl(1.35, 1.35, .14, 40), 'dback', M['black'], (x - (.1 if x < 0 else -.1), Y0 + 1.5, z), rz=math.pi / 2)
        put(box(.3, .9, .3), 'dstand', M['woodD'], (x, Y0, z))

# ---------- 中央の広場（地球儀の噴水）----------
put(cyl(12.5, 12.5, .05, 64), 'plaza', M['stone'], (0, 0, 0))
for k, rr in enumerate((12.2, 8.6, 5.2)):
    put(torus(rr, .12, 64, 4), 'pring', M['gold'] if k == 1 else M['paveD'], (0, .05, 0), s=(1, .3, 1))
for i in range(16):
    a = i / 16 * math.tau
    b = box(.25, .02, 3.3); put(b, 'pray', M['paveD'], (math.cos(a) * 6.9, .05, math.sin(a) * 6.9), ry=-a + math.pi / 2)
put(cyl(4.2, 4.4, .7, 48), 'fbasin', M['marble'], (0, 0, 0), smooth=True)
put(cyl(3.9, 3.9, .05, 48), 'fwater', M['water'], (0, .55, 0))
put(cyl(.6, .9, 2.2, 24), 'fcol', M['marble'], (0, .5, 0), smooth=True)
put(lathe([(0, 0), (1.4, 0), (1.7, .2), (1.6, .35), (0, .35)], 32), 'fbowl', M['gold'], (0, 2.6, 0), smooth=True)
globe = put_obj(sphere(1.5, 32, 18), 'globe', M['marble'], (0, 4.6, 0), smooth=True)
put(torus(1.85, .07, 48, 6), 'globeRing', M['gold'], (0, 4.6, 0), rx=.4)

# ---------- 西のテラス：大きな将棋盤 ----------
put(box(13, .06, 3.6), 'wpath', M['stone'], (-18.5, 0, 0))
SX, SZ, CS = -31, 0, 2.0
put(box(9 * CS + 1.2, .3, 9 * CS + 1.2, .08), 'shogiBoard', M['woodD'], (SX, -.25, SZ))
put(box(9 * CS, .07, 9 * CS), 'shogiTop', M['shogiB'], (SX, .02, SZ))
for i in range(10):
    put(box(.06, .02, 9 * CS), 'sl', M['line'], (SX - 9 * CS / 2 + i * CS, .09, SZ)); put(box(9 * CS, .02, .06), 'sl', M['line'], (SX, .09, SZ - 9 * CS / 2 + i * CS))
for (a, b) in ((3, 3), (3, 6), (6, 3), (6, 6)):
    put(sphere(.13, 8, 6), 'star', M['line'], (SX - 9 * CS / 2 + a * CS, .09, SZ - 9 * CS / 2 + b * CS))
SH = [(4, 0, '王', 1), (3, 0, '金', 1), (5, 0, '銀', 1), (4, 2, '歩', 1), (2, 1, '桂', 1), (4, 6, '飛', 0), (6, 5, '角', 0), (3, 2, '金', 0), (7, 8, '香', 0), (5, 7, '歩', 0)]
for n, (c, r, ch, enemy) in enumerate(SH):
    x = SX - 9 * CS / 2 + (8 - c + .5) * CS * 1 - 0 if False else SX + (4 - c) * CS
    z = SZ - 9 * CS / 2 + (r + .5) * CS
    hgt = 1.9 if ch in '王玉飛角' else 1.6
    put_obj(shogi_piece_bm(1.35 if hgt > 1.7 else 1.15, hgt, .45), 'kanji_%s_%d' % (ch, n), M['shogiB'], (x, .09, z), ry=math.pi if enemy else 0)
# ---------- 東のテラス：大きなチェス盤 ----------
put(box(13, .06, 3.6), 'epath', M['stone'], (18.5, 0, 0))
CX, CZ, CC = 31, 0, 2.2
put(box(8 * CC + 1.2, .3, 8 * CC + 1.2, .08), 'chessBoard', M['woodD'], (CX, -.25, CZ))
for f in range(8):
    for r in range(8):
        put(box(CC, .07, CC), 'csq', M['checkW'] if (f + r) % 2 else M['checkB'], (CX - 4 * CC + (f + .5) * CC, .02, CZ - 4 * CC + (r + .5) * CC))
CH = [('K', 4, 0, 1), ('R', 0, 0, 1), ('Q', 3, 1, 0), ('N', 6, 2, 1), ('P', 5, 1, 1), ('P', 6, 1, 1), ('K', 6, 7, 0), ('R', 7, 4, 0), ('P', 3, 3, 0), ('N', 2, 5, 0)]
for n, (kd, f, r, black) in enumerate(CH):
    x = CX - 4 * CC + (f + .5) * CC; z = CZ - 4 * CC + (r + .5) * CC
    H = {'K': 3.4, 'Q': 3.1, 'R': 2.5, 'N': 2.6, 'P': 1.9}[kd]
    for i, b in enumerate(chess_piece(kd, H)): put(b, 'cp%d_%d' % (n, i), M['black'] if black else M['marble'], (x, .09, z), ry=math.pi if not black else 0, smooth=i == 0)

# ---------- 北：ボウリングのレーンの橋（中央の広場 → 祭壇の島）----------
BZ0, BZ1 = -12, -47
L = BZ0 - BZ1
put(box(4.2, .5, L, .04), 'bridge', M['woodD'], (0, -.45, (BZ0 + BZ1) / 2))
put(box(2.4, .06, L), 'lane', M['lane'], (0, 0, (BZ0 + BZ1) / 2))
for i in range(14):
    put(box(2.4 / 14 - .015, .062, L), 'board', mat('lane%d' % (i % 3), ['#d8b07a', '#cca46c', '#e0bc88'][i % 3], .25), (-1.2 + (i + .5) * 2.4 / 14, 0, (BZ0 + BZ1) / 2))
for s in (-1, 1):
    put(box(.45, .04, L), 'gutter', M['gut'], (s * 1.45, -.02, (BZ0 + BZ1) / 2))
    put(box(.15, .9, L), 'brail', M['woodD'], (s * 2.05, 0, (BZ0 + BZ1) / 2))
    for z in range(int(BZ1), int(BZ0) + 1, 4): put(cyl(.1, .1, 1.3, 8), 'bpost', M['brass'], (s * 2.05, 0, z)); put(sphere(.16, 10, 6), 'bknob', M['lamp'], (s * 2.05, 1.35, z))
for i in range(7):  # 矢印（スパット）
    tri = bmesh.new(); vs = [tri.verts.new(v) for v in ((-.12, 0, 0), (.12, 0, 0), (0, -.45, 0))]; tri.faces.new(vs)
    put(tri, 'spat', M['red'], (-.9 + i * .3, .07, -22 + abs(i - 3) * .45))
for k, (dx, dz) in enumerate([(0, 0), (-1, 1), (1, 1), (-2, 2), (0, 2), (2, 2), (-3, 3), (-1, 3), (1, 3), (3, 3)]):
    # 橋のおわりの両わきに、大きなピンの柱
    pass
for s in (-1, 1):
    for k in range(3):
        z = BZ1 + 1 - k * 1.4; x = s * (4.2 + k * .9)
        pin = lathe([(0, 0), (.45, 0), (.6, .7), (.7, 1.6), (.6, 2.3), (.28, 3.0), (.24, 3.35), (.36, 3.85), (.35, 4.2), (.17, 4.42), (0, 4.45)], 24)
        put(pin, 'gpin', M['pin'], (x, 0, z), smooth=True)
        for y in (3.15, 3.42): put(torus(.27, .04, 24, 6), 'gpinR', M['pinR'], (x, y, z))

# ---------- 祭壇の島：円い舞台・柱・門 ----------
AZ = -60
for k, (rr, h) in enumerate(((13, .04), (11.5, .08), (10, .12))):
    put(cyl(rr, rr, h, 64), 'dais%d' % k, M['marble'] if k == 2 else M['stone'], (0, 0 if k == 0 else 0, AZ), smooth=False)
put(cyl(9.4, 9.4, .02, 64), 'daisTop', M['paveD'], (0, .12, AZ))
# 舞台の上の大きな盤の模様（8×8 の市松）
for f in range(8):
    for r in range(8):
        if (f + r) % 2: put(box(1.5, .02, 1.5), 'dsq', M['marble'], (-6 + (f + .5) * 1.5, .14, AZ - 6 + (r + .5) * 1.5))
put(torus(9.6, .14, 64, 6), 'daisRing', M['gold'], (0, .12, AZ), s=(1, .4, 1))
for i in range(10):
    a = i / 10 * math.tau + math.pi / 10
    if abs(math.sin(a) - 1) < .2: continue
    x, z = math.cos(a) * 11.6, AZ + math.sin(a) * 11.6
    put(cyl(.75, .75, .5, 16), 'colB', M['stone2'], (x, 0, z)); put(cyl(.55, .5, 9, 20), 'col', M['marble'], (x, .5, z), smooth=True)
    for q in range(5): put(torus(.56, .05, 20, 4), 'colR', M['gold'], (x, 1.5 + q * 1.8, z))
    put(cyl(.6, .85, .5, 16), 'colC', M['gold'], (x, 9.5, z), smooth=True)
    sym = ['王', 'K', 'Q', '帥', '●', '⚀', '🎳', '◎', '王', 'K'][i]
    put(sphere(.55, 16, 10), 'colOrb', M['crystal'], (x, 10.7, z))
# 奥の大きな門（いろいろな国のアーチを重ねた形）
GZ = AZ - 13.5
for s in (-1, 1):
    put(box(2.4, 16, 2.4, .1), 'gateP', M['marble'], (s * 7.4, 0, GZ)); put(box(2.8, .6, 2.8, .05), 'gatePb', M['gold'], (s * 7.4, 16, GZ))
    put(chess_king_bm(4.5), 'gateKing', M['gold'], (s * 7.4, 16.6, GZ), smooth=True)
arch = bmesh.new()
for i in range(25):
    a = math.pi * i / 24; pass
outer = [(math.cos(math.pi * i / 24) * 7.4, 11 + math.sin(math.pi * i / 24) * 6.5) for i in range(25)]
inner = [(math.cos(math.pi * i / 24) * 5.6, 11 + math.sin(math.pi * i / 24) * 4.8) for i in range(25)][::-1]
poly = outer + inner
ab = prism([(x, y) for x, y in poly], 1.6)  # xz 平面 → 縦に立てる
bmesh.ops.rotate(ab, verts=ab.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
put(ab, 'gateArch', M['marble'], (0, 0, GZ - .8))
for i in range(13):
    a = math.pi * i / 12; put(box(.5, .5, .5), 'archGem', M['gold'], (math.cos(a) * 6.5, 11 + math.sin(a) * 5.65, GZ + 1.0), rz=a)

put(box(18.6, .7, 3.2, .1), 'gateBeam2', M['black'], (0, 17.9, GZ))
# 舞台への階段（橋から）

# ---------- 桜の木 ----------
def sakura(x, z, s, n):
    put(cyl(.35 * s, .5 * s, 3.2 * s, 8), 'trunk%d' % n, M['bark'], (x, 0, z), smooth=True)
    for k, (dx, dy, dz, r) in enumerate([(0, 4.2, 0, 2.4), (1.6, 3.6, .6, 1.7), (-1.5, 3.8, -.4, 1.8), (.4, 5.4, -.8, 1.6), (-.6, 3.4, 1.4, 1.5), (.9, 4.4, -1.6, 1.5)]):
        br = cyl(.15 * s, .22 * s, 2.2 * s, 6); xf(br, (0, 0, 0), rz=-math.atan2(dx, 2.5) * .9, rx=math.atan2(dz, 2.5) * .9); put(br, 'branch', M['bark'], (x, 2.4 * s, z))
        b = ico(r * s, 2)
        for v in b.verts:
            v.co *= 1 + noise.noise(v.co * .9 + Vector((n, k, 0))) * .28
        def sc(co, n=n):
            q = noise.noise(co * .7) * .5 + .5
            return (1.0, .55 + .2 * q, .7 + .15 * q) if (n % 3) else (1.0, .68 + .15 * q, .8 + .1 * q)
        put(b, 'blossom%d_%d' % (n, k), M['sakura'], (x + dx * s, dy * s, z + dz * s), smooth=True, vcols=sc)
TREES = [(-16, 12, 1.), (16, 12, 1.05), (-14, -10, .95), (14, -10, 1.), (-24, 30, 1.2), (24, 30, 1.15), (-34, 18, 1.), (34, 18, 1.), (-36, -16, 1.1), (36, -16, 1.05), (-11, 40, .8), (11, 40, .85), (-10.5, -71, .9), (10.5, -71, .9)]
for n, (x, z, s) in enumerate(TREES): sakura(x, z, s, n)
# 浮島の上の木
for n, (x, y, z, r, k) in enumerate(ISL):
    sakura(x + 1, z, .7 + (n % 3) * .15, 100 + n)
# 岩と草のかたまり
for n in range(30):
    a = R.random() * math.tau; rr = .72 + R.random() * .2
    x, z = math.cos(a) * rr * 48, 10 + math.sin(a) * rr * 38
    if abs(x) < 6 and z > 10: continue
    if abs(z) < 12 and abs(x) > 20: continue
    b = ico(.6 + R.random() * 1.2, 1)
    for v in b.verts: v.co *= 1 + noise.noise(v.co * 2 + Vector((n, 0, 0))) * .3
    put(b, 'rock', M['stone2'], (x, 0, z), s=(1, .6, 1))

export('/home/claude/bl/island.glb')
import os; print('SIZE', os.path.getsize('/home/claude/bl/island.glb'))

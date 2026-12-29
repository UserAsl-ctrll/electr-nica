"""Dron FPV de carreras, abierto: carbono, motores sin escobillas, electrónica y batería."""
import math

import bmesh
import bpy

import kit
from kit import ALU, COPPER, GOLD, PLASTIC, STEEL, TIN, Frame, Pcb, carbon, mat, round_rect
from parts import RUBBER_WIRE, buzzer, cap, choke, diode, elco, heatsink, jst, led_smd, qfn, qfp, res, scatter, screw, so8fet, soic, sot23, standoff, xt60


def blade(R=44, hub=4.5):
    """Pala con torsión y perfil: ancha en el centro, fina en la punta."""
    bm = bmesh.new()
    rings = []
    N, M = 26, 14
    for i in range(N + 1):
        t = i / N
        r = hub - 1 + (R - hub + 1) * t
        chord = 9.5 * (0.5 + 0.9 * math.sin(math.pi * min(1, t * 0.8 + 0.1)) ** 0.8) * (1 if t < 0.93 else max(0.12, math.sqrt(1 - ((t - 0.93) / 0.07) ** 2)))
        ang = math.radians(32 * (1 - t) ** 1.2 + 9)
        th = 0.9 * (1 - 0.6 * t)
        ring = []
        for j in range(M):
            a = 2 * math.pi * j / M
            u, v = chord / 2 * math.cos(a), th / 2 * math.sin(a) + 0.5 * math.cos(a) ** 2 * -1
            ring.append(bm.verts.new((r, u * math.cos(ang) - v * math.sin(ang) + 1.5 * math.sin(math.pi * t), u * math.sin(ang) + v * math.cos(ang))))
        rings.append(ring)
    for p, q in zip(rings, rings[1:]):
        for j in range(M):
            bm.faces.new((p[j], p[(j + 1) % M], q[(j + 1) % M], q[j]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit._finish(bm, 60)


def motor(f, tone='#e0662a', prop=None):
    dark = mat('#26272c', 0.9, 0.35)
    f.lathe([(0, 0), (9.5, 0), (10, 0.5), (10, 2.4), (6, 3.6), (6, 5), (0, 5)], dark)
    for i in range(12):  # bobinado
        g = f.at(0, 0, 7.4, i * 30)
        pts = []
        for k in range(0, 7 * 12 + 1):
            t = 2 * math.pi * k / 12
            pts.append((4.6 + 4.6 * k / 84, 1.45 * math.cos(t), 2.5 * math.sin(t)))
        g.tube(pts, 0.36, mat('#c9692f', 1, 0.28), res=3)
        g.box(1.2, 4.6, 4.6, mat('#3a3b40', 0.8, 0.5), 10, 0, -2.3, bevel=0.2)
    f.lathe([(11.2, 5.2), (12.6, 5.2), (13, 5.6), (13, 13.2), (12.4, 14), (11.2, 14.2)], mat(tone, 0.9, 0.28), seg=96)
    f.lathe([(11.2, 5.4), (11.2, 13.8)], mat('#8e9096', 1, 0.35), seg=96)
    wedge = [tuple((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))) for r, a in ((5.4, -18), (10.6, -22), (11.1, -11), (11.2, 0), (11.1, 11), (10.6, 22), (5.4, 18))]
    holes = []
    for i in range(6):
        c, s = math.cos(math.pi / 3 * i), math.sin(math.pi / 3 * i)
        holes.append(tuple((x * c - y * s, x * s + y * c) for x, y in wedge))
    f.prism([(12.7 * math.cos(math.pi * 2 * i / 72), 12.7 * math.sin(math.pi * 2 * i / 72)) for i in range(72)], 1.3, mat(tone, 0.9, 0.28), z=13.4, bevel=0.2, holes=holes)
    f.cyl(4.6, 1.2, mat('#d9dadd', 1, 0.3), z=14.4, bevel=0.3)
    f.cyl(2.4, 10, STEEL(), z=14.6, bevel=0.2)
    if prop:
        me = blade()
        for i in range(3):
            f.at(0, 0, 18.4, prop + i * 120).put(me, mat('#1fa9a3', 0, 0.16, glass=0.6, ior=1.3, wear=0.03))
        f.cyl(5.4, 5, mat('#1fa9a3', 0, 0.2, glass=0.35), z=15.8, bevel=0.6)
        f.prism([(4 * math.cos(math.radians(60 * i)), 4 * math.sin(math.radians(60 * i))) for i in range(6)], 3.6, mat('#d9542a', 0.9, 0.3), z=20.8, bevel=0.3)
        f.cyl(2.3, 5.4, STEEL(), z=20.6, bevel=0.5)


def build():
    w = Frame()
    a = {}
    cf = carbon()
    z0 = 9
    body = [(-19, -72), (19, -72), (24, -64), (24, 62), (19, 72), (-19, 72), (-24, 62), (-24, -64)]
    w.prism(body, 3, cf, z=z0, bevel=0.35)
    spots = {}
    for i, (sx, sy) in enumerate(((-1, 1), (1, 1), (-1, -1), (1, -1))):
        ang = math.degrees(math.atan2(sy, sx))
        x, y = sx * 66, sy * 60
        L = math.hypot(x, y)
        ang = math.degrees(math.atan2(y, x))
        g = w.at(0, 0, z0 - 4, ang)
        arm = [(12, -7.5), (40, -6), (L - 14, -6), (L - 9, -11), (L + 6, -11), (L + 13, -5), (L + 13, 5), (L + 6, 11), (L - 9, 11), (L - 14, 6), (40, 6), (12, 7.5)]
        g.prism(arm, 4.2, cf, bevel=0.5)
        m = w.at(x, y, z0 + 0.3)
        motor(m, prop=(35 if sx < 0 else 80) if sy > 0 else None)
        w.at(x, y, 0).cyl(4, z0 - 3.4, kit.RUBBER(), bevel=0.8)
        for k, c in enumerate(('#17181c',) * 3):  # tres cables del motor por el brazo
            n = (k - 1) * 2.1
            p0 = w.at(0, 0, z0, ang).world(L - 10, n, 3)
            p1 = w.at(0, 0, z0, ang).world(L - 24, n, 1.6)
            p2 = w.at(0, 0, z0, ang).world(37, n, 1.6)
            e = (sx * 17.5, sy * 8 - 22 + (k - 1) * 3.6, z0 + 9)
            w.tube([tuple(p0), tuple(p1), tuple(p2), (sx * 24, (p2.y + e[1]) / 2, z0 + 8), e], 0.95, RUBBER_WIRE(c))
        spots[(sx, sy)] = m.world(0, 0, 12)
    a['motor-mosfet'] = spots[(-1, -1)]
    # ---- Variador 4 en 1 ----
    hs = [(-15.25, 15.25, 1.8), (15.25, 15.25, 1.8), (-15.25, -15.25, 1.8), (15.25, -15.25, 1.8)]
    e = Pcb(w, 42, 44, 'negro', y=-22, z=z0 + 8, holes=hs, r=3, seed=21, reach=20, grid=0.3, px=36)
    for hx, hy, _ in hs:
        standoff(e.at(hx, hy, -5), 4.6, tone='#2a2b30')
        screw(e.at(hx, hy), 2.6, 1.6)
    for s in (-1, 1):
        for q in (-1, 1):
            for k in range(3):
                e.at(s * 18.6, q * 8 + (k - 1) * 3.6).pad(0, 0, 3.6, 2.8)
                for r in range(2):
                    so8fet(e.at(s * (12.6 - r * 5.6), q * 8 + (k - 1) * 4.05, 0, 90), ['4N04'] if r else ['TPN2R'], 3.3, 3.3)
    a['diodo-volante'] = e.world(9.8, -12, 1)
    for s in (-1, 1):
        qfn(e.at(0, s * 8), 5, ['BLHeli', 'G071'], 7, 0.5, size=0.85)
    # Medida de corriente y toma de batería
    g = e.at(0, -18)
    res(g.at(0, 1.4), 'R0005', '2512')
    soic(e.at(0, 0.2), 8, ['INA186'], size=0.8, bw=3)
    a['corriente'] = e.world(0, -14, 1)
    for s in (-1, 1):
        e.at(s * 7.6, -19.4).pad(0, 0, 5.6, 4.4)
    scatter(e, (-5, -13, 5, 20), 26, 5, ('0402', '0402', '0603'), avoid=[(-4, 4, 4, 12), (-4, -12, 4, -4), (-4.4, -3.6, 4.4, 4)])
    e.finish()
    # ---- Controladora ----
    f = Pcb(w, 37, 37, 'negro', y=26, z=z0 + 8, holes=hs, r=4, seed=8, reach=18, grid=0.3, px=36)
    for hx, hy, _ in hs:
        standoff(f.at(hx, hy, -5), 4.6, tone='#2a2b30')
        screw(f.at(hx, hy), 2.6, 1.6)
    qfp(f.at(-1, 2, 0, 45), 10, 10, 16, 16, 0.5, ['STM32', 'F722', 'RET6'], h=1.4, size=1.15)
    choke(f.at(9.5, -6), 5, 3, '100')
    diode(f.at(9.4, 0.4), 'SS34', 3.4, 2, 1.6)
    soic(f.at(1.5, -10.4), 8, ['MP2338'], size=0.75, bw=3)
    cap(f.at(14.6, -4, 0, 90), '1206')
    cap(f.at(14.6, 0.6, 0, 90), '0805')
    a['buck'] = f.world(8.6, -6, 2)
    f.ref('5V BEC', 9.4, 3.4, 1.1)
    qfn(f.at(-10.5, -5), 3, ['ICM'], 5, 0.4, size=0.7)
    led_smd(f.at(-10, 11), '#2a7bff', 1)
    for i in range(7):
        f.at(-17, 8 - i * 2.6).pad(0, 0, 2.2, 1.7)
        f.at(17, 8 - i * 2.6).pad(0, 0, 2.2, 1.7)
        f.at(-7.6 + i * 2.6, 17).pad(0, 0, 1.7, 2.2)
    scatter(f, (-14, -14, 14, 14), 34, 6, ('0402', '0402', '0603'), avoid=[(-9, -6, 7, 10), (5, -10, 17, 5), (-3, -14, 6, -7), (-13, -8, -8, -2), (-12, 9, -8, 13), (-19, -19, -11, -11), (11, -19, 19, -11), (-19, 11, -11, 19), (11, 11, 19, 19)])
    f.finish()
    ribbon = ['#d3221c', '#17181c', '#e8b423', '#e9e7e0', '#2f7d3b', '#2a5bc0']
    for i, c in enumerate(ribbon):
        x = -5 + i * 1.6
        w.tube([(x, 9.5, z0 + 9), (x, 7, z0 + 10.6), (x, 3, z0 + 10.8), (x, 0.6, z0 + 9.2)], 0.45, RUBBER_WIRE(c))
    # ---- Cámara ----
    for s in (-1, 1):
        pl = w.at(s * 11.6, 62, z0 + 3, 90, (90, 0))
        pl.prism([(-9, 0), (9, 0), (11, 8), (11, 20), (6, 25), (-5, 25), (-9, 18)], 1.8, mat('#c43a1c', 0.9, 0.3), z=-0.9, bevel=0.3, holes=[(2, 14, 1.6)])
        w.at(s * 12.6, 64, z0 + 17, 90 if s > 0 else -90, (90, 0)).cyl(2.6, 1.4, STEEL(), bevel=0.3)
    c = w.at(0, 64, z0 + 17, 0, (-58, 0))
    c.box(19, 19, 11, PLASTIC('#17181c'), z=-7, bevel=0.8, r=1.2)
    c.box(19.2, 19.2, 1, mat('#d4a43a', 0.9, 0.35), z=2.4, bevel=0.2, r=1.2)
    c.lathe([(0, 4), (8, 4), (8, 7), (7.2, 7.6), (7.2, 12), (7.8, 12.6), (7.8, 15.4), (7.2, 16), (6.2, 16), (5.6, 14.4), (0, 14.4)], PLASTIC('#0f1013', 0.3), seg=96)
    c.lathe([(0, 15.9), (2, 15.7), (4, 15.2), (5.7, 14.3)], mat('#1b1030', 0, 0.02, glass=0.55, coat=1, ior=1.7, wear=0), smooth=180)
    a['filtro-camara'] = c.world(0, 2, 15)
    for i, col in enumerate(('#d3221c', '#17181c', '#e8b423')):
        w.tube([(-2 + i * 2, 57, z0 + 12), (-2 + i * 2, 51, z0 + 9), (-2 + i * 2, 47, z0 + 10.5), (-1 + i * 2.6 - 2.5, 43.4, z0 + 9)], 0.6, RUBBER_WIRE(col))
    # ---- Transmisor de vídeo ----
    v = Pcb(w, 32, 23, 'negro', y=-59.5, z=z0 + 8, r=2, seed=4, grid=0.3, px=36)
    for sx in (-1, 1):
        standoff(v.at(sx * 13, 0, -5), 4.6, tone='#2a2b30')
    v.box(17, 15, 2.6, ALU(), x=3, y=0, bevel=0.3, r=0.6)
    ink = mat('#3a3c42', 0.2, 0.7, wear=0)
    v.text('5,8 GHz', 2.6, ink, 3, 2, 2.603)
    v.text('400 mW', 1.9, ink, 3, -2.4, 2.603)
    sot23(v.at(-9.6, 4.4), 'A19T')
    sot23(v.at(-9.6, -0.8), '702')
    res(v.at(-12.8, 2, 0, 90), '103', '0603')
    res(v.at(-9.6, -5, 0, 0), '103', '0603')
    v.ref('VTX ON', -9.6, 8.6, 1.2)
    a['interruptor-alto'] = (v.world(3, 0, 2.6), v.world(-9.6, 1, 1))
    v.finish()
    # Antena
    q = v.world(14, -9, 1.5)
    w.tube([tuple(q), (22, -78, z0 + 10), (24, -90, z0 + 18), (25, -98, z0 + 30)], 1.7, RUBBER_WIRE('#101114'))
    h = w.at(25, -99, z0 + 27, 0, (28, 0))
    h.lathe([(0, 0), (2.6, 0), (3, 4), (10.5, 6.5), (11.5, 9), (10.6, 13), (7, 16), (0, 17)], mat('#17181c', 0, 0.4), smooth=70)
    h.lathe([(10.75, 6.9), (11.62, 9), (11.4, 10)], mat('#1fa9a3', 0, 0.4))
    # ---- Toma de batería y condensador ----
    for k, (col, x) in enumerate((('#c81e1a', 7.6), ('#141418', -7.6))):
        p = e.world(x, -19.4, 1)
        w.tube([tuple(p), (28 + k * 1, -44 - k * 5, z0 + 13), (46, -50 - k * 6, 14), (62 + k * 2, -26 - k * 8, 7), (78, -14 - k * 7.4, 5.4)], 1.75, RUBBER_WIRE(col))
    xt60(w.at(79, -17.6, 5, 90, (90, 0)).at(0, 0, 0, 0))
    a['chispazo'] = w.world(80, -17.6, 6)
    # ---- Batería y alarma ----
    B = w.at(112, -62, 0, 78)
    wrap = mat('#1d2027', 0, 0.32, coat=0.3, grain=0.03, scale=0.4)
    B.box(76, 36, 30, wrap, bevel=2.4, r=3, seg=5)
    lab = mat('#e8b81f', 0, 0.35, coat=0.3)
    B.box(52, 36.3, 30.3, lab, x=4, z=-0.05, bevel=2.4, seg=5)
    dk = mat('#1b1c21', 0, 0.5, wear=0)
    B.text('1300', 13, dk, 2, 5, 30.26, font=kit.FONT)
    B.text('4S  14,8 V  95C', 4.6, dk, 4, -7, 30.26)
    B.text('mAh', 4, dk, 20, 1.8, 30.26)
    for k, col in enumerate(('#c81e1a', '#141418')):
        s = B.world(-37, 6 - k * 12, 20)
        w.tube([tuple(s), tuple(B.world(-46, 6 - k * 11, 17)), tuple(B.world(-54, 14 - k * 8, 7)), tuple(B.world(-48, 27 - k * 7.2, 5))], 1.75, RUBBER_WIRE(col))
    B.at(-49, 23.4, 5, 90, (90, 0)).at(0, 0, -1).box(16, 8, 15, mat('#e8b81f', 0, 0.42, sss=0.1), bevel=0.4)
    al = Pcb(w, 30, 20, 'azul', x=52, y=-100, z=4, rot=12, r=1.5, seed=6, grid=0.3, px=30)
    buzzer(al.at(7.6, 1))
    soic(al.at(-3.5, 1, 0, 90), 8, ['LM393'], size=0.8)
    led_smd(al.at(-11, 5), '#ff2a14', 1)
    res(al.at(-11, 1.6), '221')
    res(al.at(-11, -1.8), '473')
    res(al.at(-11, -5.2), '103')
    al.ref('BAT LOW', -9.6, 8.2, 1.4)
    for i in range(5):
        al.at(-5 + i * 2.54, -8.4).pad(0, 0, 1.6, 1.6, hole=0.8, shape='round')
        p = al.world(-5 + i * 2.54, -8.4, 0.5)
        s = B.world(-37, 12 - i * 2.2, 10)
        w.tube([tuple(p), (p.x + 2, p.y - 6, 5), (p.x + 22 - i * 2, p.y - 8 + i * 1.6, 3), tuple(B.world(-45, 9 - i * 2, 6)), tuple(s)], 0.62, RUBBER_WIRE('#c81e1a' if i == 4 else '#17181c' if i == 0 else '#e9e7e0'))
    a['alarma-bateria'] = (al.world(3, 1, 5), al.world(-2, 1, 1))
    al.finish()
    return a


CAMERA = dict(target=(24, -12, 6), dist=865, elev=56, azim=-10, lens=100)
ZOOM = {
    'chispazo': {'dist': 130, 'elev': 46, 'azim': -62},
    'motor-mosfet': {'dist': 150, 'elev': 24, 'azim': -30, 'fstop': 16}, 'diodo-volante': {'dist': 80, 'elev': 52}, 'filtro-camara': {'dist': 150, 'elev': 34, 'azim': 150, 'fstop': 16},
    'corriente': {'dist': 72, 'elev': 66, 'azim': 14}, 'buck': {'dist': 70}, 'interruptor-alto': {'dist': 70}, 'alarma-bateria': {'dist': 100},
}

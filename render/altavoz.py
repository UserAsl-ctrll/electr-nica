"""Altavoz Bluetooth abierto: caja de tela, altavoz de graves, altavoz de agudos y su placa de audio."""
import math
import os

from PIL import Image

import kit
from kit import ALU, BRUSHED, COPPER, GOLD, PLASTIC, RUBBER, STEEL, TIN, Frame, Pcb, mat, round_rect
from parts import (RUBBER_WIRE, axial, buzzer, cap, dip, elco, film_cap, glass_diode, header, jst, pot, qfn, qfp, res, scatter, screw, soic, sot23, to92, usb_c)


def fabric():
    """Tela de altavoz: hilo grueso trenzado en dos tonos."""
    n, c = 8, 24
    im = Image.new('RGB', (n * c, n * c))
    px = im.load()
    for y in range(n * c):
        for x in range(n * c):
            over = (x // c + y // c) % 2 == 0
            u, v = (x % c / c, y % c / c) if over else (y % c / c, x % c / c)
            k = 0.35 + 0.65 * math.sin(v * math.pi) * (0.75 + 0.25 * math.sin(u * math.pi))
            thread = ((x // c * 5 + 3) if not over else (y // c * 7 + 1)) % 8 / 8
            t = (66, 92, 158) if thread < 0.62 else (34, 48, 96)
            px[x, y] = tuple(int(q * k) for q in t)
    p = os.path.join(kit.TMP, 'tela.png')
    im.save(p)
    return kit.tiled(p, 6.4, rough=0.85, coat=0.0, bump=0.14)


def ring(r, k=96):
    return [(r * math.cos(2 * math.pi * i / k), r * math.sin(2 * math.pi * i / k)) for i in range(k)]


def driver(f, R, h, cone, dome):
    """Altavoz visto de frente. `R`: radio del cono con su suspensión."""
    frame = mat('#1b1c20', 0.6, 0.45, grain=0.01, scale=5)
    c = R * 1.24
    pts = round_rect(c * 2, c * 2, R * 0.5)
    f.prism(pts, 1.6, frame, z=h - 1.6, bevel=0.3, holes=[tuple(ring(R * 0.98))])
    f.lathe([(R * 0.98, h - 1.2), (R * 0.9, h * 0.55), (R * 0.55, h * 0.42), (R * 0.55, 0), (0, 0)], frame, seg=96)
    f.cyl(R * 0.72, h * 0.36, mat('#5d6066', 0.9, 0.35), bevel=0.6)
    rub = mat('#121215', 0, 0.42, grain=0.01, scale=6)
    m, w = R * 0.88, R * 0.115
    f.lathe([(m + w * math.cos(a), h - 0.5 + w * 0.95 * math.sin(a)) for a in [math.pi * i / 20 for i in range(21)]], rub, seg=128, smooth=180)
    f.lathe([(R * 1.0, h + 0.05), (R * 0.985, h + 0.3), (m + w, h + 0.1)], rub, seg=128)
    f.lathe([(m - w, h - 0.4), (R * 0.62, h - R * 0.17), (R * 0.34, h - R * 0.36)], mat(cone, 0.1, 0.55, grain=0.03, scale=2.5), seg=128, smooth=180)
    f.lathe([(R * 0.36, h - R * 0.35)] + [(R * 0.36 * math.cos(a), h - R * 0.35 + R * 0.2 * math.sin(a)) for a in [math.pi / 2 * i / 16 for i in range(17)]], mat(dome, 0.75, 0.3), seg=96, smooth=180)
    for sx in (-1, 1):
        for sy in (-1, 1):
            screw(f.at(sx * c * 0.84, sy * c * 0.84, h), R * 0.075, R * 0.04)


def body(w):
    """Caja de tela, abierta por delante y con sus botones encima."""
    f = w.at(0, 0, 0, 0, (0, 90))  # su eje es el x del mundo
    out, inn = round_rect(60, 62, 24, n=14), round_rect(52, 54, 20, n=14)
    f.at(-30, 0, -98).prism(out, 196, fabric(), bevel=0.4, holes=[tuple(inn)])
    cap_ = PLASTIC('#1a1b20', 0.5)
    for s in (-1, 1):
        e = f.at(-30, 0, s * 98 - 4)
        e.prism(round_rect(61.4, 63.4, 24.6, n=14), 8, cap_, bevel=1.6, seg=4, holes=[tuple(round_rect(44, 46, 17, n=14))])
        e.prism(round_rect(45, 47, 17, n=14), 4, RUBBER('#26272c'), z=2, bevel=1.2, seg=4)
        e.at(0, 0, 6 if s > 0 else 2, 0, (0, 0) if s > 0 else (180, 0)).lathe([(0, 1.6), (11, 1.6), (12, 0.6), (12.6, 0)], mat('#c9cbd0', 0.9, 0.3), smooth=60)
    t = w.at(0, 0, 59.6)
    t.prism(round_rect(104, 17, 8.4), 1.7, RUBBER('#22232a'), bevel=0.6)
    ink = mat('#e9e8e2', 0, 0.6, wear=0)
    for i, c in enumerate(('-', '>', '+', 'BT')):
        g = t.at(-36 + i * 24, 0, 1.5)
        g.lathe([(0, 1.1), (5.4, 1.1), (6.3, 0.7), (6.6, 0)], RUBBER('#2e3038'), smooth=60)
        g.text(c, 6 if len(c) == 1 else 4, ink, z=1.105)
    # Etiqueta de metal
    p = w.at(62, -31.2, 30, 0, (90, 0))
    p.prism(round_rect(34, 9, 1.2), 1, BRUSHED(), z=-0.2, bevel=0.25)
    p.text('DESTRIPA', 4.2, mat('#26272b', 0, 0.6, wear=0), z=0.803)


def build():
    w = Frame()
    a = {}
    body(w.at(0, 56, 0, 4))

    # ---- Altavoz de graves ----
    g = w.at(-72, -20, 0, 6)
    driver(g, 25, 26, '#2a2c33', '#c9cbd0')
    # ---- Altavoz de agudos y su filtro ----
    t = w.at(-86, -76, 0, -8)
    driver(t, 11.5, 12, '#d9a441', '#e7c06a')
    x = Pcb(w, 36, 24, 'verde', x=-46, y=-78, z=3, rot=5, r=1.5, seed=15, grid=0.3, px=30)
    film_cap(x.at(-4, 6), 18, 7, 12, '#d8a12a', ('15µF 100V', 'MKP'))
    k = x.at(-7, -5.4)
    k.cyl(5.8, 0.8, PLASTIC('#e6e2d6'), bevel=0.2)
    k.cyl(3.9, 0.8, PLASTIC('#e6e2d6'), z=6, bevel=0.2)
    k.cyl(2, 6.9, PLASTIC('#e6e2d6'), bevel=0.2)
    for lay in (5.1, 4.5):
        for i in range(8):
            k.lathe([(lay + 0.33 * math.cos(q), 0.33 * math.sin(q)) for q in [math.pi / 6 * j for j in range(13)]], COPPER(), z=1.15 + 0.66 * i)
    for s in (-1, 1):
        k.pad(s * 7.4, 0, 1.8, 1.8, hole=0.8, shape='round')
    axial(x.at(8, -4.4), (4, 7, 0, -1))
    x.ref('AGUDOS', 9.6, -0.8, 1.5)
    for i in range(4):
        x.at(15.4, 8 - i * 5).pad(0, 0, 2.6, 2.6, hole=1.1, shape='round')
    a['separador'] = (t.world(0, 0, 9), x.world(-4, 1, 5))
    for i, c in enumerate(('#c81e1a', '#141418')):
        w.tube([tuple(x.world(-15.6, 1 - i * 4, 0.4)), tuple(x.world(-20, 1 - i * 4, 4)), tuple(t.world(17, 4 - i * 4, 4)), tuple(t.world(11, 3 - i * 4, 5))], 0.6, RUBBER_WIRE(c))
        x.at(-15.6, 1 - i * 4).pad(0, 0, 2.2, 2.2, hole=1, shape='round')
    x.finish()

    # ---- Placa de audio ----
    b = Pcb(w, 132, 62, 'verde', x=38, y=-16, z=6, rot=-2, r=3, seed=17, reach=30, holes=[(-62, 27, 1.6), (62, 27, 1.6), (-62, -27, 1.6), (62, -27, 1.6)])
    for hx, hy, _ in b.holes:
        screw(b.at(hx, hy), 2.6)
        b.at(hx, hy, -6).cyl(2.6, 4.4, mat('#c9a14a', 1, 0.3))
    # Módulo de radio
    m = Pcb(b.at(-46, 13, 0.8), 17, 25, 'negro', thick=0.8, r=0.3, seed=9)
    m.keep.append((-9, -13, 9, 13))
    for s in (-1, 1):
        for i in range(13):
            y = 7 - i * 1.4
            m.pads.append((s * 8, y, 1.0, 0.8, 0, 1, 0, None, 'rect'))
            b.at(-46, 13).pad(s * 8.8, y, 1.6, 0.85, solder=False)
            b.at(-46, 13).blob(1.4, 0.85, 0.7, TIN(), s * 8.6, y, 0.1)
    ant = [(-7, 8.8), (-7, 11.4), (-4.6, 11.4), (-4.6, 9.2), (-2.2, 9.2), (-2.2, 11.4), (0.2, 11.4), (0.2, 9.2), (2.6, 9.2), (2.6, 11.4), (6.6, 11.4)]
    for p, q in zip(ant, ant[1:]):
        m.box(abs(p[0] - q[0]) + 0.6, abs(p[1] - q[1]) + 0.6, 0.03, GOLD(), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0, bevel=0)
    m.box(13, 14.6, 2, BRUSHED(), y=-3.4, bevel=0.3, r=0.6)
    ink = mat('#3a3c42', 0.2, 0.7, wear=0)
    m.text('BT 5.3', 2.4, ink, y=-1.4, z=2.003)
    m.text('AUDIO', 1.7, ink, y=-5.6, z=2.003)
    m.finish()
    # Amplificador clase D con sus filtros
    qfp(b.at(-22, -14, 0, 0), 9, 9, 11, 11, 0.65, ['TPA3118', 'D2  41K'], h=1.2, size=1.35)
    for i in (0, 1):
        n = b.at(-39, -9 - i * 12.6)
        n.box(10.6, 10.6, 5.2, mat('#3d3f44', 0.15, 0.6, grain=0.05, scale=6), bevel=0.5, r=1)
        n.text('100', 3.2, mat('#d9d9d4', 0, 0.7, wear=0), z=5.203)
        for s in (-1, 1):
            n.pad(s * 5, 0, 2.4, 4)
        film_cap(b.at(-51.5, -9 - i * 12.6, 0, 90), 9, 5, 9, '#c62f24', ('1µF', '63V'))
    elco(b.at(-8, -21), 5, 13, '#1a2340', label='470µF 16V')
    elco(b.at(-8, -8.6), 5, 13, '#1a2340', label='470µF 16V')
    for i in range(4):
        cap(b.at(-27.4 + i * 3.6, -23.6, 0, 90), '0805')
    b.ref('CLASE D', -22, -4.4, 1.6)
    a['clase-d'] = b.world(-33, -13, 3)
    # Ecualizador
    dip(b.at(-15, 14), 8, ['NE5532P', '2341'])
    for i, c in enumerate(((1, 0, 3, -1), (1, 0, 3, -1), (2, 2, 3, -1))):
        axial(b.at(0.4, 20.6 - i * 4.4), c)
    film_cap(b.at(0.4, 5.4), 7.2, 3.4, 7, '#2f6fc0', ('10n', '100'))
    axial(b.at(-28, 16, 0, 90), (4, 7, 2, -1))
    b.ref('GRAVES', -14, 22.4, 1.6)
    a['realce-graves'] = b.world(-8, 14, 4)
    # Generador de tono
    soic(b.at(18, 20, 0, 90), 8, ['LM393', '9K21'], size=0.9)
    buzzer(b.at(29.4, 20.6), 5, 6)
    cap(b.at(11, 22, 0, 90), '1206')
    for i in range(3):
        res(b.at(12.4 + i * 4.4, 12.6, 0, 90), ('104', '752', '104')[i], '0805')
    b.ref('PITIDO', 21, 27.2, 1.6)
    a['pitido'] = b.world(23, 19, 3)
    # Pareja de transistores
    to92(b.at(9, -6), ('2N', '3904'))
    to92(b.at(18, -6), ('2N', '3906'))
    elco(b.at(27, -4.6), 4, 9, '#17181c', '#d8b545', label='220µF')
    axial(b.at(13.5, -12.4), (2, 2, 0, -1))
    b.ref('Q1', 9, -1.8, 1.4)
    b.ref('Q2', 18, -1.8, 1.4)
    a['contrafase'] = b.world(13.5, -6, 5)
    # Entrada de carga con su protección
    usb_c(b.at(36, -27.4))
    glass_diode(b.at(24, -20.6, 0, 0))
    axial(b.at(24, -25.4), (3, 3, 1, -1))
    sot23(b.at(36.4, -17.6), 'W5')
    qfn(b.at(45, -17.6), 4, ['4056'], 5, 0.5)
    b.ref('5V', 45, -27, 1.8)
    a['sobretension'] = b.world(29, -23.6, 1.6)
    # Mando de volumen
    pot(b.at(49.6, 11))
    b.ref('VOLUMEN', 49.6, 22.6, 1.8)
    a['volumen'] = b.world(49.6, 8, 11)
    # Conectores
    jst(b.at(-22, 27.4, 0, 180))
    jst(b.at(4, -27, 0, 0))
    header(b.at(56, -13, 0, 90), 4)
    scatter(b, (-58, -27, 58, 27), 44, 5, ('0603', '0603', '0402'), avoid=[(-58, -1, -34, 28), (-58, -28, -1, -1), (-24, 7, 8, 26), (7, 8, 37, 29), (4, -15, 33, 1), (16, -30, 42, -14), (40, -7, 60, 24), (41, -22, 60, -6), (-33, 9, -24, 23), (-28, 22, -16, 30), (0, -30, 9, -20)])
    b.finish()

    # ---- Botón de aluminio del mando, suelto ----
    n = w.at(86, -64, 0, 20)
    n.lathe([(0, 13), (8.6, 13), (9.4, 12.2), (9.6, 11), (9.6, 1), (9.2, 0), (0, 0)], ALU(), seg=128)
    for i in range(48):
        q = 2 * math.pi * i / 48
        n.box(0.5, 0.5, 9, mat('#a5a7ac', 1, 0.4), 9.6 * math.cos(q), 9.6 * math.sin(q), 1.6, bevel=0.1, rot=math.degrees(q))
    n.box(0.9, 5, 0.1, mat('#d64a5c', 0, 0.4), 0, 5.6, 12.96, bevel=0.02)

    # ---- Batería ----
    for i, y in enumerate((-66, -84.6)):
        p = w.at(28, y, 9.3, -2)
        p.cyl(9.2, 64, mat('#2f9a8a', 0.2, 0.28, coat=0.5), x=-32, axis='x', bevel=0.9)
        p.cyl(9.23, 3, mat('#e6e3d8', 0, 0.4), x=26, axis='x', bevel=0.1)
        p.cyl(4, 1.2, TIN(), x=32, axis='x', bevel=0.3)
        p.at(0, 0, 0, 0, (24, 0)).text('Li-ion 18650  3,7 V  2600 mAh', 3.4, mat('#f2f2ee', 0, 0.5, wear=0), -3, 0, 9.22)
    st = w.at(28, -75.3, 0, -2)
    for s in (-1, 1):
        st.box(0.3, 24, 7, TIN(), s * 33.4, 0, 6, bevel=0.05)
    o = b.at(4, -27)
    inv = o.m.inverted()
    for i, (c, y) in enumerate((('#c81e1a', -66), ('#141418', -84.6))):
        s = -1 if i else 1
        w.tube([tuple(b.world(5 - i * 2, -30, 2.6)), tuple(b.world(5 - i * 2, -36, 2)), (32 - i * 8, -54, 3 + i), (-2 - i * 3, -57 - i * 2, 4), (-10 - i, y + 4, 8), (-6.4, y + 2, 9)], 0.8, RUBBER_WIRE(c))
    # ---- Cables de los altavoces ----
    for i, c in enumerate(('#c81e1a', '#141418')):
        w.tube([tuple(b.world(-23 + i * 2, 30, 2.6)), tuple(b.world(-23 + i * 2, 35, 3)), tuple(b.world(-50, 36 - i * 2, 3)), (-34, 12 - i * 3, 4), tuple(g.world(33, 12 - i * 3, 6)), tuple(g.world(24, 6 - i * 3, 9))], 0.8, RUBBER_WIRE(c))
        w.tube([tuple(x.world(15.4, 8 - i * 5, 0.6)), tuple(x.world(20, 9 - i * 5, 5)), (-20, -58 + i * 2, 4), (-24, -48, 5), tuple(b.world(-60 + i * 2.4, -28.6, 3)), tuple(b.world(-57 + i * 2.4, -24, 1))], 0.6, RUBBER_WIRE(c))
        b.at(-57 + i * 2.4, -24)
    return a


CAMERA = dict(target=(0, 3, 8), dist=790, elev=52, azim=-10, lens=100)
ZOOM = {
    'volumen': {'dist': 150, 'elev': 34}, 'sobretension': {'dist': 90}, 'separador': {'dist': 150, 'elev': 44}, 'realce-graves': {'dist': 110}, 'pitido': {'dist': 95},
    'contrafase': {'dist': 95, 'elev': 26}, 'clase-d': {'dist': 125, 'elev': 40},
}

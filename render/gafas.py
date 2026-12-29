"""Gafas inteligentes desmontadas: montura entera detrás y su electrónica ordenada delante."""
import math

import kit
from kit import ALU, BRUSHED, COPPER, GOLD, PLASTIC, STEEL, TIN, Frame, Pcb, mat, round_rect
from parts import RUBBER_WIRE, cap, choke, led_smd, qfn, res, scatter, sot23


def rim(a, b, n=2.7, x=0, y=0, k=72, droop=0.10):
    """Aro: superelipse algo más ancha arriba, como unas gafas de pasta."""
    out = []
    for i in range(k):
        t = 2 * math.pi * i / k
        c, s = math.cos(t), math.sin(t)
        px = a * math.copysign(abs(c) ** (2 / n), c)
        py = b * math.copysign(abs(s) ** (2 / n), s)
        out.append((x + px * (1 + droop * py / b), y + py))
    return out


def glasses(w):
    pasta = mat('#15151a', 0, 0.16, coat=0.7, wear=0.04)
    # La cara mira a -y y está de pie: su plano XY se levanta 90 grados.
    f = w.at(0, 0, 25, 0, (82, 0))
    for s in (-1, 1):
        f.prism(rim(28.5, 23.5, x=s * 35), 4.6, pasta, bevel=1.3, seg=4, holes=[tuple(rim(23.4, 18.6, x=s * 35, y=0))])
        f.prism(rim(23.8, 19, x=s * 35), 1.6, mat('#5d7486', 0, 0.02, coat=1, alpha=0.16, wear=0), z=1.6, bevel=0)
        f.box(11, 11, 6, pasta, s * 64, 13.5, -1.4, bevel=1.4, seg=4)
        f.box(3.4, 1.6, 0.4, STEEL(), s * 63.5, 15, 4.5, bevel=0.15)
        pad_ = mat('#d9d6cf', 0, 0.12, glass=0.75, ior=1.45)
        f.at(s * 9.4, -6, -5.5, s * 14).blob(5, 12, 1.6, pad_)
        # Patilla
        t = w.at(s * 66.5, 0, 0)
        pts = [(1, 33), (2, 45), (30, 45), (96, 43), (118, 38), (140, 20), (146, 10), (141, 7), (132, 14), (112, 30), (94, 35), (30, 32.5)]
        k = t.at(-3 if s > 0 else -3, 0, 0, 0)
        import mathutils
        g = kit.Frame(k.m @ mathutils.Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        g.prism(pts, 6, pasta, bevel=1.5, seg=4)
        g.box(4, 9, 6.4, STEEL(), 3, 39, -0.2, bevel=0.3)
    # Guía de onda grabada en la lente derecha: ahí aparece la imagen
    f.box(15, 11, 0.1, mat('#7be0c0', 0, 0.1, coat=1, alpha=0.4, emit=0.15), 33, 3, 3.3, bevel=0.02, r=1)
    f.prism([(-9, 5), (-6, 9.6), (0, 11), (6, 9.6), (9, 5), (8.5, 1), (4, 4.4), (0, 5.2), (-4, 4.4), (-8.5, 1)], 4.6, pasta, bevel=1.2, seg=4)
    # Cámara en la esquina
    c = f.at(-64, 13.5, 4.4)
    c.lathe([(0, 0), (4, 0), (4, 0.9), (3.4, 1.2), (2.9, 0.7), (0, 0.7)], mat('#2a2b31', 0.8, 0.3))
    c.lathe([(0, 1.05), (1.5, 0.95), (2.8, 0.7)], mat('#1b1030', 0, 0.02, glass=0.5, coat=1, wear=0), smooth=180)


def build():
    w = Frame()
    a = {}
    glasses(w.at(0, 6, 0, 0))

    # ---- Placa de la patilla ----
    b = Pcb(w, 132, 13, 'negro', x=-4, y=-34, z=1.2, r=2, seed=12, reach=24, grid=0.3, px=36, thick=0.8, holes=[(-63, 0, 1), (63, 0, 1)])
    b.box(12, 9, 1.3, BRUSHED(), x=-44, bevel=0.2, r=0.5)
    ink = mat('#3a3c42', 0.2, 0.7, wear=0)
    b.text('BT 5.4', 1.9, ink, -44, 0, 1.303)
    qfn(b.at(-28, 0), 7, ['nRF5340', 'QKAA'], 10, 0.5, size=0.95)
    qfn(b.at(-14, 1), 4, ['PMIC'], 6, 0.5, size=0.8)
    a['dos-voltajes'] = b.world(-28, 0, 1)
    choke(b.at(-6, 1), 3.2, 1.5, '2R2')
    a['consumo'] = b.world(-14, 1, 1)
    # Excitación del vibrador
    sot23(b.at(4, 0.5), '1AM')
    res(b.at(8.4, 2, 0, 90), '102', '0603')
    res(b.at(8.4, -2.6, 0, 90), '000', '0603')
    b.ref('Q3', 4, -4.2, 1.2)
    # Amplificadores
    qfn(b.at(22, 0), 3, ['OPA'], 4, 0.5, size=0.7)
    for i in range(3):
        cap(b.at(16.4, 3.4 - i * 3.2), '0603')
        res(b.at(27.8, 3.4 - i * 3.2), '103', '0603')
    qfn(b.at(38, 0), 4, ['MAX', '86150'], 6, 0.5, size=0.7)
    choke(b.at(47, 0), 4, 1.9, '470')
    sot23(b.at(52.6, 0.4, 0, 90), 'A09T')
    scatter(b, (-58, -5, 58, 5), 60, 4, ('0402', '0402'), avoid=[(-52, -6, -37, 6), (-33, -6, -23, 6), (-18, -4, -10, 6), (-9, -3, -3, 5), (0, -6, 11, 6), (14, -6, 31, 6), (34, -4, 42, 4), (43, -4, 57, 4)])
    b.finish()

    # ---- Batería cilíndrica de patilla ----
    p = w.at(-49, -63, 5.4, 0)
    p.cyl(5, 46, mat('#3f8fd2', 0.2, 0.28, coat=0.5), x=-23, axis='x', bevel=0.8)
    p.cyl(5.03, 5, mat('#e6e3d8', 0, 0.4), x=16, axis='x', bevel=0.1)
    p.at(0, 0, 0, 0, (28, 0)).text('3,7 V  180 mAh', 3, mat('#f2f2ee', 0, 0.5, wear=0), -3, 0, 5.02)
    for k, c in enumerate(('#c81e1a', '#141418')):
        w.tube([(-26, -62 - k * 2, 6), (-19, -61 - k * 2, 4), (-14, -52 - k, 1.2), (-16.5 + k * 3, -44, 1.6), (-17 + k * 2.4, -39, 2.1)], 0.55, RUBBER_WIRE(c))
    a['consumo'] = (p.world(-4, 0, 5), a['consumo'])

    # ---- Vibrador de botón ----
    v = w.at(4, -63, 0.4)
    v.cyl(5, 2.7, STEEL(), bevel=0.35)
    v.cyl(3.4, 0.05, mat('#a9abb0', 1, 0.45), z=2.7, bevel=0)
    v.text('0834', 1.6, mat('#4b4d54', 0.2, 0.7, wear=0), z=2.76)
    for k, c in enumerate(('#c81e1a', '#2456b8')):
        w.tube([(3 + k * 2, -58.4, 1.6), (3 + k * 2, -53, 1.2), (3.5 + k * 1.5, -47, 1.4), (3 + k * 2, -40, 2)], 0.45, RUBBER_WIRE(c))
    a['haptico'] = (v.world(0, 0, 3), b.world(4, 0.5, 1))

    # ---- Micrófonos ----
    for k in (0, 1):
        m = Pcb(w, 9, 7.5, 'negro', x=24, y=-59 - k * 11, z=0.9, r=1, seed=30 + k, grid=0.3, px=40, thick=0.8)
        m.box(4.7, 3.7, 1.3, GOLD(), x=1, bevel=0.2, r=0.4)
        m.cyl(0.55, 0.03, mat('#030304', 0, 0.9), x=2, z=1.3, bevel=0)
        cap(m.at(-3.2, 1.4, 0, 90), '0402')
        res(m.at(-3.2, -1.2, 0, 90), '', '0402')
        m.finish()
        for i, c in enumerate(('#e9e7e0', '#d3221c', '#17181c')):
            w.tube([(23 + i * 1.4, -55.8 - k * 11, 1), (22 + i * 1.4 + k * 9, -51 - k * 3, 1.3), (20 + i * 1.4 + k * 4, -46, 1), (19 + i * 1.6 + k * 3, -39.6, 1.8)], 0.35, RUBBER_WIRE(c))
    a['microfono'] = w.world(25, -59, 2.2)

    # ---- Pulsómetro ----
    s = Pcb(w, 15, 15, 'blanco', x=45, y=-64, z=1.2, r=7.4, seed=33, grid=0.3, px=40, thick=0.8)
    s.box(7, 5, 1.3, mat('#101114', 0, 0.5), bevel=0.15)
    s.box(2.6, 3.6, 0.1, mat('#23364a', 0.2, 0.08, coat=1), x=1.6, z=1.28, bevel=0.04)
    for y in (-1.2, 1.2):
        s.box(1.3, 1.3, 0.25, mat('#31ff6a', 0, 0.2, emit=2.4), x=-2, y=y, z=1.24, bevel=0.1)
    for x, y in ((-4.8, 0), (5, 1.2), (5, -1.6), (0, 4.6), (0, -4.8)):
        cap(s.at(x, y, 0, 90 if abs(x) > 3 else 0), '0402')
    s.finish()
    a['pulso'] = s.world(0, 0, 1.6)

    # ---- Sensor de luz en cinta flexible ----
    fx = mat('#c9741f', 0, 0.3, coat=0.4)
    w.prism([(62, -67), (69, -67), (69, -60), (67.4, -58), (67.4, -46), (63.6, -46), (63.6, -58), (62, -60)], 0.2, fx, z=0.3, bevel=0.05)
    for i in range(5):
        w.box(0.4, 3, 0.05, GOLD(), 64 + i * 0.75, -47.6, 0.5, bevel=0)
    d = w.at(65.5, -63.6, 0.5)
    d.box(4, 4.6, 0.6, mat('#1a1b20', 0, 0.5), bevel=0.1)
    d.box(3.2, 3.8, 0.8, mat('#e9eef0', 0, 0.05, glass=0.8, ior=1.45), z=0.55, bevel=0.2)
    d.box(1.7, 1.7, 0.12, mat('#2b2350', 0.4, 0.15, coat=1), z=0.62, bevel=0.03)
    a['sensor-luz'] = d.world(0, 0, 1.2)

    # ---- Motor óptico microLED y guía de onda ----
    e = w.at(-83, -58, 0)
    e.box(13, 10, 7, mat('#24252b', 0.7, 0.4), bevel=0.5, r=0.8)
    e.box(9, 6.6, 0.5, PLASTIC('#0c0d10', 0.3), z=6.9, bevel=0.1)
    e.box(6.4, 4.8, 0.1, mat('#39e07c', 0, 0.2, emit=2.2), z=7.36, bevel=0.03)
    e.prism([(-1.9, -20), (1.9, -20), (1.9, -5), (-1.9, -5)], 0.2, fx, z=0.4, bevel=0.04)
    e.box(6, 3, 1, PLASTIC('#e6e2d6'), 0, -20, 0.2, bevel=0.15)
    a['elevador'] = (e.world(0, 0, 7.4), b.world(47, 0, 1.8))
    return a


CAMERA = dict(target=(1, 14, 6), dist=715, elev=46, azim=-13, lens=100)
ZOOM = {
    'dos-voltajes': {'dist': 62, 'azim': -16},
    'consumo': {'dist': 62}, 'haptico': {'dist': 50}, 'microfono': {'dist': 58, 'elev': 34}, 'pulso': {'dist': 60}, 'sensor-luz': {'dist': 46, 'elev': 34}, 'elevador': {'dist': 60},
}

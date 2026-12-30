"""Fotos de catálogo de cada componente suelto, para reconocerlo en la mesa."""
import json
import math
import os
import sys

import kit
from kit import ALU, COPPER, EPOXY, GOLD, LASER, PLASTIC, STEEL, TIN, Frame, mat, round_rect
import parts as P
import robot

WHITE = '#f6f4f0'
P.COLORS.append(WHITE)  # bandas en blanco: la aplicación las tiñe según el valor
BANDS = ((-2.2, 1.225), (-1.1, 0.945), (-0.2, 0.93), (2.2, 1.225))


def legs(f, xs, z0, L, w=0.6):
    """Patas largas de una pieza tumbada: salen hacia -y."""
    for x in xs:
        f.tube([(x, 0, z0), (x, -L / 3, z0), (x, -L, 0.35)], w / 2, TIN())


def ceramic(f):
    g = f.at(0, 0, 3.2, 0, (62, 0))
    g.box(5.2, 4.8, 2.6, mat('#d9a53a', 0, 0.28, coat=0.6), z=-1.3, bevel=1.1, r=1.6, seg=6)
    g.text('104', 1.7, mat('#3a2a12', 0, 0.6, wear=0), z=1.302)
    for s in (-1, 1):
        f.tube([(s * 1.6, -0.9, 1.9), (s * 2.4, -2.6, 0.8), (s * 2.54, -5, 0.3), (s * 2.54, -13, 0.3)], 0.27, TIN())


def electrolytic(f):
    g = f.at(0, 1, 4.1, 0, (90, 0))
    k = g.at(0, 0, -5.5, 118)
    P.elco(k, 4, 11.5)
    for s in (-1, 1):
        f.tube([(s * 1.5, 6.4, 4.1), (s * 1.8, 10, 3.4), (s * 1.8, 16 if s > 0 else 14, 0.6)], 0.3, TIN())


def to220(f, lines):
    f.prism([(-5, -4.6), (5, -4.6), (5, 10), (4, 11), (-4, 11), (-5, 10)], 1.3, STEEL(), bevel=0.15, holes=[(0, 7.6, 1.85)])
    f.box(10, 9, 3.2, EPOXY(), z=1.1, bevel=0.25, taper=0.2)
    for i, s in enumerate(lines):
        f.text(s, 1.5, LASER(), 0, 1.4 - i * 2.2, 4.302)
    for x in (-2.54, 0, 2.54):
        f.box(1.2, 4, 0.5, TIN(), x, -6.4, 1.8, bevel=0.1)
        f.box(0.75, 10, 0.5, TIN(), x, -13, 1.8, bevel=0.1)


def to92_lying(f, lines):
    g = f.at(0, 2, 2.0, 0, (-90, 0))
    P.to92(g.at(0, 0, -2.4), lines)
    for x, k in ((-1.27, -1), (0, 0), (1.27, 1)):
        f.tube([(x, 2.2, 2), (x + k * 0.9, -1.4, 1.6), (x + k * 1.2, -4, 0.8), (x + k * 1.2, -11, 0.3)], 0.24, TIN())


def op_amp(f):
    P.dip(f, 8, ['MCP6002', 'I/P  2341'])


def toroid(f):
    core = mat('#d8c24a', 0, 0.45, grain=0.02, scale=6)
    f.lathe([(5, 0.8), (5.4, 0.4), (9.2, 0.4), (9.6, 0.8), (9.6, 5.6), (9.2, 6), (5.4, 6), (5, 5.6), (5, 0.8)], core)
    n = 17
    pts = []
    for i in range(n * 16 + 1):
        a = math.radians(-60) + math.radians(300) * i / (n * 16)
        t = 2 * math.pi * i / 16
        r = 7.3 + 2.95 * math.copysign(abs(math.cos(t)) ** 0.55, math.cos(t))
        z = 3.2 + 3.35 * math.copysign(abs(math.sin(t)) ** 0.55, math.sin(t))
        pts.append((r * math.cos(a), r * math.sin(a), z))
    f.tube([(9, -16, 0.6), (8.4, -10, 0.6), *pts, (12.4, -14, 0.6), (13.4, -18, 0.6)][1:-1], 0.52, mat('#c8672c', 1, 0.24), res=3)


def dc_motor(f):
    g = f.at(0, 0, 7.6, 0, (0, 90))
    g.lathe([(0, -12.5), (7.4, -12.5), (7.8, -12), (7.8, 11), (7.3, 11.8), (3, 11.8), (3, 13.2), (0, 13.2)], STEEL(), seg=96)
    g.cyl(1, 22, mat('#d9dadd', 1, 0.2), z=0)
    g.cyl(7.5, 1.6, PLASTIC('#e8e6df', 0.45), z=-13.6, bevel=0.3)
    for s in (-1, 1):
        g.box(2, 0.4, 5, TIN(), 0, s * 4.4, -17.6, bevel=0.1)


def photodiode(f):
    f.box(5, 6, 2.6, mat('#1a1420', 0, 0.12, glass=0.35, coat=1), z=3, bevel=0.35)
    f.box(2.8, 2.8, 0.1, mat('#2b2350', 0.4, 0.15, coat=1), z=5.62, bevel=0.03)
    for s in (-1, 1):
        f.tube([(s * 2.6, 0, 4), (s * 4, 0, 4), (s * 4.4, 0, 3.4), (s * 4.4, 0, 0.2)], 0.3, TIN())


def gearmotor(f):
    robot.gearmotor(f.at(-9, 0, 5.1, 0, (0, 90)))


def drv8833(f):
    b = kit.Pcb(f, 18, 16, 'morado', z=4, r=0.8, seed=5, grid=0.25, px=60)
    P.qfn(b.at(0, 0.4), 4, ['DRV', '8833'], 4, 0.65, size=0.78)
    for s in (-1, 1):
        P.solder_row(b.at(s * 7.4, 0, 0, 90), 6)
        b.at(s * 7.4, 0, -4.1, 90).box(15.2, 2.4, 2.5, PLASTIC('#17181c'), bevel=0.15)
    P.cap(b.at(0, 5.6))
    P.res(b.at(-2.6, -5.4), 'R20', '0603')
    P.res(b.at(1.8, -5.4), 'R20', '0603')
    b.finish()


def l298n(f):
    b = kit.Pcb(f, 43, 43, 'rojo', z=1.6, r=1, seed=9, grid=0.4, px=30, holes=[(x, y, 1.5) for x in (-18, 18) for y in (-18, 18)])
    P.heatsink(b.at(0, 12), 23, 15, 25, 7, along='y')
    b.box(19.6, 4.5, 11, EPOXY(), y=1.4, z=4, bevel=0.2)
    b.text('L298N', 2.6, LASER(), 0, -0.86, 10, axis='y')
    for i in range(15):
        b.box(0.6, 0.5, 4.4, TIN(), (i - 7) * 1.27, 1.4 - (2.4 if i % 2 else 0), 0, bevel=0.08)
    for s in (-1, 1):
        g = b.at(s * 17.8, 2, 0, 90)
        g.box(10, 7.6, 10, mat('#2a6fc4', 0, 0.42), bevel=0.3)
        for k in (-1, 1):
            g.cyl(1.9, 0.5, STEEL(), k * 2.5, 0, 9.7)
        P.elco(b.at(s * 9, -7.6), 4, 9, label='220µF 35V')
    P.header(b.at(4, -18.4), 6)
    P.sot223(b.at(-9, -17, 0, 90), ['78M05', 'CT'])
    b.finish()


def reflective(f):
    """Sensor de línea CNY70: LED infrarrojo y fototransistor en la misma cara."""
    f.box(7, 7, 6, mat('#20222a', 0, 0.35, coat=0.2), z=4, bevel=0.3)
    for s, c in ((-1, '#8fb4ff'), (1, '#17141c')):
        f.lathe([(0, 11), (1, 10.7), (1.6, 10), (0, 10)], mat(c, 0, 0.06, coat=1, glass=0.3 if s < 0 else 0), s * 1.7, 0, smooth=80)
        for y in (-1, 1):
            f.tube([(s * 1.4, y * 2.5, 4.4), (s * 1.4, y * 2.5, 0)], 0.27, TIN())


def cpu(f):
    """Procesador de sobremesa: placa verde con la tapa metálica que reparte el calor."""
    b = kit.Pcb(f, 45, 37.5, 'verde', z=1.3, thick=1.3, r=1, seed=4, grid=0.5, px=26)
    lid = mat('#c9cbd0', 1, 0.34, aniso=0.5)
    b.box(38, 31, 1.2, lid, bevel=0.35, r=2)
    b.box(30, 27, 2.4, lid, bevel=0.5, r=2)
    ink = mat('#4a4c52', 0.4, 0.7, wear=0)
    for i, (t, s) in enumerate((('PROCESADOR', 3), ('8 núcleos  4,2 GHz', 1.9), ('2341 A7', 1.6))):
        b.text(t, s, ink, 0, 5 - i * 5, 2.41)
    for sx in (-1, 1):
        for i in range(9):
            P.cap(b.at(sx * 20.8, -14 + i * 3.5, 0, 90), '0402')
    b.prism([(0, 0), (2.4, 0), (0, 2.4)], 0.02, GOLD(), -21.6, -17.8, 0.01, bevel=0)
    b.finish()


def gpu(f):
    """Procesador gráfico: el silicio al aire, en el centro de su placa y rodeado de memorias."""
    b = kit.Pcb(f, 92, 74, 'negro', z=1.6, r=1.5, seed=12, grid=0.5, px=22, reach=16)
    g = b.at(0, 0)
    g.box(44, 44, 1.6, mat('#1e5a3a', 0, 0.35, coat=0.4), bevel=0.15)
    steel = mat('#b9bbc0', 1, 0.36)
    for k in (-1, 1):
        g.box(43, 5, 1.1, steel, y=k * 19, z=1.6, bevel=0.15)
        g.box(5, 33.2, 1.1, steel, x=k * 19, z=1.6, bevel=0.15)
    g.box(25, 22, 0.9, mat('#6d7686', 1, 0.07, coat=1, wear=0.01), z=1.6, bevel=0.06)
    g.text('GPU  2341', 1.7, mat('#c4ccd8', 0.6, 0.5, wear=0), 0, 0, 2.503)
    for sx in (-1, 1):
        for k in (-1, 0, 1):
            m = b.at(sx * 34, k * 19, 0, 90)
            m.box(14, 12, 1.1, EPOXY(), z=0.25, bevel=0.12)
            m.text('GDDR6', 1.7, LASER(), 0, 1.2, 1.352)
            m.text('16 Gb', 1.3, LASER(), 0, -1.6, 1.352)
        P.scatter(b, (min(sx * 24, sx * 26), -34, max(sx * 24, sx * 26), 34), 18, 3 + sx, ('0402', '0603'))
    for k in (-1, 1):
        for i in range(7):
            P.cap(b.at(-18 + i * 6, k * 26), '0805')
    b.finish()


def wafer(f):
    """Oblea de silicio de 300 mm con sus chips todavía sin cortar."""
    f.lathe([(0, 0), (149.6, 0), (150, 0.4), (149.6, 0.8), (0, 0.8)], mat('#aab0c0', 1, 0.3, wear=0.01), seg=180)
    tones = ['#7f97e0', '#9a80e0', '#66b4d0', '#b088d8', '#7aa8d8']
    w, h = 21, 17
    for i in range(-7, 8):
        for j in range(-9, 10):
            x, y = i * w, j * h
            if math.hypot(abs(x) + w / 2, abs(y) + h / 2) > 146:
                continue
            f.box(w - 0.9, h - 0.9, 0.05, mat(tones[(i * 2 + j) % 5], 0.8, 0.3, coat=0.7, wear=0.01), x, y, 0.8, bevel=0)
            for (dx, dy, a, b, t) in ((-5, 3.4, 8, 7, '#b4c4f4'), (5, 3.4, 8, 7, '#b4c4f4'), (0, -4.6, 18, 5, '#e0c080'), (0, 0, 18, 0.7, '#d8c890')):
                f.box(a, b, 0.02, mat(t, 0.95, 0.22, coat=0.5, wear=0.01), x + dx, y + dy, 0.85, bevel=0)


def battery(f):
    robot.aa(f.at(0, 0, 7.15, 0, (0, 90)), '#23262d', '#c98f36')
    side = lambda x: f.at(x, -5.6, 7.15 + 4.7, 0, (50, 0))
    side(-7).text('1,5 V   AA', 4, mat('#e9e7e0', 0, 0.5, wear=0))
    side(19).text('+', 6, mat('#1b1c21', 0, 0.5, wear=0))


def cable(f):
    """Cable pelado: dentro de la funda hay hilos de cobre."""
    red = mat('#c81e1a', 0, 0.38, coat=0.15)
    f.tube([(-34, 8, 2.6), (-18, 3, 2.6), (0, 0, 2.6)], 2.4, red)
    f.tube([(-36, -7, 2.6), (-20, -9, 2.6), (-2, -11, 2.6)], 2.4, mat('#17181c', 0, 0.38, coat=0.15))
    cu = mat('#d9824a', 1, 0.22)
    for ox, oy in ((0, 0), (-2, -11)):
        for i in range(19):
            r = 0 if i == 0 else 0.72 if i < 7 else 1.42
            a = i * math.pi / 3 if i < 7 else i * math.pi / 6
            y, z = r * math.cos(a), r * math.sin(a)
            k = 1 + 0.5 * (i % 3)
            f.tube([(ox - 1, oy + y, 2.6 + z), (ox + 8, oy + y * 1.1, 2.6 + z), (ox + 16 + k, oy + y * 2.1, max(0.4, 2.4 + z * 1.8))], 0.33, cu)


def nand_chip(f):
    P.dip(f, 14, ['SN74HC00N', '4 NAND  2341'])


def ram(f):
    b = kit.Pcb(f, 133, 31, 'verde', z=1.2, thick=1.2, r=1, seed=6, grid=0.6, px=18, reach=14)
    for i in range(8):
        m = b.at(-55 + i * 14.6 + (5 if i > 3 else 0), 3.4)
        m.box(11, 13, 1.1, EPOXY(), z=0.2, bevel=0.12)
        m.text('DDR4', 1.7, LASER(), 0, 1.4, 1.302)
        m.text('8 Gb', 1.4, LASER(), 0, -1.6, 1.302)
        for k in (-1, 1):
            P.cap(m.at(k * 3, -8.4), '0402')
    for i in range(72):
        x = -62.5 + i * 1.75
        if abs(x - 4) > 2.4:
            b.box(1.1, 3.4, 0.05, GOLD(), x, -13.4, 0, bevel=0.01)
    b.finish()


def on_board(draw, w=9, h=7, mask='verde'):
    """Las piezas de montaje superficial se enseñan soldadas, con su placa como referencia de tamaño."""
    def build(f):
        b = kit.Pcb(f, w, h, mask, z=1.6, r=0.8, seed=2, grid=0.2, px=60, finish='estaño')
        draw(b.at())
        b.finish()
    return build


ITEMS = {  # nombre: (dibujo, centro, distancia, elevación, acimut)
    'R': (lambda f: P.axial(f, (10, 10, 10, 10), length=14, pads=False), (0, 0, 1.2), 33, 58, 0),
    'SHUNT': (on_board(lambda f: P.res(f, 'R100', '2512'), 14, 9), (0, 0, 1.5), 52, 48, -24),
    'C': (ceramic, (0, -3, 1.6), 58, 46, -24),
    'FILM': (on_board(lambda f: P.film_cap(f, 18, 7, 12, '#d8a12a', ('15µF 100V', 'MKP')), 23, 12), (0, 0, 5), 86, 40, -28),
    'CE': (electrolytic, (0, 4, 3), 62, 46, 152),
    'L': (toroid, (0, -2.4, 2), 100, 48, -22),
    'D': (on_board(lambda f: P.diode(f)), (0, 0, 1.8), 40, 46, -26),
    'BAT54': (on_board(lambda f: P.sot23(f, 'L4P'), 6, 5), (0, 0, 1.6), 26, 46, -26),
    'NMOS': (on_board(lambda f: P.sot23(f, 'A09T'), 6, 5), (0, 0, 1.6), 26, 46, -26),
    'PMOS': (on_board(lambda f: P.sot23(f, 'A19T'), 6, 5, 'azul'), (0, 0, 1.6), 26, 46, -26),
    'IRF520': (lambda f: to220(f, ['IRF520N', '938P']), (0, -3.6, 1), 88, 50, -22),
    'NPN': (lambda f: to92_lying(f, ('2N', '3904')), (0, -1.6, 1), 50, 50, -20),
    'PNP': (lambda f: to92_lying(f, ('2N', '3906')), (0, -1.6, 1), 50, 50, -20),
    'ZENER': (lambda f: P.glass_diode(f, length=14, pads=False), (0, 0, 0.9), 33, 58, 0),
    'POT': (lambda f: P.pot(f.at(0, 0, 0.6)), (0, -2, 10.5), 112, 36, -28),
    'LED': (lambda f: P.led5(f.at(0, 2, 2.95, 0, (90, 0)).at(0, 0, -2), legs=10), (0, 2, 2), 46, 40, -30),
    'PD': (photodiode, (0, 0, 2.6), 48, 38, -28),
    'OA': (op_amp, (0, 0, 2.6), 46, 40, -28),
    'LDO': (on_board(lambda f: P.sot223(f, ['LD1117', '3V3']), 11, 11), (0, 0, 1.6), 46, 48, -26),
    'SW': (lambda f: P.button(f), (0, 0, 2.2), 38, 40, -28),
    'AMS1117': (on_board(lambda f: P.sot223(f, ['AMS1117', '3.3']), 11, 11), (0, 0, 1.6), 46, 48, -26),
    'DRV8833': (drv8833, (0, 0, 3), 66, 46, -26),
    'L298N': (l298n, (0, 0, 9), 178, 38, -26),
    'FT': (reflective, (0, 0, 5), 52, 40, -28),
    'N20': (gearmotor, (-17, 0, 5), 142, 38, -28),
    'CPU': (cpu, (0, 0, 1.5), 150, 46, -26),
    'GPU': (gpu, (0, 0, 1.5), 270, 46, -24),
    'OBLEA': (wafer, (0, 0, 0), 940, 42, -16),
    'PILA': (battery, (0, 0, 6), 140, 34, -24),
    'CABLE': (cable, (-10, -3, 2), 150, 46, -14),
    'NAND': (nand_chip, (0, 0, 2.4), 66, 42, -26),
    'RAM': (ram, (0, 0, 1), 330, 46, -20),
    'MOTOR': (dc_motor, (3, 0, 6), 150, 32, -28),
}


def main():
    only = [a for a in sys.argv[1:] if not a.startswith('--')]
    draft = '--borrador' in sys.argv
    data = {}
    for name, (draw, center, dist, elev, azim) in ITEMS.items():
        if only and name not in only:
            continue
        kit.reset()
        draw(Frame())
        kit.studio()
        kit.floor()
        kit.rig(center, dist * 0.6)
        kit.camera(center, dist, elev, azim, lens=70)
        png = os.path.join(kit.TMP, f'c_{name}.png')
        kit.shoot(png, 480, 320, 24 if draft else 96)
        if draft:
            continue
        out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/assets/componentes')
        kit.export(png, f'{out}/{name}.webp', 84, fade=0.12)
        if name == 'R':
            e = math.radians(elev)
            for x, r in BANDS:
                pts = [kit.project((x + s * 0.25, k * r * math.sin(e), 1.25 + k * r * math.cos(e))) for s in (-1, 1) for k in (-1, 1)]
                xs, ys = [p[0] for p in pts], [p[1] for p in pts]
                data[name] = data.get(name, []) + [[round(v, 4) for v in (min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys))]]
            json.dump(data['R'], open(f'{out}/bandas.json', 'w'))
        print(name, flush=True)


main()

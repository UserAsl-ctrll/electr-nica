"""Placa base de sobremesa, formato microATX: 244 x 244 mm."""
import math

import kit
from kit import ALU, BRUSHED, GOLD, PLASTIC, STEEL, TIN, Frame, Pcb, mat, round_rect
from parts import (button, cap, choke, crystal, diode, elco, elco_smd, header, heatsink, led_smd, qfn, qfp, res, scatter, screw, so8fet, soic, sot23)

HOLES = [(-105, 113), (-105, 62), (-105, -47), (49, 113), (49, 62), (49, -47), (113, 113), (-105, -114), (49, -114)]


def dimm(f, tone, stick=False):
    f.box(142, 6.6, 6.5, PLASTIC(tone, 0.45), bevel=0.3)
    f.box(134, 1.6, 0.05, mat('#050506', 0, 0.9), z=6.5, bevel=0)
    for i in range(66):
        for s in (-1, 1):
            f.box(0.5, 0.7, 0.08, GOLD(), -64.5 + i * 2, s * 1.1, 6.49, bevel=0)
    f.box(2.4, 2.2, 0.1, PLASTIC(tone, 0.45), 6, 0, 6.5, bevel=0)
    for s in (-1, 1):
        f.box(6, 6.2, 12, PLASTIC('#d9dadd' if tone != '#15161a' else '#2b2c32', 0.4), s * 71, 0, 0, bevel=0.8)
        f.box(5, 7.4, 1.6, PLASTIC('#d9dadd' if tone != '#15161a' else '#2b2c32', 0.4), s * 73, 0, 11.4, bevel=0.5)
    f.silk_box(150, 8)


def pcie(f, L, armor=False):
    f.box(L, 7.4, 11, PLASTIC('#15161a', 0.45), bevel=0.35)
    if armor:
        m = mat('#c9cbd0', 1, 0.28, aniso=0.5)
        for s in (-1, 1):
            f.box(L - 5, 0.4, 9.6, m, 0, s * 3.9, 0.6, bevel=0.1)
            f.box(L - 5, 1.7, 0.35, m, 0, s * 3.2, 10.9, bevel=0.1)
    f.box(L - 3, 1.8, 0.05, mat('#040405', 0, 0.9), z=11, bevel=0)
    f.box(1.8, 2, 0.1, PLASTIC('#15161a', 0.45), -L / 2 + 13.5, 0, 11, bevel=0)
    for i in range(int((L - 6) / 1.4)):
        for s in (-1, 1):
            f.box(0.45, 0.5, 0.06, GOLD(), -L / 2 + 3 + i * 1.4, s * 1.15, 10.99, bevel=0)
    if L > 60:
        f.box(9, 5, 8, PLASTIC('#2b2c32'), L / 2 + 5, 0, 0, bevel=0.8)
    f.silk_box(L + 1.4, 9)


def atx(f, n, tone='#15161a'):
    L = n * 4.2 + 1.6
    f.box(L, 10, 12.6, PLASTIC(tone, 0.4), bevel=0.35)
    for i in range(n):
        for s in (-1, 1):
            x = (i - (n - 1) / 2) * 4.2
            f.box(3.5, 3.6, 0.06, mat('#030304', 0, 0.9), x, s * 2.2, 12.6, bevel=0)
            f.box(1.1, 1.1, 0.1, GOLD(), x, s * 2.2, 12.6, bevel=0.03)
            f.pad(x, s * 2.75, 2.8, 2.8, hole=1.6, shape='round', solder=False)
    f.box(6, 1.6, 7, PLASTIC(tone, 0.4), 0, 5.6, 4, bevel=0.3)
    f.silk_box(L + 1.4, 13)


def socket(f):
    """Zócalo con su procesador puesto."""
    f.box(64, 66, 4.2, PLASTIC('#1a1b1f', 0.5), bevel=0.5, r=2)
    frame = mat('#b9bbc0', 1, 0.3, aniso=0.5)
    f.prism(round_rect(58, 60, 2), 1.6, frame, z=4.2, bevel=0.35, holes=[tuple(round_rect(41, 41, 3))])
    f.box(40, 40, 1.2, mat('#2f6b4a', 0, 0.5), z=3.6, bevel=0.1)
    f.box(35, 35, 3, mat('#d3d4d6', 1, 0.3, grain=0.004, scale=8), z=4.4, bevel=0.9, r=2.5, seg=4)
    ink = mat('#55575e', 0.4, 0.7, wear=0)
    f.text('DESTRIPA', 3.9, ink, 0, 7.5, 7.403)
    f.text('D7-9700', 3, ink, 0, 2, 7.403)
    f.text('3,60 GHz   L329D417', 1.9, ink, 0, -3, 7.403)
    f.tube([(33.5, -31, 3), (33.5, 0, 4), (33.5, 29, 4.4), (33.5, 34, 5.6)], 1, STEEL())
    f.box(7, 3, 2.4, STEEL(), 33.5, 35, 4.6, bevel=0.5)
    for x in (-34, 34):
        for y in (-38, 38):
            f.lathe([(2.2, 0), (4, 0), (4, 0.6), (2.2, 0.6)], TIN(), x * 1.1, y)
            f.cyl(2.2, 0.05, mat('#0a0a0c', 0, 0.9), x * 1.1, y, bevel=0)



def fan(f, tone='#e9e7de'):
    b = mat(tone, 0, 0.45, sss=0.1)
    f.box(10.4, 5.8, 3.2, b, bevel=0.2)
    f.box(6.4, 1.2, 9.6, b, 1.2, 2.3, 0, bevel=0.25)
    for i in range(4):
        x = (i - 1.5) * 2.54
        f.box(0.64, 0.64, 11, TIN(), x, -0.6, 0, bevel=0.12)
        f.pad(x, -0.6, 1.6, 1.6, hole=0.9, shape='round', solder=False)
    f.silk_box(11, 7)


def build():
    w = Frame()
    a = {}
    b = Pcb(w, 244, 244, 'negro', z=8, r=1.5, holes=[(x, y, 2) for x, y in HOLES], seed=17, reach=38, grid=0.5, px=20)
    b.keep += [(-26, 14, 40, 84)]
    # Procesador
    s = b.at(-4, 46)
    socket(s)
    # Fases: a la izquierda y arriba
    n = 0
    for i in range(6):
        choke(b.at(-50, 16 + i * 11.6, 0, 90), 10, 7.4, 'R47', '#55575e')
        so8fet(b.at(-61.5, 16 + i * 11.6, 0, 90), ['4C06N', '1939'], 5, 5.6)
        elco(b.at(-41.6, 21.8 + i * 11.6 if i < 5 else 13, 0, 200), 3.15, 9, label='560 2.5', polymer=True)
    for i in range(4):
        choke(b.at(-30 + i * 11.6, 95), 10, 7.4, 'R47', '#55575e')
        so8fet(b.at(-30 + i * 11.6, 103.5), ['4C06N', '1939'], 5, 5.6)
        if i < 4:
            elco(b.at(-24.2 + i * 11.6, 87.6, 0, 200), 3.15, 9, label='560 2.5', polymer=True)
    heatsink(b.at(-71, 45, 2.4), 13, 72, 21, 9, '#2a2c33', along='x')
    qfn(b.at(17.5, 101), 6, ['RT3628', 'AE'], 10, 0.5, size=0.95)
    a['vrm'] = b.world(-50, 27.6, 7.6)
    # Memoria: cuatro ranuras en vertical
    for i, t in enumerate(('#15161a', '#c9ccd2', '#15161a', '#c9ccd2')):
        dimm(b.at(61 + i * 9.6, 44, 0, 90), t)
    soic(b.at(57, -39, 0, 0), 8, ['34TS04', 'SPD'], size=0.8)
    res(b.at(64, -37, 0, 90), '182', '0603')
    res(b.at(66.4, -37, 0, 90), '182', '0603')
    b.ref('SMBUS', 65, -42, 1.7)
    b.ref('DIMM A1  B1  A2  B2', 75, -33.4, 2)
    a['bus-i2c'] = (b.world(70.6, 20, 7), b.world(63, -38, 0.6))
    # Alimentación
    atx(b.at(108, 40, 0, 90), 12)
    atx(b.at(-70, 112), 4)
    b.ref('CPU 12V', -70, 104, 2)
    for x, y in ((97, 72), (97, 82), (97, 5), (97, -5), (-50, 92), (-41, 104), (108, -4)):
        elco(b.at(x, y, 0, 200), 4, 11, label='270 16V', polymer=True, tone='#2a7f9e')
    # Ventilador
    fan(b.at(36, 114.6))
    b.ref('CPU_FAN', 36, 109, 1.9)
    soic(b.at(31, 102.6, 0, 90), 8, ['LM358'], size=0.8)
    for i in range(4):
        res(b.at(37 + i * 2.2, 102.6, 0, 90), ('103', '154', '103', '472')[i], '0603')
    a['histeresis'] = (b.world(36, 114, 10), b.world(35, 106, 2))
    fan(b.at(100, -38, 0, 90))
    b.ref('SYS_FAN', 108, -38, 1.7, 90)
    # Ranuras
    pcie(b.at(-34, -26), 89, True)
    pcie(b.at(-34, -66), 89)
    pcie(b.at(-68, -46), 25)
    pcie(b.at(-68, -88), 25)
    b.ref('PCIEX16_1', 30, -31.6, 1.8)
    for i in range(8):
        res(b.at(-54 + i * 3.6, -32.4, 0, 90), '390', '0603')
        cap(b.at(-52.2 + i * 3.6, -32.4, 0, 90), '0402')
    a['terminacion'] = (b.world(-34, -26, 11), b.world(-42, -31, 1.5))
    # M.2
    m = b.at(8, -46)
    m.box(5.6, 21, 4, PLASTIC('#15161a'), -42, 0, 0, bevel=0.3)
    ssd = Pcb(b.at(4, -46), 80, 22, 'azul', z=3.4, r=0.6, thick=0.8, seed=44, grid=0.4, px=22)
    ssd.box(66, 20, 0.16, mat('#1d2027', 0, 0.45), x=6, z=1.9, bevel=0.02, r=0.6)
    for k in range(3):
        ssd.box(13, 17, 1.9, kit.EPOXY(), x=-14 + k * 20, bevel=0.15)
    ssd.text('SSD NVMe  1 TB', 4.4, mat('#e9e8e2', 0, 0.6, wear=0), 6, 2, 2.07)
    ssd.text('PCIe 4.0 x4', 2.6, mat('#a7a8a6', 0, 0.8, wear=0), 6, -4.4, 2.07)
    for k in range(5):
        cap(ssd.at(-34, -8 + k * 4), '0402')
    ssd.finish()
    screw(b.at(45.5, -46, 3.6), 2.6, 1.4)
    # Conjunto de chips con disipador
    c = b.at(74, -74)
    c.box(38, 38, 2, PLASTIC('#101114'), bevel=0.1)
    hs = mat('#2a2c33', 0.85, 0.4, grain=0.01, scale=5)
    c.box(44, 44, 6, hs, z=2, bevel=0.6, r=2)
    for i in range(7):
        c.box(40, 2.4, 3.6, hs, 0, -18 + i * 6, 7.6, bevel=0.3)
    c.box(26, 9, 0.4, BRUSHED(), 0, 0, 11.2, bevel=0.1, r=0.8)
    c.text('DESTRIPA', 4, mat('#26272b', 0, 0.6, wear=0), z=11.603)
    b.keep.append((52, -96, 96, -52))
    # Pila
    p = b.at(24, -92)
    p.lathe([(0, 0), (12.6, 0), (12.6, 3.6), (11.2, 3.6), (11.2, 1.2), (0, 1.2)], PLASTIC('#17181c'))
    p.lathe([(0, 1.2), (10, 1.2), (10, 3.4), (9.6, 4.2), (9, 4.4), (0, 4.4)], mat('#cfd0d3', 1, 0.24, wear=0.05), seg=128)
    ink = mat('#6a6c72', 0.5, 0.6, wear=0)
    p.text('+', 5, ink, 0, 4.6, 4.403)
    p.text('CR2032', 2.6, ink, 0, 0, 4.403)
    p.text('LITIO  3 V', 1.9, ink, 0, -3.6, 4.403)
    p.box(4.4, 5, 0.5, STEEL(), 0, 11, 4.3, bevel=0.15)
    b.keep.append((11, -105, 37, -79))
    sot23(b.at(6.4, -85), 'KL3')
    crystal(b.at(1, -98, 0, 90), '32.768')
    cap(b.at(6.6, -91), '0603')
    a['pila-reloj'] = (p.world(0, 0, 4.6), b.world(12, -87, 1.5))
    # Audio
    qfp(b.at(-92, -92), 7, 7, 12, 12, 0.5, ['ALC', '1220'], size=1.3)
    for i in range(5):
        elco(b.at(-104 + i * 8.4, -76, 0, 0), 3.15, 7.6, '#c99a2e', '#1b1b1f', label='220µF 6.3V')
        if i < 4:
            elco(b.at(-107 + 0, -86 - i * 7.2, 0, 0), 2.5, 7, '#c99a2e', '#1b1b1f', label='10µF')
    header(b.at(-84, -117.6), 5, 2, h=8.5)
    b.ref('AUDIO', -84, -111.6, 1.8)
    # Panel trasero: columna izquierda
    m = mat('#c9cbd0', 1, 0.32, aniso=0.5)
    k = b.at(-122, 0)
    for y, L, h in ((92, 17, 16), (72, 17, 16), (50, 16, 30), (28, 17, 16), (6, 17, 16)):
        k.box(24, L, h, m, 9, y, 0, bevel=0.4)
        k.box(0.1, L - 3, h - 3, PLASTIC('#101114'), -3.04, y, 1.5, bevel=0)
        if h < 20:  # dos USB apilados: chapa intermedia y lengüetas azules
            k.box(0.6, L - 3, 1.2, m, -3.2, y, 7.4, bevel=0.05)
            for z in (3.4, 10.4):
                k.box(0.6, 10.6, 2, mat('#2a63c4', 0, 0.4), -3.2, y, z, bevel=0.1)
    a['chispa-usb'] = k.world(-3, 17, 8)
    for i, (y, c1) in enumerate(((-20, '#5fa8d8'), (-33, '#7cc04a'), (-46, '#e88fa8'))):
        j = k.at(4, y)
        j.box(15, 12, 13, PLASTIC('#17181c', 0.4), bevel=0.4)
        j.box(3, 11.4, 12.4, mat(c1, 0, 0.4), -7, 0, 0.3, bevel=0.3)
        j.lathe([(1.9, 0), (3.2, 0), (3.2, 1.6), (1.9, 1.6)], GOLD(), -10, 0, 6.5, axis='x')
    a['auriculares'] = (k.world(4, -33, 13), b.world(-88, -76, 4))
    # SATA, USB frontal y mandos
    for i in range(3):
        g = b.at(113.5, -62 - i * 16)
        g.box(16, 14, 8.4, PLASTIC('#15161a'), bevel=0.4)
        g.box(0.1, 11.6, 5.6, mat('#040405', 0, 0.9), 8, 0, 1.4, bevel=0)
    header(b.at(-20, -117.6), 5, 2)
    header(b.at(-2, -117.6), 5, 2)
    header(b.at(88, -117.6), 5, 2, color='#d8322a')
    b.ref('F_USB1    F_USB2', -11, -111.6, 1.8)
    b.ref('F_PANEL', 88, -111.6, 1.8)
    b.at(66, -114.5).box(34, 9, 7, PLASTIC('#1d4fa0', 0.4), bevel=0.4)
    qfp(b.at(-24, -98), 14, 14, 26, 26, 0.5, ['NUVOTON', 'NCT6798D', '2231'], size=1.5)
    soic(b.at(40, -58 - 22, 0, 90), 8, ['25Q256', 'BIOS'], size=0.75)
    qfp(b.at(-80, -8), 9, 9, 16, 16, 0.5, ['RTL8125', 'BG'], size=1.25)
    crystal(b.at(-91, -2, 0, 90), '25.000')
    qfn(b.at(-86, 88 - 60), 6, ['ASM', '3142'], 10, 0.5)
    button(b.at(108, -112), '#c8261c')
    for i in range(4):
        led_smd(b.at(98, 96 + i * 4), ('#ff3a22', '#ffd23a', '#ffffff', '#3bff6a')[i], 1 if i == 3 else 0)
        res(b.at(102.6, 96 + i * 4), '331', '0603')
        b.ref(('CPU', 'DRAM', 'VGA', 'BOOT')[i], 92.4, 96 + i * 4, 1.4)
    for x, y in ((40, -20), (46, -27), (24, 4), (38, -100), (46, -106), (-52, -104), (-60, -112)):
        elco_smd(b.at(x, y), 3.15, 5.6, ('100', '16V', 'VT'))
    for x, y in ((42, 2), (-68, -104), (16, 4)):
        choke(b.at(x, y), 6, 3, '2R2')
        so8fet(b.at(x + 9, y), ['4C09N'], 5, 5.6)
    b.ref('DESTRIPA  B9-M', -52, -8, 4.4)
    b.ref('mATX  REV 1.2', -60, -14, 1.8)
    for hx, hy in HOLES:
        screw(b.at(hx, hy), 3.2, 2)
        b.at(hx, hy, -8).cyl(3, 6.4, mat('#c9a14a', 1, 0.3))
    av = [(-40, 9, 34, 86), (-72, 6, -34, 92), (-80, 6, -56, 86), (-38, 84, 14, 112), (55, -30, 96, 118), (99, 8, 118, 74), (-82, 100, -58, 120), (90, -10, 104, 90), (52, -45, 72, -30), (11, 95, 47, 120), (94, -46, 110, -30),
          (-81, -33, 22, -19), (-81, -72, 22, -40), (-40, -58, 48, -34), (-84, -52, -52, -40), (-84, -94, -52, -82), (50, -98, 98, -50), (8, -108, 40, -76), (-6, -106, 10, -82), (-100, -100, -82, -84), (-112, -82, -64, -70), (-112, -114, -102, -80),
          (-94, -122, -74, -108), (-122, -56, -100, 104), (102, -106, 122, -52), (-30, -122, 8, -108), (46, -122, 104, -108), (-36, -110, -12, -86), (34, -88, 46, -72), (-92, -18, -68, 4), (-96, 22, -80, 36), (88, 92, 108, 112), (-86, -20, -18, -4), (32, -112, 52, -96), (-66, -118, -46, -98), (10, -4, 58, 8), (34, -32, 52, -14), (-78, -110, -54, -98), (-60, 84, -32, 112)]
    av += [(x - 5, y - 5, x + 5, y + 5) for x, y in HOLES]
    scatter(b, (-118, -118, 118, 118), 330, 9, ('0402', '0603', '0603'), avoid=av)
    # Condensadores alrededor del procesador
    for i in range(11):
        cap(b.at(-28 + i * 5, 8.4, 0, 90), '0603')
        cap(b.at(38.6, 18 + i * 5.6), '0603')
    b.finish()
    return a


CAMERA = dict(target=(0, -8, 0), dist=960, elev=57, azim=-16, lens=100)
ZOOM = {
    'chispa-usb': {'dist': 170, 'azim': -58, 'elev': 24},
    'vrm': {'dist': 170, 'azim': 38, 'elev': 34}, 'bus-i2c': {'dist': 95, 'azim': -14, 'elev': 54}, 'histeresis': {'dist': 115, 'azim': -20, 'elev': 40}, 'terminacion': {'dist': 100, 'azim': -20, 'elev': 50},
    'pila-reloj': {'dist': 150, 'azim': -24}, 'auriculares': {'dist': 150, 'azim': 20, 'elev': 32},
}

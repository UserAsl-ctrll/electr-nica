"""Tarjeta gráfica VGA de bus ISA, de principios de los noventa."""
import math

from kit import GOLD, LASER, PLASTIC, STEEL, TIN, Frame, Pcb, mat, round_rect
from parts import axial, cap, dip, dsub15, elco, header, oscillator, plcc, qfp, res, scatter, screw, soic, to92


def build():
    w = Frame()
    a = {}
    W, H = 168, 104
    y0 = -H / 2
    # Contorno con las lengüetas del bus ISA
    out = [(-W / 2, y0 + 9), (-52, y0 + 9), (-52, y0 + 0.8), (-51.2, y0), (-6.8, y0), (-6, y0 + 0.8), (-6, y0 + 9), (-2, y0 + 9), (-2, y0 + 0.8), (-1.2, y0), (77.2, y0), (78, y0 + 0.8), (78, y0 + 9), (W / 2, y0 + 9), (W / 2, H / 2), (-W / 2, H / 2)]
    b = Pcb(w, W, H, 'rojo', z=9, tilt=(0, 0), outline=out, holes=[(-79, 46, 1.6), (-79, -36, 1.6)], seed=11, reach=40, grid=0.5, px=20, finish='oro')
    for x0, n in ((-50.2, 17), (0.6, 31)):
        for i in range(n):
            b.at(x0 + i * 2.54, y0 + 4.6).pad(0, 0, 1.75, 7.6, solder=False, net=None)
    b.keep.append((-W / 2, y0, W / 2, y0 + 8))
    # Chip gráfico
    qfp(b.at(2, 2), 28, 28, 40, 40, 0.65, ['DESTRIPA', 'DV-9000', 'VGA 1 MB', '9317 KR'], h=3.4, size=2.5, foot=0.8)
    # Memoria
    for i in range(4):
        for j in range(2):
            dip(b.at(-68 + j * 27.5, 38 - i * 13.4), 20, ['HM514256', f'{9241 + i * 2}  70 ns'], socket=j == 0 and i > 1)
    # BIOS con etiqueta
    g = b.at(-26, -24)
    dip(g, 28, ['', ''], wide=15.24, socket=True)
    g.box(27, 11, 0.12, mat('#ece6d2', 0, 0.6), z=8.1, bevel=0.03, r=0.6)
    g.text('VGA BIOS', 3, mat('#1f2026', 0, 0.7), y=1.8, z=8.23)
    g.text('v2.14  (C) 1993', 1.7, mat('#1f2026', 0, 0.7), y=-2.2, z=8.23)
    # Adaptador de niveles junto al bus
    for i, t in enumerate(('74LS245', '74LS245', '74HCT125')):
        soic(b.at(14 + i * 21, -33), 20 if i < 2 else 14, [t, '9308'], size=1.3, bw=7.2 if i < 2 else 3.9, h=2.3 if i < 2 else 1.6)
    a['niveles'] = (b.world(39, y0 + 5, 0), b.world(30, -36, 1))
    # Puerta NAND
    dip(b.at(41, -20), 14, ['SN74HC00N', '9310 A'])
    b.ref('U7', 41, -13.6, 1.6)
    a['nand'] = b.world(41, -20, 4)
    # Reset
    elco(b.at(-68, -28), 4, 11, '#1a2340', label='10µF')
    axial(b.at(-56, -27, 0, 90), (1, 0, 3, -1))
    b.ref('RESET', -62, -37.5, 1.7)
    a['reset'] = b.world(-66, -28, 7)
    # Relojes
    oscillator(b.at(10, 38), '25.175 MHz')
    oscillator(b.at(36, 38), '28.322 MHz')
    # DAC de resistencias y su chip
    plcc(b.at(46, 9), 16.6, ['DAC', 'BT476', '9244'], size=1.9)
    codes = [(4, 7, 1, -1), (1, 0, 2, -1), (2, 2, 2, -1), (4, 7, 2, -1), (4, 7, 1, -1), (1, 0, 2, -1), (2, 2, 2, -1), (4, 7, 2, -1)]
    for i, c in enumerate(codes):
        axial(b.at(66, 24 - i * 3.6), c)
    b.ref('R G B', 66, 28.2, 1.8)
    a['dac'] = b.world(66, 13, 2)
    # Sincronismo y puente
    to92(b.at(59, -13), ('2N', '7000'))
    axial(b.at(68, -14), (4, 7, 2, -1))
    b.ref('HSYNC', 63, -8.6, 1.6)
    a['sincronismo'] = b.world(59, -13, 5)
    header(b.at(-6, 25.5), 3)
    j = b.at(-4.73, 25.5)
    j.box(5, 2.5, 6, mat('#2a63c4', 0, 0.4), z=2.6, bevel=0.25)
    b.ref('SCANLINES', -6, 21.8, 1.5)
    a['scanline'] = b.world(-5, 25.5, 7)
    header(b.at(-10, 45.5), 13, 2, h=8.5)
    b.ref('FEATURE', -36, 45.5, 1.6)
    for x, y, r in ((24, 24, 4), (62, 40, 4), (52, 40, 4), (-82 + 9, 47.5, 2.6)):
        elco(b.at(x, y), r, 11 if r > 3 else 7, '#16171b', '#d8b545', label='22µF')
    for x, y, r in ((-41, 38, 90), (-41, 24.6, 90), (-41, 11.2, 90), (-41, -2.2, 90), (22, -20, 0), (-52, -12, 0), (24, 18, 90), (24, 10, 90), (33.5, 20, 0)):
        cap(b.at(x, y, 0, r), '1206', '#b8925c')
    scatter(b, (-20, -14, 32, 46), 40, 7, ('0805', '0603', '0805'), avoid=[(-16, -16, 20, 20), (-2, 30, 48, 46), (-13, 21, 2, 30), (-28, 42, 8, 49), (19, 5, 37, 29), (29, -28, 53, -12)])
    b.ref('DESTRIPA VGA-16', -55, -40, 2.2)
    b.ref('REV 2.1', 55, 47.6, 1.7)
    b.finish()
    # Soporte metálico y conector
    s = b.at(W / 2 + 1.2, 0)
    zn = mat('#c9cbd0', 1, 0.32, aniso=0.5)
    k = s.at(0, 0, 0, 90, (90, 0))
    k.prism(round_rect(120, 18.4, 0.6), 0.9, zn, x=2, y=4.5, bevel=0.15)
    dsub15(b.at(W / 2 + 2.2, 13, 6.4, 90, (90, 0)))
    a['buffer-video'] = b.world(W / 2 + 6, 13, 6)
    return a


CAMERA = dict(target=(4, -5, 0), dist=590, elev=57, azim=14, lens=100)
ZOOM = {
    'buffer-video': {'dist': 170, 'azim': 58, 'elev': 24},
    'reset': {'dist': 120, 'azim': -30, 'elev': 34}, 'niveles': {'dist': 150, 'azim': -14, 'elev': 36}, 'nand': {'dist': 135, 'azim': -25},
    'dac': {'dist': 125, 'azim': -38, 'elev': 36}, 'sincronismo': {'dist': 95, 'azim': -20, 'elev': 24}, 'scanline': {'dist': 100},
}

"""Consola ESP32: placa de desarrollo, pantalla a color y batería de litio."""
import math
import random

from PIL import Image, ImageDraw, ImageFont

import kit
from kit import ALU, BRUSHED, GOLD, PLASTIC, STEEL, TIN, Frame, Pcb, image_mat, mat, round_rect
from parts import (RUBBER_WIRE, button, cap, choke, diode, elco_smd, header, jst, led_smd, qfn, res, scatter, screw, soic, solder_row, sot23, sot223, usb_c)


def screen_image():
    """Lo que enseña la pantalla: un juego de naves con aspecto de matriz de puntos."""
    W, H = 160, 120
    im = Image.new('RGB', (W, H), '#0b1024')
    d = ImageDraw.Draw(im)
    rnd = random.Random(4)
    for _ in range(70):
        x, y = rnd.randrange(W), rnd.randrange(H)
        im.putpixel((x, y), rnd.choice([(90, 100, 150), (200, 210, 255), (60, 70, 110)]))
    d.polygon([(0, 120), (0, 96), (24, 88), (46, 100), (70, 84), (98, 102), (124, 90), (160, 104), (160, 120)], fill='#5a2a6e')
    d.polygon([(0, 120), (0, 108), (34, 100), (60, 112), (92, 104), (130, 114), (160, 110), (160, 120)], fill='#8a3f7f')
    alien = ['00100100', '01111110', '11011011', '11111111', '10111101', '10100101']
    for r, c in enumerate(('#ff5a4d', '#ffb02e', '#4be0a0')):
        for k in range(6):
            for j, row in enumerate(alien):
                for i, b in enumerate(row):
                    if b == '1':
                        d.rectangle((18 + k * 21 + i * 1.5, 22 + r * 15 + j * 1.5, 19 + k * 21 + i * 1.5, 23 + r * 15 + j * 1.5), fill=c)
    d.polygon([(78, 98), (84, 84), (90, 98)], fill='#e8f0ff')
    d.rectangle((83, 70, 85, 78), fill='#ffe14a')
    f = ImageFont.truetype(kit.FONT, 9)
    d.text((6, 4), '01850', fill='#ffffff', font=f)
    d.text((112, 4), 'VIDA 3', fill='#ffe14a', font=f)
    big = im.resize((W * 8, H * 8), Image.NEAREST)
    p = kit.TMP + '/pantalla.png'
    big.save(p)
    return p


def build():
    w = Frame()
    a = {}
    # ---- Placa principal ----
    holes = [(-30, 62, 1.6), (30, 62, 1.6), (-30, -62, 1.6), (30, -62, 1.6)]
    b = Pcb(w, 68, 132, 'azul', x=-42, z=7, holes=holes, r=4, seed=5, reach=34)
    for s in (-1, 1):
        solder_row(b.at(s * 31.8, 0, 0, 90), 38)
    for hx, hy, _ in holes:
        screw(b.at(hx, hy), 2.7)
        b.at(hx, hy, -7).cyl(2.6, 5.4, mat('#c9a14a', 1, 0.3))
    # Módulo ESP32: placa negra, antena impresa y blindaje
    m = Pcb(b.at(0, 40, 0.8), 25.5, 38, 'negro', thick=0.8, r=0.3, seed=9, holes=())
    m.keep.append((-13, -19, 13, 19))
    for s in (-1, 1):
        g = b.at(0, 40)
        for i in range(17):
            y = 10 - i * 1.6
            m.pads.append((s * 12.3, y, 1.0, 0.9, 0, 1, 0, None, 'rect'))
            g.blob(1.6, 0.95, 0.75, TIN(), s * 12.9, y, 0.1)
            g.pad(s * 13.3, y, 1.9, 0.95, solder=False)
    ant = [(-11, 12.2), (-11, 17.6), (-7.5, 17.6), (-7.5, 13.6), (-4.5, 13.6), (-4.5, 17.6), (-1.5, 17.6), (-1.5, 13.6), (1.5, 13.6), (1.5, 17.6), (4.5, 17.6), (4.5, 13.6), (7.5, 13.6), (7.5, 17.6), (11, 17.6)]
    for p, q in zip(ant, ant[1:]):
        m.box(abs(p[0] - q[0]) + 0.7, abs(p[1] - q[1]) + 0.7, 0.03, GOLD(), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0, bevel=0)
    m.box(19.6, 24, 2.5, BRUSHED(), y=-3.4, bevel=0.35, r=0.7)
    ink = mat('#3a3c42', 0.2, 0.7, wear=0)
    m.text('ESP32-S3', 2.7, ink, y=2.4, z=2.503)
    m.text('WROOM-1', 2.1, ink, y=-1.2, z=2.503)
    m.text('2,4 GHz  WiFi + BT', 1.25, ink, y=-4.4, z=2.503)
    for i in range(11):
        random.seed(i)
        for j in range(11):
            if random.random() < 0.5:
                m.box(0.42, 0.42, 0.004, ink, -7.6 + i * 0.42, -13 + j * 0.42, 2.5, bevel=0)
    m.finish()
    # Desacoplo junto al módulo
    cap(b.at(-20, 27, 0, 90), '0805')
    cap(b.at(-20, 31.5, 0, 90), '0603')
    elco_smd(b.at(-24.5, 21, 0, 90), 3.15, 5.6, ('100', '10V', 'FK'))
    a['desacoplo'] = b.world(-24.5, 21, 5.6)
    # Regulador
    sot223(b.at(13, -22, 0, 90), ['AMS1117', '3.3'])
    cap(b.at(22, -17, 0, 90), '1206')
    cap(b.at(22, -27, 0, 90), '1206')
    a['regulador'] = b.world(13, -22, 1.7)
    # Divisor de batería
    res(b.at(24, 8, 0, 90), '104', '0805')
    res(b.at(24, 3.5, 0, 90), '104', '0805')
    cap(b.at(27.3, 5.6, 0, 90), '0603')
    a['divisor-bateria'] = b.world(24, 5.8, 0.6)
    b.ref('BAT', 24, 12, 1.5)
    # LED de estado
    led_smd(b.at(-22, -8, 0, 90), '#ff2a14', 1)
    res(b.at(-22, -13, 0, 90), '331', '0805')
    b.ref('ON', -26, -8, 1.6)
    a['led-estado'] = b.world(-22, -8, 0.8)
    # Indicador bicolor junto al USB
    led_smd(b.at(-15, -50), '#ff2a14', 0.8)
    led_smd(b.at(-15, -54), '#25e05a', 0.5)
    res(b.at(-20, -50), '561')
    res(b.at(-20, -54), '391')
    b.ref('CHG', -24.4, -52, 1.5)
    a['bicolor'] = b.world(-15, -52, 0.8)
    # Botones
    for x, t in ((-25, 'RST'), (24, 'BOOT')):
        button(b.at(x, -40))
        b.ref(t, x, -46, 1.6)
        res(b.at(x - 6.5 if x > 0 else x + 7, -40, 0, 90), '103')
    a['boton'] = b.world(24, -40, 5)
    # USB, puente serie y batería
    usb_c(b.at(0, -62.5))
    soic(b.at(-3, -32, 0, 90), 16, ['CH340C', '2344'])
    qfn(b.at(5, -47), 4, ['4056'], 5, 0.5)
    choke(b.at(-14, -22), 5, 2.6, '4R7')
    diode(b.at(14, -48, 0, 90), 'SS34')
    a['polaridad'] = b.world(14, -48, 2.2)
    jst(b.at(22, -56, 0, 0))
    b.ref('+  -', 22, -51.2, 1.6)
    for x, y, r in ((-6, 6, 0), (2, 6, 0), (8, 10, 90), (-12, 8, 0), (-10, -6, 90), (4, -6, 0), (12, -4, 0), (-28, 2, 90), (-4, 12, 0), (6, 0, 0), (-16, 1, 90)):
        (res if (x + y) % 2 else cap)(b.at(x, y, 0, r), *(['103'] if (x + y) % 2 else []))
    sot23(b.at(-8, 0), 'J3Y')
    sot23(b.at(16, 14), 'L6')
    soic(b.at(0, -14), 8, ['25Q128', 'JVSQ'], size=0.75)
    scatter(b, (-28, -30, 28, 15), 46, 3, avoid=[(-26, -18, -18, -2), (-23, -4, -21, 0), (-28, 14, -17, 34), (7, -29, 24, -14), (20, 0, 29, 13), (-18, -25, -9, -17), (-8, -40, 3, -22), (-4, -19, 5, -9), (-11, -3, -5, 3), (13, 11, 19, 17), (-14, 4, 10, 14), (-20, -6, 14, 3)])
    b.ref('DESTRIPA  R2', 0, 18.4, 1.7)
    b.finish()

    # ---- Pantalla ----
    t = Pcb(w, 86, 56, 'rojo', x=50, y=44, z=5, rot=-5, holes=[(-40, 25, 1.6), (40, 25, 1.6), (-40, -25, 1.6), (40, -25, 1.6)], r=1.5, seed=3)
    t.keep.append((-34, -28, 34, 28))
    solder_row(t.at(-40.6, 0, 0, 90), 14)
    for y, s in zip(range(14), ('VCC', 'GND', 'CS', 'RST', 'DC', 'MOSI', 'SCK', 'LED', 'MISO', 'T_CLK', 'T_CS', 'T_DIN', 'T_DO', 'T_IRQ')):
        t.ref(s, -36.6, 16.5 - y * 2.54, 1.05)
    t.box(69, 50.5, 3.4, mat('#e9eaec', 0, 0.4), x=1, bevel=0.3, r=0.8)
    t.box(68, 49.5, 0.9, mat('#08090c', 0, 0.06, coat=1), x=1, z=3.4, bevel=0.2, r=0.6)
    t.decal(58, 43.5, image_mat(screen_image(), rough=0.08, emit=1.6, coat=1, interp='Closest'), x=3, z=4.32)
    for hx, hy, _ in t.holes:
        t.at(hx, hy, -5).cyl(2.4, 3.4, mat('#c9a14a', 1, 0.3))
        screw(t.at(hx, hy), 2.5)
    t.finish()

    # ---- Batería ----
    c = w.at(48, -34, 0, 4)
    foil = mat('#c4c7cc', 0.75, 0.38, grain=0.05, scale=0.05)
    c.box(66, 46, 8.6, foil, bevel=2.2, r=3, seg=5)
    c.box(66, 5, 1.2, foil, y=25, z=3.6, bevel=0.4)
    kapton = mat('#d99a1e', 0, 0.2, coat=0.6, grain=0.05, scale=0.6)
    c.box(66.4, 9, 1.6, kapton, y=22.2, z=7.3, bevel=0.6, r=1)
    ink = mat('#23242a', 0, 0.6, wear=0)
    c.text('Li-Po 3,7 V', 6.4, ink, y=2, z=8.61, font=kit.FONT)
    c.text('2000 mAh  7,4 Wh', 3.6, ink, y=-6, z=8.61)
    c.text('No perforar ni cortocircuitar', 2.2, ink, y=-13, z=8.61)
    # Cables
    o = b.at(22, -56)
    p = lambda x, y, z: tuple(o.m.inverted() @ w.world(x, y, z))
    for k, (col, dy) in enumerate((('#c81e1a', 0), ('#141418', -2.4))):
        x = (k - 0.5) * 2
        o.tube([(x, -3, 2.6), (x, -9, 2.4), p(-15 + dy, -76 + dy, 1.4), p(1, -79 + dy, 1.2), p(11 + dy, -64, 1.4), p(7 + dy, -30, 3), p(9.5 + dy, -11 + dy, 4.6), tuple(o.m.inverted() @ c.world(-36, 22.4 + dy, 4.4)), tuple(o.m.inverted() @ c.world(-30, 22.4 + dy, 4.6))], 0.8, RUBBER_WIRE(col))
    o.box(5.2, 5, 3.6, mat('#ece8dc', 0, 0.45, sss=0.15), 0, -2.6, 0.9, bevel=0.2)
    cols = ['#d3221c', '#17181c', '#e8b423', '#2f7d3b', '#2a5bc0', '#e07a1f', '#e9e7e0', '#7a4bb0', '#6e7076']
    for i, col in enumerate(cols):
        y0 = 24 - i * 2.54
        q = t.world(-40.6, 16.5 - i * 2.54, 1.2)
        s = b.world(31.8, y0, 1.2)
        w.tube([tuple(s), (s.x + 1.5, s.y, s.z + 4.5), ((s.x + q.x) / 2, (s.y + q.y) / 2 + 1, 13 + (i % 3) * 1.3), (q.x - 1.5, q.y, q.z + 4.5), tuple(q)], 0.7, RUBBER_WIRE(col))
    a['divisor-bateria'] = (c.world(-10, -4, 8.6), a['divisor-bateria'])
    a['polaridad'] = (b.world(22, -56, 6), b.world(18, -51, 2))
    a['usb-c'] = b.world(0, -62, 1.6)
    a['desacoplo'] = (b.world(2, 37, 3.4), a['desacoplo'])
    return a


CAMERA = dict(target=(8, -4, 0), dist=560, elev=58, azim=-7, lens=100)
ZOOM = {'usb-c': {'dist': 75, 'azim': -30, 'elev': 34}, 'led-estado': {'dist': 55}, 'divisor-bateria': {'dist': 62}, 'bicolor': {'dist': 60}, 'polaridad': {'dist': 100, 'azim': -40}, 'regulador': {'dist': 70}, 'desacoplo': {'dist': 85}}

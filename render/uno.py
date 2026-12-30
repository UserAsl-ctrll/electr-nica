"""Arduino Uno R3 con las medidas de sus planos: cada patilla está en su milímetro. El USB queda a la izquierda (-x)."""
import os

import kit
from kit import EPOXY, GOLD, LASER, PLASTIC, STEEL, TIN, WHITE_INK, Frame, Pcb, mat, piece
from parts import button, cap, crystal, diode, elco_smd, header, led_smd, qfn, res, sot23, sot223

W, H, Z = 68.58, 53.34, 4.6  # Z: altura de la cara de arriba sobre la mesa
X = lambda x: x - W / 2
Y = lambda y: y - H / 2
# Patillas: nombre, x en milímetros desde la esquina. Salen de los planos de la placa.
POWER = [('IOREF', 30.48), ('RESET', 33.02), ('3V3', 35.56), ('5V', 38.1), ('GND', 40.64), ('GND2', 43.18), ('VIN', 45.72)]
ANALOG = [(f'A{i}', 50.8 + 2.54 * i) for i in range(6)]
HIGH = [('SCL', 18.796), ('SDA', 21.336), ('AREF', 23.876), ('GND3', 26.416)] + [(f'D{13 - i}', 28.956 + 2.54 * i) for i in range(6)]
LOW = [(f'D{7 - i}', 45.72 + 2.54 * i) for i in range(8)]


def usb_b(f):
    """Conector USB tipo B. La boca mira hacia -x."""
    f.box(16.4, 12, 10.8, STEEL(), 1.6, 0, 0.2, bevel=0.35)
    k = f.at(-6.62, 0, 5.6, 0, (0, -90))
    k.box(8.2, 8.8, 0.05, mat('#08080a', 0, 0.9), bevel=0)
    k.box(3.2, 5.8, 1.2, PLASTIC('#e8e6df'), bevel=0.3)
    for s in (-1, 1):
        f.box(2.4, 0.4, 3, TIN(), 4, s * 6.1, -1.4, bevel=0.1)


def jack(f):
    """Enchufe de corriente de 2,1 mm. La boca mira hacia -x."""
    k = PLASTIC('#17181c', 0.5)
    f.box(10.8, 9, 6.6, k, 1.4, 0, 0.2, bevel=0.35)
    g = f.at(0, 0, 6.4, 0, (0, -90))
    g.cyl(4.5, 13.6, k, z=-6.8, bevel=0.35)
    g.cyl(3.1, 0.06, mat('#050506', 0, 0.9), z=6.8, bevel=0)
    g.cyl(1, 1.2, GOLD(), z=6.2, bevel=0.3)
    f.box(3.4, 9, 10.9, k, -5, 0, 0.2, bevel=0.35)


def word(n):
    return {'3V3': '3.3V', 'GND2': 'GND', 'GND3': 'GND'}.get(n, ('~' if n in ('D3', 'D5', 'D6', 'D9', 'D10', 'D11') else '') + (n[1:] if n[0] == 'D' else n))


def strip(b, pins, y):
    x0, x1 = pins[0][1], pins[-1][1]
    header(b.at(X((x0 + x1) / 2), Y(y)), len(pins), female=True, color='#1b1c20')
    for n, x in pins:
        b.mark(n, X(x), Y(y), 8.6)
        # Rótulo en el costado, que es lo que se ve con los cables puestos
        b.at(X(x), Y(y) - 1.29, 4.4, 0, (90, 0)).text(word(n), 1.75, WHITE_INK(), rot=90)


def build():
    with piece('placa'):
        board()


def board():
    b = Pcb(Frame().at(0, 0, Z), W, H, 'azul', r=1, seed=21, reach=24, grid=0.3, px=30, holes=[(X(x), Y(y), 1.6) for x, y in ((13.97, 2.54), (15.24, 50.8), (66.04, 7.62), (66.04, 35.56))],
            outline=[(X(x), Y(y)) for x, y in ((0, 0), (66.04, 0), (66.04, 2.54), (68.58, 5.08), (68.58, 37.85), (66.04, 40.39), (66.04, 51.82), (64.52, 53.34), (0, 53.34))])
    with piece('usb'):
        usb_b(b.at(X(1), Y(38.1)))
    with piece('jack'):
        jack(b.at(X(5), Y(7.6)))
    with piece('diodo'):
        diode(b.at(X(16.6), Y(4.6)), 'M7')
    with piece('regulador'):
        sot223(b.at(X(17.2), Y(26.6), 0, 90), ['NCP1117', '5.0'])
    with piece('regulador33'):
        sot23(b.at(X(24.6), Y(23), 0, 90), 'LR33')
    with piece('condensadores'):
        for x in (17.4, 24.4):
            elco_smd(b.at(X(x), Y(13.6)), 3.1, 5.4, ('47', '25V', 'UT'))
    with piece('fusible'):
        f = b.at(X(14.4), Y(43.6), 0, 90)
        f.box(4.5, 3.2, 0.8, mat('#c9a13a', 0, 0.45, grain=0.01), z=0.05, bevel=0.1)
        for s in (-1, 1):
            f.box(0.7, 3.2, 0.9, TIN(), s * 2.1, 0, 0.02, bevel=0.1)
            f.pad(s * 2.3, 0, 1.4, 3.3)
        f.text('500', 1.2, mat('#3a2a12', 0, 0.6, wear=0), z=0.856)
    with piece('chip-usb'):
        qfn(b.at(X(21.4), Y(37.2), 0, 45), 5, ['MEGA', '16U2'], 8, 0.5, size=0.85)
    with piece('cristal'):
        crystal(b.at(X(29.6), Y(28.4), 0, 0), '16.000')
    with piece('reset'):
        button(b.at(X(6.2), Y(49)), '#c8452e', 5.2)
    # Zócalo y chip
    chip = b.at(X(48.6), Y(15.6))
    with piece('zocalo'):
        k = PLASTIC('#1d1e23')
        for s in (-1, 1):
            chip.box(36, 2.8, 4, k, 0, s * 3.9, 0, bevel=0.15)
            for i in range(14):
                chip.pad((i - 6.5) * 2.54, s * 3.81, 1.7, 1.7, hole=0.9, shape='round', solder=False)
        for x in (-17, -4, 4, 17):
            chip.box(1.8, 6, 3.4, k, x, 0, 0, bevel=0.15)
    with piece('chip'):
        up = chip.at(0, 0, 3.6)
        for i in range(14):
            for s in (-1, 1):
                up.box(1.45, 0.28, 3, TIN(), (i - 6.5) * 2.54, s * 3.81, 0.2, bevel=0.05)
                up.box(1.45, 0.9, 0.28, TIN(), (i - 6.5) * 2.54, s * 3.4, 3.0, bevel=0.06)
        up.box(35.2, 6.6, 3.4, EPOXY(), z=1.1, bevel=0.25, taper=0.25)
        up.cyl(1.1, 0.02, mat('#0a0b0d', 0, 0.5), -16.6, 0, 4.5)
        up.text('ATMEGA328P-PU', 1.9, LASER(), 0, 1.2, 4.51)
        up.text('8 bits   16 MHz', 1.4, LASER(), 0, -1.4, 4.51)
    for name, tone, x, y, ink in (('led-on', '#36d06a', 61, 38.6, 'ON'), ('led-l', '#ffb43a', 29.4, 43.6, 'L'), ('leds-datos', '#ffb43a', 29.4, 37.6, 'TX'), ('leds-datos', '#ffb43a', 29.4, 34.4, 'RX')):
        with piece(name):
            led_smd(b.at(X(x), Y(y)), tone, 1 if name == 'led-on' else 0.15)
        b.ref(ink, X(x) + (2.9 if name != 'led-on' else 0), Y(y) + (0 if name != 'led-on' else 2.2), 1.3)
    b.mark('L', X(29.4), Y(43.6), 1)
    with piece('icsp'):
        header(b.at(X(64.6), Y(27.8), 0, 90), 3, 2)
    with piece('tira-digital'):
        strip(b, HIGH, 50.8)
        strip(b, LOW, 50.8)
    with piece('tira-potencia'):
        strip(b, POWER, 2.54)
    with piece('tira-analogica'):
        strip(b, ANALOG, 2.54)
    # Rótulos junto a cada patilla, como en la placa de verdad
    for n, x in HIGH + LOW:
        b.ref(word(n), X(x), Y(46.8), 1.15, 90)
    for n, x in POWER + ANALOG:
        b.ref(word(n), X(x), Y(6.8), 1.3, 90)
    b.ref('DIGITAL (PWM ~)', X(49), Y(43.4), 1.7)
    b.ref('UNO', X(47), Y(35.4), 5.4)
    b.ref('POWER', X(38), Y(24.6), 1.2)
    for x, y, k in ((36, 23.6, 'c'), (39, 23.6, 'c'), (33.4, 38, 'r'), (33.4, 35, 'r'), (26, 41.4, 'r'), (26, 45.2, 'r'), (13.6, 34, 'c'), (27.4, 23.6, 'c'), (56.4, 38.6, 'r'), (56.4, 30.6, 'c'), (52, 30.6, 'r')):
        (cap if k == 'c' else res)(b.at(X(x), Y(y), 0, 0), **({} if k == 'c' else {'code': '102'}))
    b.finish()
    # Por debajo asoman las patas soldadas
    for n, x in POWER + ANALOG + HIGH + LOW:
        b.box(0.6, 0.6, 1.4, TIN(), X(x), Y(2.54 if (n, x) in POWER + ANALOG else 50.8), -3, bevel=0)


def main():
    """Foto de portada: python uno.py"""
    kit.reset()
    kit.studio(0.5, 30)
    build()
    kit.floor()
    kit.rig((0, 0, 4), 95)
    kit.camera((-1, 0, 5), 262, 44, -24, 85)
    png = os.path.join(kit.TMP, 'uno.png')
    kit.shoot(png, 1100, 800, 72)
    kit.export(png, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'arduino.webp'), 86, 0.05)


if __name__ == '__main__':
    main()

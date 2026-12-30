"""El cajón de piezas de la mesa. Cada una se modela en el origen; la app la copia y la coloca donde toca.

Los puntos `<pieza>.<terminal>` son las puntas donde se engancha el cable; `<pieza>.eje` es el centro de giro de lo que se mueve.
"""
import math

import componentes
import parts as P
import robot
from kit import ALU, EPOXY, GOLD, LASER, PLASTIC, STEEL, TIN, WHITE_INK, Frame, Pcb, bpy, mat, piece


def foot(f, x0, x1, z, y=0, r=0.3):
    """Pata que sale del cuerpo, baja y se apoya en la mesa."""
    k = 1 if x1 > x0 else -1
    f.tube([(x0, y, z), (x0 + k * 1.4, y, z), (x0 + k * 2.4, y, 0.5), (x1, y, 0.5)], r, TIN())


def resistor(f):
    P.axial(f.at(0, 0, 0.4), (len(P.COLORS) - 1,) * 4, 6.6, pads=False)
    for k, n in ((-1, 'a'), (1, 'b')):
        foot(f, k * 3, k * 13, 1.65)
        f.mark(f'resistencia.{n}', k * 12, 0, 0.8)


def led(f, tone, name):
    P.led5(f.at(0, 0, 9), tone, 0, legs=1)
    for k, n in ((-1, 'k'), (1, 'a')):
        f.tube([(k * 1.27, 0, 9), (k * 1.27, 0, 3), (k * 2.4, 0, 0.6), (k * (9 if k > 0 else 7), 0, 0.5)], 0.3, TIN())
        f.mark(f'{name}.{n}', k * (8.5 if k > 0 else 6.5), 0, 0.8)


def push(f):
    """Pulsador de 12 mm con su capuchón."""
    f.box(12, 12, 3.6, PLASTIC('#1a1b1f'), z=1.6, bevel=0.3)
    f.box(12, 12, 0.4, STEEL(), z=5.2, bevel=0, r=0.8)
    for k, n in ((-1, 'a'), (1, 'b')):
        for y in (-2.6, 2.6):
            f.tube([(k * 5.6, y, 2), (k * 7.4, y, 1.8), (k * 8.2, y, 0.5), (k * 11, y, 0.5)], 0.35, TIN())
        f.mark(f'pulsador.{n}', k * 10.4, -2.6, 0.8)
    with piece('pulsador-tapa'):
        f.cyl(4.7, 4.4, mat('#d8432b', 0, 0.35, coat=0.3), z=5.9, bevel=0.7)


def pot(f):
    f.lathe([(0, 1.6), (8, 1.6), (8.3, 1.9), (8.3, 8), (7.9, 8.6), (0, 8.6)], STEEL(), seg=96)
    f.box(17, 5, 1.6, mat('#7a4a22', 0, 0.45), y=-9.4, z=1.6, bevel=0)
    for x, n in ((-5, 'a'), (0, 'w'), (5, 'b')):
        f.box(1.5, 7, 0.6, TIN(), x, -13.4, 2.1, bevel=0)
        f.mark(f'potenciometro.{n}', x, -16.2, 2.8)
    f.cyl(3.5, 3, mat('#c9a14a', 1, 0.28), z=8.4, bevel=0)
    f.mark('potenciometro.eje', 0, 0, 0)
    with piece('potenciometro-mando'):
        k = PLASTIC('#22242b', 0.4)
        pts = [((7.4 if i % 2 else 6.9) * math.cos(math.radians(i * 7.5)), (7.4 if i % 2 else 6.9) * math.sin(math.radians(i * 7.5))) for i in range(48)]
        f.prism(pts, 9, k, z=10.4, bevel=0)
        f.cyl(6.2, 0.9, k, z=19.4, bevel=0.3)
        f.box(1.1, 5.4, 0.2, WHITE_INK(), 0, 3.6, 20.3, bevel=0)


def ldr(f):
    f.at(0, 0, 9).cyl(3.6, 2, mat('#d9b48a', 0, 0.5), bevel=0.3)
    top = f.at(0, 0, 11.02)
    top.cyl(3.1, 0.05, mat('#c4552d', 0, 0.35, coat=0.6), bevel=0)
    for i in range(5):
        top.box(4.6 - abs(i - 2) * 0.9, 0.42, 0.05, mat('#f1d9a8', 0, 0.4), 0.3 if i % 2 else -0.3, (i - 2) * 1.05, 0.05, bevel=0)
    for k, n in ((-1, 'a'), (1, 'b')):
        f.tube([(k * 1.7, 0, 9.2), (k * 1.7, 0, 3), (k * 2.8, 0, 0.6), (k * 9, 0, 0.5)], 0.28, TIN())
        f.mark(f'ldr.{n}', k * 8.4, 0, 0.8)


def to92(f, name, lines, legs):
    g = f.at(0, 0, 5)
    pts = [(2.3 * math.cos(a), 2.3 * math.sin(a)) for a in [math.radians(-32 + 244 * i / 16) for i in range(17)]]
    g.prism(pts, 4.8, EPOXY(), bevel=0)
    for i, s in enumerate(lines):
        g.text(s, 1.2, LASER(), 0, -1.24, 3.2 - i * 1.5, axis='y')
    for k, n in zip((-1, 0, 1), legs):
        f.tube([(k * 1.27, 0, 5.2), (k * 1.27, -0.2, 3), (k * 3.4, -3, 0.6), (k * 4.4, -8, 0.5)], 0.26, TIN())
        f.mark(f'{name}.{n}', k * 4.3, -7.6, 0.8)


def buzzer(f):
    f.cyl(6, 9.4, PLASTIC('#17181c', 0.38), z=1.4, bevel=0.5)
    f.cyl(1.3, 0.04, mat('#020203', 0, 0.9), z=10.8, bevel=0)
    f.text('+', 2.6, WHITE_INK(), 4, 0, 10.81)
    for k, n in ((-1, 'n'), (1, 'p')):
        f.tube([(k * 3.4, 0, 1.6), (k * 3.6, 0, 0.6), (k * 7, 0, 0.5), (k * 10.5, 0, 0.5)], 0.32, TIN())
        f.mark(f'zumbador.{n}', k * 10, 0, 0.8)


def diode(f):
    f.lathe([(0, -2.6), (1.25, -2.6), (1.35, -2.4), (1.35, 2.4), (1.25, 2.6), (0, 2.6)], EPOXY(), z=1.7, axis='x')
    f.lathe([(1.36, 1.3), (1.38, 1.3), (1.38, 2.1), (1.36, 2.1)], mat('#d9dadd', 0, 0.4), z=1.7, axis='x')
    for k, n in ((-1, 'a'), (1, 'k')):
        foot(f, k * 2.5, k * 11, 1.7, r=0.36)
        f.mark(f'diodo.{n}', k * 10.4, 0, 0.8)


def motor(f):
    g = f.at(0, 0, 11, 0, (0, 90))
    g.lathe([(0, -14), (9.4, -14), (9.9, -13.4), (9.9, 12), (9.4, 12.8), (3.4, 12.8), (3.4, 14.4), (0, 14.4)], STEEL(), seg=96)
    g.cyl(9.4, 1.8, PLASTIC('#e8e6df', 0.45), z=-15.6, bevel=0.4)
    f.box(20, 15, 5, PLASTIC('#22242b', 0.5), z=0, bevel=0.5)
    for s, n in ((-1, 'a'), (1, 'b')):
        g.box(2, 0.5, 4, TIN(), 0, s * 5, -19, bevel=0)
        f.tube([(-18.6, s * 5, 11), (-20, s * 5.2, 9), (-20.6, s * 6, 3), (-22, s * 6.6, 0.9), (-26, s * 7, 0.9)], 0.75, P.RUBBER_WIRE('#c81e1a' if s < 0 else '#17181c'))
        f.box(3, 0.7, 0.7, TIN(), -27, s * 7, 0.5, bevel=0)
        f.mark(f'motor.{n}', -27.4, s * 7, 1)
    f.mark('motor.eje', 14, 0, 11)
    with piece('motor-helice'):
        g.cyl(1, 12, STEEL(), z=12, bevel=0)
        red = mat('#e6b41e', 0, 0.4, coat=0.2)
        g.cyl(2.6, 4, red, z=19, bevel=0.5)
        for i in range(3):
            g.at(0, 0, 21, i * 120, (0, 0)).at(0, 0, 0, 0, (24, 0)).box(9.4, 3.8, 0.8, red, 5.6, 0, -0.4, bevel=0, r=1.4)


def servo(f):
    blue = mat('#2f63c9', 0, 0.28, coat=0.4)
    f.box(22.8, 12.4, 22.6, blue, z=0.2, bevel=0.5)
    f.box(32.4, 12.2, 2.4, blue, z=15.8, bevel=0.3)
    f.cyl(5.9, 4.4, blue, 5.3, 0, 22.6, bevel=0.4)
    f.cyl(2.8, 4.2, blue, -1.2, 0, 22.6, bevel=0.3)
    f.at(0, -6.22, 9).text('SERVO SG90', 2.5, WHITE_INK(), 0, 0, 0, axis='y')
    for i, (n, c) in enumerate((('g', '#5a3418'), ('v', '#c81e1a'), ('s', '#ef8a1c'))):
        y = (i - 1) * 2.54
        f.tube([(-11.3, y * 0.5, 4), (-15, y * 0.5, 2), (-20, y * 0.8, 1), (-25, y, 1.4)], 0.62, P.RUBBER_WIRE(c))
        f.mark(f'servo.{n}', -34.6, y, 1.6)
        f.box(3, 0.6, 0.6, GOLD(), -33.6, y, 1.1, bevel=0)
    f.box(8, 7.8, 2.6, PLASTIC('#17181c'), -28.4, 0, 0.1, bevel=0.2)
    f.mark('servo.eje', 5.3, 0, 27)
    with piece('servo-brazo'):
        w = mat('#f2f1ec', 0, 0.4)
        f.cyl(3.4, 3, w, 5.3, 0, 26.6, bevel=0.3)
        f.prism([(0, -2.8), (15, -1.7), (16.4, -0.9), (16.4, 0.9), (15, 1.7), (0, 2.8)], 1.8, w, 5.3, 0, 28.2, bevel=0)
        f.cyl(1.4, 0.6, STEEL(), 5.3, 0, 30, bevel=0)


def sonar(f):
    b = Pcb(f, 45, 20, 'azul', z=4.2, r=0.8, seed=8, grid=0.3, px=26, holes=[(x, y, 1) for x in (-21, 21) for y in (-8.4, 8.4)])
    for s in (-1, 1):
        g = b.at(s * 13, 0.6)
        g.lathe([(0, 0), (8, 0), (8, 11.6), (7.6, 12), (7, 12), (7, 10.6), (0, 10.6)], ALU(), seg=96)
        g.cyl(6.9, 0.05, mat('#26272d', 0.3, 0.8, grain=0.04, scale=3), z=10.6, bevel=0)
        g.cyl(2.2, 0.8, mat('#8d8f96', 0.6, 0.5), z=10.6, bevel=0)
    b.ref('HC-SR04', 0, 8.4, 1.7)
    b.box(8, 3.6, 3.2, STEEL(), 0, 3.4, 0, bevel=0.6, r=1.7)
    b.ref('T', -20.6, 0.6, 1.8)
    b.ref('R', 20.6, 0.6, 1.8)
    b.at(0, -8.4).box(10.2, 2.5, 2.5, PLASTIC('#17181c'), bevel=0)
    for i, n in enumerate('vteg'):
        x = (i - 1.5) * 2.54
        b.box(0.64, 9, 0.64, GOLD(), x, -13, 0.9, bevel=0)
        b.ref({'v': 'Vcc', 't': 'Trig', 'e': 'Echo', 'g': 'Gnd'}[n], x, -4.6, 1.0, 90)
        b.mark(f'sonar.{n}', x, -16.8, 1.6)
    b.finish()
    for x in (-18, 18):
        f.box(3, 12, 2.6, PLASTIC('#22242b'), x, 0, 0, bevel=0)


def battery(f):
    robot.battery(f)
    for s, n, c in ((-1, 'n', '#17181c'), (1, 'p', '#c81e1a')):
        f.tube([(-29, s * 12, 7), (-33, s * 12, 7), (-36, s * 10, 1.6), (-42, s * 8, 0.9)], 0.85, P.RUBBER_WIRE(c))
        f.box(3, 0.8, 0.8, TIN(), -43, s * 8, 0.5, bevel=0)
        f.mark(f'portapilas.{n}', -43.6, s * 8, 1)


def capacitor(f):
    P.elco(f.at(0, 0, 1.2, 90), 4, 11.5, label='100µF 25V')
    for k, n in ((-1, 'n'), (1, 'p')):
        f.tube([(k * 1.6, 0, 1.6), (k * 2.4, 0, 0.6), (k * 5, 0, 0.5), (k * 9, 0, 0.5)], 0.32, TIN())
        f.mark(f'condensador.{n}', k * 8.4, 0, 0.8)


KIT = {
    'resistencia': resistor, 'pulsador': push, 'potenciometro': pot, 'ldr': ldr, 'zumbador': buzzer, 'diodo': diode, 'motor': motor, 'servo': servo, 'sonar': sonar,
    'portapilas': battery, 'condensador': capacitor,
    'led-rojo': lambda f: led(f, '#e01b12', 'led-rojo'), 'led-verde': lambda f: led(f, '#1fae4a', 'led-verde'), 'led-amarillo': lambda f: led(f, '#f0b414', 'led-amarillo'),
    'tmp36': lambda f: to92(f, 'tmp36', ('TMP', '36'), 'vog'), 'transistor': lambda f: to92(f, 'transistor', ('PN', '2222'), 'ebc'),
}


def build():
    assert componentes.WHITE in P.COLORS
    for name, make in KIT.items():
        with piece(name):
            make(Frame())
    for o in bpy.context.scene.objects:
        if o['pieza'] == 'pilas':  # aquí van fijas en su caja
            o['pieza'] = 'portapilas'

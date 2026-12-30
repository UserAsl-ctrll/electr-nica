"""Robot rastreador de dos ruedas: pilas AA, micromotores con encoder, puente en H y barra de sensores.

Avanza hacia +x, con el eje de las ruedas en x = 0. Las medidas coinciden con las del simulador (src/robot/bot.ts).
"""
import math

import kit
from kit import PLASTIC, RUBBER, STEEL, Frame, Pcb, mat, piece, round_rect
from parts import RUBBER_WIRE, cap, elco, jst, led_smd, qfn, qfp, res, scatter, screw, sot23, sot223, solder_row, standoff

R = 16  # radio de la rueda
SIDE = 45  # del centro a la rueda
SIDES = {1: 'izq', -1: 'der'}


def wheel(f):
    """Rueda en el plano XY, con el eje en z."""
    f.lathe([(12.4, -4), (15.4, -4), (R, -3.3), (R, 3.3), (15.4, 4), (12.4, 4), (12.4, -4)], RUBBER('#17171a'), seg=128)
    for i in range(48):  # dibujo del neumático
        a = 2 * math.pi * i / 48
        f.at(R * math.cos(a), R * math.sin(a), 0, math.degrees(a)).box(0.5, 1.1, 7, RUBBER('#101012'), -0.1, 0, -3.5, bevel=0.1)
    hub = mat('#e9e7e0', 0, 0.38, sss=0.1)
    f.lathe([(11, -3.6), (12.6, -3.6), (12.6, 3.6), (11, 3.6), (11, -3.6)], hub, seg=96)
    f.cyl(3.2, 7.6, hub, z=-3.6, bevel=0.3)
    for i in range(5):
        f.at(0, 0, 0, i * 72 + 18).box(8.6, 2.6, 2.4, hub, 7.2, 0, 0.4, bevel=0.35)
    f.cyl(1.5, 9, STEEL(), z=-4.4, bevel=0.15)


def gearmotor(f):
    """Micromotor N20 a lo largo de z: el eje sale hacia +z y el encoder queda detrás."""
    brass = mat('#d8b25a', 1, 0.3)
    gear = [round_rect(12, 10, 0.4)]
    for z in (0, 8.2):
        f.prism(gear[0], 1, brass, z=-z - 1, bevel=0.1)
    for x, y in ((-4.6, -3.6), (4.6, 3.6), (-4.6, 3.6), (4.6, -3.6)):
        f.cyl(0.8, 7.4, STEEL(), x, y, -8.3, bevel=0.05)
    for i, (x, r) in enumerate(((2, 3.2), (-2.4, 2.6), (1.4, 3.4), (-1.6, 3))):
        f.cyl(r, 1.2, brass if i % 2 else STEEL(), x, 0, -3 - i * 1.6, bevel=0.1, seg=36)
    f.cyl(1.5, 9, STEEL(), z=0, bevel=0.1)
    can = [(5.9 * math.cos(t), max(-5, min(5, 6.4 * math.sin(t)))) for t in [2 * math.pi * i / 72 for i in range(72)]]
    f.prism(can, 15, STEEL(), z=-24.4, bevel=0.35)
    f.prism([(x * 0.98, y * 0.98) for x, y in can], 1.2, PLASTIC('#e8e6df', 0.45), z=-25.6, bevel=0.2)


def encoder(f):
    """Imán en la cola del motor y la plaquita que cuenta sus pasos."""
    b = Pcb(f, 12, 13, 'verde', z=-26.2, rot=0, tilt=(180, 0), thick=1, r=0.6, seed=3, grid=0.25, px=50)
    sot23(b.at(3.4, 3.6), 'H41')
    sot23(b.at(-3.4, 3.6), 'H41')
    res(b.at(0, -4.4), '103', '0603')
    for i in range(3):
        b.at(-4 + i * 4, -5.4).pad(0, 0, 1.3, 1.3)
    b.finish()
    f.cyl(3.9, 2.4, mat('#2a2b30', 0.4, 0.4), z=-30.6, bevel=0.25)
    f.cyl(0.9, 6, STEEL(), z=-31.6, bevel=0.1)


def bracket(f):
    """Abrazadera blanca del motor."""
    w = PLASTIC('#eceae4', 0.42)
    # Con axis='y' el perfil queda boca abajo: por eso sube hacia -y.
    f.prism([(-10, 0), (-10, -2), (-7.2, -2), (-7.2, -12), (7.2, -12), (7.2, -2), (10, -2), (10, 0)], 8, w, bevel=0.35, axis='y')


def aa(f, tone, ring):
    """Pila AA a lo largo de z, con el positivo arriba."""
    f.lathe([(0, -24.6), (5.6, -24.6), (6.9, -24), (7.1, -23), (7.1, 22.4), (6.7, 23.2), (0, 23.2)], mat(tone, 0.55, 0.26, coat=0.5), seg=96)
    f.lathe([(7.13, 11), (7.13, 22.3)], mat(ring, 0.75, 0.24, coat=0.5), seg=96)
    f.lathe([(0, 23), (2.9, 23), (2.9, 24.4), (2.4, 25), (0, 25)], STEEL())


def battery(f):
    """Portapilas de cuatro AA; las pilas van a lo ancho."""
    k = PLASTIC('#17181c', 0.5)
    f.box(62, 58, 1.8, k, bevel=0.4, r=1.4)
    for s in (-1, 1):
        f.box(62, 2.2, 13, k, 0, s * 27.9, 0, bevel=0.4)
        f.box(2, 58, 9, k, s * 30, 0, 0, bevel=0.4)
    for i in range(4):
        x = (i - 1.5) * 14.8
        g = f.at(x, 0, 9, 0, (90 if i % 2 else -90, 0))
        up = 1 if i % 2 else -1
        with piece('pilas'):
            aa(g, '#23262d', '#c98f36')
            f.at(x, -up * 5, 16.06, 90 if i % 2 else -90).text('AA  1,5 V', 3.6, mat('#e9e7e0', 0, 0.5, wear=0), 0, 0, 0.04)
        for s in (-1, 1):
            for n in range(3):
                f.at(x, s * 26.2, 9, 0, (90, 0)).lathe([(2 + n, -0.4), (2.4 + n, 0), (2 + n, 0.4)], STEEL())


def board(w, a):
    """Placa de control: chip, regulador, puente, freno y filtro de los sensores."""
    b = Pcb(w, 27, 78, 'azul', x=20.5, z=24, r=2.4, seed=14, reach=22, grid=0.3, px=34, holes=[(-10.4, 36, 1.5), (10.4, 36, 1.5), (-10.4, -36, 1.5), (10.4, -36, 1.5)])
    for hx, hy, _ in b.holes:
        standoff(b.at(hx, hy, -14.6), 13, r=2.5)
        screw(b.at(hx, hy), 2.4, 1.6)
    with piece('chip'):
        qfp(b.at(1, 1, 0, 45), 7, 7, 8, 8, 0.8, ['ATMEGA', '328P'], h=1.1, size=0.95)
    a['curvas'] = b.world(1, 1, 1)
    # Puente en H en su propia plaquita
    with piece('puente'):
        d = Pcb(b.at(1, 21, 5.4), 17, 15, 'morado', r=0.8, seed=5, grid=0.25, px=44)
        qfn(d.at(0, 0.4), 4, ['DRV', '8833'], 4, 0.65, size=0.78)
        for s in (-1, 1):
            solder_row(d.at(s * 7, 0, 0, 90), 5)
            b.at(1 + s * 7, 21, 2.6, 90).box(12.7, 2.4, 2.6, PLASTIC('#17181c'), z=-1.4, bevel=0.15)
        cap(d.at(0, 5, 0), '0805')
        res(d.at(-3, -4.8), 'R20', '0603')
        res(d.at(1.4, -4.8), 'R20', '0603')
        d.finish()
    a['cuesta'] = b.world(1, 21, 6)
    # Regulador y sus condensadores
    with piece('regulador'):
        sot223(b.at(1.4, -21, 0, 90), ['AMS1117', '3.3'])
    with piece('condensadores'):
        cap(b.at(8.6, -21, 0, 90), '1206', '#b98c4a')
        cap(b.at(-6.6, -21, 0, 90), '1206', '#b98c4a')
    a['reinicio'] = b.world(1.4, -21, 1.6)
    # Transistores del freno
    with piece('freno'):
        for k in (-1, 1):
            sot23(b.at(-8.4, 7.2 + k * 2.4, 0, 90), 'A19T' if k > 0 else 'A09T')
    a['freno'] = b.world(-8.4, 7.2, 1)
    # Filtro RC de la señal de los sensores
    with piece('filtro'):
        res(b.at(9.6, -6.4, 0, 90), '103', '0805')
        cap(b.at(9.6, -10, 0, 90), '0805')
    b.ref('A0', 11.8, -8, 1.2, 90)
    a['zigzag'] = b.world(9.6, -8.2, 1)
    with piece('led'):
        led_smd(b.at(8.6, 9, 0, 90), '#36d06a', 1)
    # Conectores de los motores
    for s in (-1, 1):
        with piece('conector-' + SIDES[s]):
            jst(b.at(-8.6, s * 29, 0, 90), 2, plug=True, wires=())
    b.ref('IZQ', -3.6, 30.6, 1.3)
    b.ref('DER', -3.6, -30.6, 1.3)
    a['torcido'] = b.world(-8.6, 29, 5)
    scatter(b, (-11, -34, 11, 33), 26, 9, ('0402', '0603', '0603'), avoid=[(-6, -6, 8, 8), (-9, 11, 11, 31), (-9, -27, 11, -14), (-12, 3, -5, 11), (6.6, -13, 13, -3), (6, 6, 11, 12), (-13, 23, -3, 35), (-13, -35, -3, -23), (-14, 32, 14, 40), (-14, -40, 14, -32)])
    b.finish()
    return b


def sensors(w, a):
    """Barra de sensores: mira al suelo 40 mm por delante del eje."""
    s = Pcb(w, 13, 74, 'azul', x=41, z=11.2, r=1.4, seed=31, grid=0.3, px=40)
    for i in range(8):
        y = (i - 3.5) * 8.6
        g = s.at(1.6, y)
        eye = g.at(0, 0, -1.6, 0, (180, 0))
        eye.box(5.8, 6.6, 5.4, mat('#1b2f6e', 0, 0.4, coat=0.2), bevel=0.4)
        eye.lathe([(0, 6.6), (0.9, 6.3), (1.4, 5.4), (0, 5.4)], mat('#8fc4ff', 0, 0.05, glass=0.6, coat=1), 0, 1.7, smooth=80)
        eye.lathe([(0, 6.6), (0.9, 6.3), (1.4, 5.4), (0, 5.4)], mat('#16141c', 0, 0.08, coat=1), 0, -1.7, smooth=80)
        res(g.at(-0.2, -1.6), '473', '0603')
        res(g.at(-0.2, 1.8), '221', '0603')
        for k in (-1, 1):
            g.at(3, k * 1.6).pad(0, 0, 1.1, 1.1)
        s.ref(str(i + 1), -3.4, y, 1.2, 90)
    s.finish()
    a['ventana'] = s.world(2, -21.5, -1)


def build():
    w = Frame()
    a = {}
    # Chasis de aluminio con hueco para las ruedas
    tail, nose, wide, slim = -77, 35, 41, 38
    plate = [(tail + 5, -wide), (nose - 9, -slim), (nose, -slim + 9), (nose, slim - 9), (nose - 9, slim), (tail + 5, wide), (tail, wide - 6), (tail, -wide + 6)]
    with piece('chasis'):
        w.prism(plate, 2, mat('#d3422a', 0.75, 0.34, aniso=0.3), z=7.6, bevel=0.35, holes=[(-6 + 12 * i, 0, 1.6) for i in range(3)])
    for s in (-1, 1):
        # El motor, tumbado, con el eje hacia fuera
        m = w.at(0, s * 34, R, 0, (-90 * s, 0))
        with piece('motor-' + SIDES[s]):
            gearmotor(m)
            bracket(w.at(0, s * 26 - 4, 9.6))
            for k in (-1, 1):
                screw(w.at(k * 8.7, s * 26, 11.6), 1.5, 1.1)
        with piece('encoder-' + SIDES[s]):
            encoder(m)
        with piece('rueda-' + SIDES[s]):
            wheel(w.at(0, s * SIDE, R, 0, (-90 * s, 0)))
        # Cables del motor a la placa
        for k, c in enumerate(('#d3221c', '#17181c')):
            with piece('cable-' + SIDES[s]):
                w.tube([(-3 + k * 6, s * 7.6, 18), (-8, s * (9 + k * 2), 27), (0, s * (22 + k * 2), 33), (8, s * (27.8 + k * 2), 30.6), (13, s * (28 + k * 2), 28.4)], 0.62, RUBBER_WIRE(c))
    a['encoder'] = w.world(0, 4, R + 5)
    with piece('portapilas'):
        battery(w.at(-44, 0, 9.6))
    for k, (c, y) in enumerate((('#d3221c', -20), ('#17181c', -24))):
        with piece('cable-pilas'):
            w.tube([(-14, y, 15), (-9, y - 2, 25), (4, y - 4 + k, 32), (13, -30 + k * 2, 30), (20, -29 + k * 2.2, 25)], 0.85, RUBBER_WIRE(c))
    with piece('placa'):
        board(w, a)
    with piece('sensores'):
        sensors(w, a)
    for i in range(6):  # cinta de la barra a la placa
        y = -9 + i * 1.5
        c = ('#d3221c', '#17181c', '#e8b423', '#e9e7e0', '#2f7d3b', '#2a5bc0')[i]
        with piece('cinta'):
            w.tube([(32, y, 24.6), (36, y, 26), (39, y, 20), (37, y, 12.2)], 0.5, RUBBER_WIRE(c))
    with piece('bola'):
        ball = w.at(27, 0, 0)
        ball.blob(9, 9, 4.5, STEEL(), z=4.5)
        ball.cyl(6.4, 4, PLASTIC('#17181c'), z=3.9, bevel=0.4)
    return a


def scenery():
    """Solo para la foto: el trozo de cinta que está siguiendo."""
    Frame().box(186, 19, 0.16, mat('#141318', 0, 0.42, grain=0.01, scale=3), x=-24, bevel=0)


CAMERA = dict(target=(-13, 0, 11), dist=560, elev=44, azim=33, lens=100)
# Vistas para la pista: punto de mira, ancho y alto en milímetros, y desde dónde se mira.
SPRITES = {'arriba': ((-12, 0, 0), 160, 120, 'z'), 'lado': ((-12, 0, 20), 160, 64, 'y')}
ZOOM = {
    'encoder': {'dist': 74, 'elev': 52, 'azim': -60}, 'ventana': {'dist': 84, 'elev': 16, 'azim': 62, 'fstop': 16},
    'torcido': {'dist': 78, 'elev': 42, 'azim': 150}, 'cuesta': {'dist': 76, 'elev': 50, 'azim': 40}, 'curvas': {'dist': 70, 'elev': 56, 'azim': 24},
}

"""Piezas de electrónica con medidas reales. Cada una se apoya en z = 0 de su sistema de coordenadas."""
import math
import random

from kit import (ALU, BRUSHED, COPPER, EPOXY, GOLD, LASER, PLASTIC, RUBBER, STEEL, TIN, WHITE_INK, mat, round_rect)


def lead(f, x, y, rot, w=0.4, reach=1.0, h=0.7, foot=0.6, t=0.15):
    """Pata en ala de gaviota: sale del cuerpo hacia +x y apoya en la placa."""
    pts = ((0, h), (reach - foot, h), (reach - foot + h * 0.12, h - 0.05), (reach - foot + h * 0.25, t), (reach, t), (reach, 0),
           (reach - foot + h * 0.12, 0), (reach - foot, 0.08), (reach - foot - h * 0.12, h - t - 0.06), (reach - foot - h * 0.2, h - t), (0, h - t))
    # El perfil está en el plano XZ: se extruye a lo ancho y se levanta.
    g = f.at(x, y, 0, rot)
    k = g.at(0, w / 2, 0, 0, (90, 0))
    k.prism(pts, w, TIN(), bevel=0.02, seg=2)


def _marks(f, lines, size, z, rot=0, ink=None):
    n = len(lines)
    for i, s in enumerate(lines):
        a = math.radians(rot)
        dy = (n - 1) / 2 * size * 1.35 - i * size * 1.35
        f.text(s, size, ink or LASER(), -dy * math.sin(a), dy * math.cos(a), z, rot)


def qfp(f, w, d, nx, ny, pitch, lines, h=1.4, size=None, foot=0.6, body=None):
    reach = 1.0
    for n, half, depth, rots in ((ny, w / 2, d, (0, 180)), (nx, d / 2, w, (90, 270))):
        for rot in rots:
            g = f.at(0, 0, 0, rot)
            for i in range(n):
                y = (i - (n - 1) / 2) * pitch
                lead(g, half - 0.05, y, 0, pitch * 0.45, reach, h * 0.5, foot)
                p = f.at(0, 0, 0, rot)
                p.group = f.group
                p.pad(half + reach - foot / 2, y, foot + 0.5, pitch * 0.55, solder=pitch > 0.6)
    f.box(w, d, h, body or EPOXY(), z=0.1, bevel=0.12, taper=0.08)
    f.cyl(min(w, d) * 0.035 + 0.15, 0.01, mat('#0c0d0f', 0, 0.35), -w / 2 + min(w, d) * 0.12, -d / 2 + min(w, d) * 0.12, h + 0.1)
    _marks(f, lines, size or w * 0.12, h + 0.106)
    f.silk_box(w + 2.8, d + 2.8)


def soic(f, n, lines, pitch=1.27, bw=3.9, h=1.5, size=0.8, reach=1.05):
    L = n / 2 * pitch + 0.1
    for side in (0, 180):
        g = f.at(0, 0, 0, side)
        g.group = f.group
        for i in range(n // 2):
            x = (i - (n / 2 - 1) / 2) * pitch
            lead(g, x, bw / 2 - 0.05, 90, pitch * 0.33, reach, h * 0.55)
            g.pad(x, bw / 2 + reach - 0.35, pitch * 0.5, 1.3)
    f.box(L, bw, h, EPOXY(), z=0.12, bevel=0.1, taper=0.1)
    f.cyl(0.3, 0.01, mat('#0c0d0f', 0, 0.35), -L / 2 + 0.7, -bw / 2 + 0.7, h + 0.12)
    _marks(f, lines, size, h + 0.126)
    f.silk([(-L / 2 - 0.3, -bw / 2), (-L / 2 - 0.3, bw / 2)], closed=False)


def qfn(f, w, lines, n=6, pitch=0.5, h=0.85, size=0.7):
    for rot in range(0, 360, 90):
        g = f.at(0, 0, 0, rot)
        g.group = f.group
        for i in range(n):
            y = (i - (n - 1) / 2) * pitch
            g.box(0.35, pitch * 0.5, 0.2, TIN(), w / 2 - 0.12, y, 0, bevel=0.03)
            g.pad(w / 2 + 0.15, y, 0.7, pitch * 0.55, solder=False)
    f.box(w, w, h, EPOXY(), z=0.03, bevel=0.03)
    f.cyl(0.22, 0.01, mat('#0c0d0f', 0, 0.35), -w / 2 + 0.55, w / 2 - 0.55, h + 0.03)
    _marks(f, lines, size, h + 0.036)
    f.silk_box(w + 1.6, w + 1.6)


def dip(f, n, lines, wide=7.62, socket=False, ink=None):
    L = n / 2 * 2.54
    bw = wide - 1.2
    z = 0
    if socket:
        f.box(L + 0.4, wide + 2.4, 4.0, PLASTIC('#1b1c20'), bevel=0.2)
        z = 3.6
    for i in range(n // 2):
        x = (i - (n / 2 - 1) / 2) * 2.54
        for s in (-1, 1):
            f.box(1.45, 0.28, 3.2, TIN(), x, s * wide / 2, z + 0.2, bevel=0.05)
            f.box(1.45, 0.9, 0.28, TIN(), x, s * (wide / 2 - 0.4), z + 3.15, bevel=0.06)
            f.pad(x, s * wide / 2, 1.7, 1.7, hole=0.9, shape='round', solder=not socket)
    h = 3.4
    f.box(L - 0.3, bw, h, EPOXY(), z=z + 1.1, bevel=0.2, taper=0.25)
    f.cyl(0.9, 0.02, mat('#0a0b0d', 0, 0.5), -L / 2 + 0.9, 0, z + 1.1 + h)
    _marks(f, lines, 1.35, z + 1.106 + h, ink=ink)
    f.silk_box(L + 0.6, wide - 2.6)


def sot23(f, code='A1', big=False):
    k = 1.5 if big else 1.0
    for x, y, r in ((-0.95, -1, 270), (0.95, -1, 270), (0, 1, 90)):
        lead(f, x * k, y * 0.6 * k, r, 0.42 * k, 0.65 * k, 0.55 * k, 0.4 * k, 0.12)
        f.pad(x * k, y * 1.15 * k, 0.75 * k, 0.85 * k)
    f.box(2.9 * k, 1.35 * k, 1.0 * k, EPOXY(), z=0.08, bevel=0.07, taper=0.06)
    _marks(f, [code], 0.72 * k, 1.0 * k + 0.086)


def sot223(f, lines):
    for i in (-1, 0, 1):
        lead(f, i * 2.3, -1.7, 270, 0.72, 1.75, 0.9, 0.9, 0.25)
        f.pad(i * 2.3, -3.1, 1.2, 1.8)
    lead(f, 0, 1.7, 90, 3.0, 1.75, 0.9, 0.9, 0.25)
    f.pad(0, 3.1, 3.6, 1.8)
    f.box(6.5, 3.5, 1.6, EPOXY(), z=0.1, bevel=0.1, taper=0.12)
    _marks(f, lines, 0.95, 1.706)


def dpak(f, lines):
    f.box(5.4, 1.6, 0.5, TIN(), 0, 3.5, 0, bevel=0.1)
    f.pad(0, 2.4, 6.4, 5.6)
    for i in (-1, 1):
        lead(f, i * 2.28, -2.8, 270, 0.8, 2.6, 1.1, 1.2, 0.5)
        f.pad(i * 2.28, -4.8, 1.4, 2.0)
    f.box(6.5, 6.0, 2.2, EPOXY(), z=0.08, bevel=0.15, taper=0.12)
    _marks(f, lines, 0.95, 2.286)


def so8fet(f, lines, w=5.2, d=6):
    for i in range(4):
        x = (i - 1.5) * 1.27
        for s in (-1, 1):
            f.box(0.5, 0.6, 0.25, TIN(), x, s * d / 2, 0, bevel=0.05)
            f.pad(x, s * (d / 2 + 0.2), 0.75, 1.1)
    f.box(w, d - 0.3, 1.0, EPOXY(), z=0.05, bevel=0.06)
    f.cyl(0.35, 0.01, mat('#0c0d0f', 0, 0.35), -w / 2 + 0.8, -d / 2 + 0.9, 1.05)
    _marks(f, lines, 0.85, 1.056)


SIZES = {'0402': (1.0, 0.5, 0.35), '0603': (1.6, 0.8, 0.45), '0805': (2.0, 1.25, 0.55), '1206': (3.2, 1.6, 0.6), '2512': (6.4, 3.2, 0.65)}


def _ends(f, L, W, H):
    e = L * 0.2
    for s in (-1, 1):
        f.box(e, W * 1.0, H, TIN(), s * (L - e) / 2, 0, 0.03, bevel=min(0.08, H * 0.2))
        f.pad(s * (L / 2 + L * 0.02), 0, L * 0.42, W * 1.12, solder=False)
        f.blob(L * 0.4, W * 1.05, H * 0.62, TIN(), s * (L / 2 + L * 0.02), 0, 0.01)


def res(f, code='', size='0805'):
    L, W, H = SIZES[size]
    _ends(f, L, W, H)
    f.box(L * 0.68, W * 0.99, H * 0.93, mat('#e8e6df', 0, 0.6), z=0.03, bevel=0.02)
    f.box(L * 0.62, W * 0.9, 0.05, mat('#101114', 0, 0.35, coat=0.3), z=0.03 + H * 0.9, bevel=0.02)
    if code:
        f.text(code, W * (0.62 if len(code) < 4 else 0.42), WHITE_INK(), z=0.03 + H * 0.9 + 0.052)


def cap(f, size='0805', tone='#a88760'):
    L, W, H = SIZES[size]
    H *= 1.5
    _ends(f, L, W, H)
    f.box(L * 0.66, W * 0.96, H * 0.96, mat(tone, 0, 0.42, grain=0.01, scale=8), z=0.03, bevel=0.05)


def diode(f, code='SS34', w=4.4, d=2.7, h=2.1):
    for s in (0, 180):
        lead(f.at(0, 0, 0, s), w / 2 - 0.05, 0, 0, d * 0.5, 0.75, h * 0.5, 0.6, 0.2)
        f.pad((1 if s == 0 else -1) * (w / 2 + 0.3), 0, 1.5, d * 0.65)
    f.box(w, d, h, EPOXY(), z=0.08, bevel=0.12, taper=0.15)
    f.box(w * 0.13, d - 0.36, 0.01, LASER(), -w / 2 + w * 0.17, 0, h + 0.08, bevel=0)
    f.text(code, d * 0.33, LASER(), w * 0.07, 0, h + 0.086)


def elco_smd(f, r=3.15, h=5.4, lines=('100', '16V', 'VT'), ink='#1c1d22'):
    b = r * 2.1
    c = r * 0.55
    f.prism([(-b / 2, -b / 2 + 0), (b / 2, -b / 2), (b / 2, b / 2 - c), (b / 2 - c, b / 2), (-b / 2 + c, b / 2), (-b / 2, b / 2 - c)], 0.9 + r * 0.1, PLASTIC('#121317'), bevel=0.15)
    for s in (-1, 1):
        f.box(0.8, r * 0.7, 0.3, TIN(), 0, s * (b / 2 + 0.1), 0, rot=90, bevel=0.05)
        f.pad(0, s * (b / 2 + 0.1), 1.2, r * 0.75)
    z = 0.6
    f.lathe([(0, z), (r - 0.1, z), (r, z + 0.3), (r, z + 0.7), (r - 0.18, z + 0.95), (r - 0.18, z + 1.15), (r, z + 1.4), (r, h - 0.45), (r - 0.13, h - 0.13), (r - 0.45, h), (0, h)], ALU(), seg=96)
    k = r - 0.5
    a0 = math.radians(52)
    pts = [(k * math.cos(a), k * math.sin(a)) for a in [math.pi / 2 - a0 + 2 * a0 * i / 24 for i in range(25)]]
    f.prism(pts, 0.012, mat(ink, 0, 0.55), z=h, bevel=0)
    _marks(f.at(0, -r * 0.18), lines, r * 0.36, h + 0.012, ink=mat('#22232a', 0, 0.6, wear=0))


def elco(f, r=4, h=11.5, sleeve='#1a2340', stripe='#c9ccd2', label='470µF 25V', polymer=False, tone=None):
    """Condensador de patas. `polymer`: bote de aluminio desnudo, como los de las placas base."""
    f.cyl(r + 0.12, 0.5, RUBBER('#141416'))
    f.pad(-r * 0.4, 0, 1.6, 1.6, hole=0.8, shape='round', solder=False)
    f.pad(r * 0.4, 0, 1.6, 1.6, hole=0.8, shape='round', solder=False)
    f.silk([(r * 1.12 * math.cos(a * math.pi / 18), r * 1.12 * math.sin(a * math.pi / 18)) for a in range(36)])
    if polymer:
        f.lathe([(0, 0.3), (r, 0.3), (r, 1.2), (r - 0.25, 1.6), (r - 0.25, 1.9), (r, 2.3), (r, h - 0.5), (r - 0.15, h - 0.15), (r - 0.5, h), (0, h)], ALU(), seg=96)
        k = r - 0.45
        pts = [(k * math.cos(a), k * math.sin(a)) for a in [math.pi * 0.62 + math.pi * 0.76 * i / 24 for i in range(25)]]
        f.prism(pts, 0.012, mat(tone or '#6b2fa0', 0, 0.5), z=h, bevel=0)
        _marks(f.at(r * 0.22, 0), label.split(' '), r * 0.33, h + 0.006, rot=90, ink=mat('#26272e', 0, 0.6, wear=0))
        return
    body = mat(sleeve, 0, 0.26, coat=0.4)
    f.lathe([(0, 0.4), (r, 0.4), (r, 1.1), (r - 0.28, 1.5), (r - 0.28, 1.8), (r, 2.3), (r, h - 0.5), (r - 0.12, h - 0.14), (r - 0.45, h), (r - 0.75, h), (r - 0.8, h - 0.08)], body, seg=96)
    f.cyl(r - 0.78, 0.2, ALU(), z=h - 0.28, bevel=0.02)
    for a in (45, 135):
        f.box(r * 1.35, 0.14, 0.02, mat('#5b5d62', 1, 0.5), z=h - 0.09, rot=a, bevel=0)
    # Franja del negativo pegada al costado
    arc = [i / 10 * 0.34 - 0.17 for i in range(11)]
    a0 = -math.pi / 2 - 0.35
    outer = [((r + 0.02) * math.cos(a0 + a), (r + 0.02) * math.sin(a0 + a)) for a in arc]
    inner = [((r - 0.05) * math.cos(a0 + a), (r - 0.05) * math.sin(a0 + a)) for a in reversed(arc)]
    f.prism(outer + inner, h - 3.4, mat(stripe, 0, 0.35), z=2.5, bevel=0)


def choke(f, s=6, h=3.2, code='4R7', tone='#3d3f44', d=None):
    """Bobina moldeada: bloque de polvo de hierro prensado."""
    d = d or s
    for k in (-1, 1):
        f.box(0.35, s * 0.45, h * 0.45, TIN(), k * (d / 2 + 0.05), 0, 0, bevel=0.08)
        f.pad(k * (d / 2 + 0.1), 0, 1.6, s * 0.55)
    f.box(d, s, h, mat(tone, 0.15, 0.6, grain=0.05, scale=6), z=0.05, bevel=0.35, r=0.6)
    f.text(code, s * 0.28, mat('#d9d9d4', 0, 0.7, wear=0), z=h + 0.052)


def drum(f, r=6, h=6, code='330'):
    """Bobina de carrete con el hilo a la vista."""
    fer = mat('#2c2d31', 0.1, 0.55, grain=0.02, scale=6)
    f.cyl(r, h * 0.2, fer, bevel=0.3)
    f.cyl(r, h * 0.2, fer, z=h * 0.8, bevel=0.3)
    f.cyl(r * 0.55, h * 0.7, fer, z=h * 0.15)
    n = 6
    p = h * 0.6 / n
    for lay_r in (r * 0.86, r * 0.78):
        for i in range(n):
            f.lathe([(lay_r + p / 2 * math.cos(a), p / 2 * math.sin(a)) for a in [2 * math.pi * k / 12 for k in range(13)]], COPPER(), z=h * 0.2 + p * (i + 0.5))
    f.text(code, r * 0.55, WHITE_INK(), z=h + 0.002)
    for s in (-1, 1):
        f.pad(s * r * 0.8, 0, 2.6, r * 0.8)


def led_smd(f, color='#ff3b22', lit=1.0):
    f.box(2.0, 1.25, 0.35, mat('#efece2', 0, 0.5), z=0.03, bevel=0.03)
    for s in (-1, 1):
        f.box(0.4, 1.25, 0.4, GOLD(), s * 0.85, 0, 0.02, bevel=0.04)
        f.pad(s * 1.05, 0, 0.9, 1.3)
    f.box(1.3, 1.2, 0.5, mat(color, 0, 0.25, emit=0.7 * lit, coat=0.5) if lit else mat('#f5e9b8', 0, 0.25, sss=0.4), z=0.35, bevel=0.12)


def led5(f, color='#e01b12', lit=0.0, legs=20):
    """LED de 5 mm de pie, con su copa y sus patas."""
    g = mat(color, 0, 0.12, glass=0.72, ior=1.5, emit=lit, wear=0.03)
    prof = [(0, 0), (2.9, 0), (2.9, 1.0), (2.5, 1.05), (2.5, 5.6)] + [(2.5 * math.cos(a), 5.6 + 2.5 * math.sin(a)) for a in [math.pi / 2 * i / 12 for i in range(1, 13)]]
    prof[-1] = (0, 8.1)
    f.lathe(prof, g, smooth=50)
    f.box(1.6, 0.5, 2.6, TIN(), -0.9, 0, 0.7, bevel=0.05)
    f.lathe([(0, 3.1), (0.5, 3.1), (1.2, 4.1), (1.0, 4.1), (0.4, 3.4), (0, 3.4)], STEEL(), -0.6, 0)
    f.box(0.7, 0.5, 3.2, TIN(), 1.1, 0, 0.7, bevel=0.05)
    f.tube([(1.1, 0, 3.9), (0.4, 0, 4.4), (-0.6, 0, 3.5)], 0.03, GOLD())
    for x, k in ((-1.27, 0.9), (1.27, 1)):
        f.box(0.5, 0.5, legs * k + 1, TIN(), x, 0, -legs * k, bevel=0.05)


def button(f, cap_color='#17181c', s=6):
    f.box(s, s, 3.3, PLASTIC('#1a1b1f'), z=0.1, bevel=0.15)
    f.box(s, s, 0.3, STEEL(), z=3.4, bevel=0.12, r=0.5)
    for x in (-1, 1):
        for y in (-1, 1):
            f.cyl(0.45, 0.15, STEEL(), x * s * 0.37, y * s * 0.37, 3.68)
            lead(f, x * (s / 2 - 0.05), y * 2.25, 0 if x > 0 else 180, 0.7, 1.5, 1.2, 0.9, 0.2)
            f.pad(x * (s / 2 + 1), y * 2.25, 1.5, 1.3)
    f.cyl(1.75, 1.5, PLASTIC(cap_color, 0.5), z=3.6, bevel=0.2)


def crystal(f, code='16.000', legs=False):
    f.prism(round_rect(11, 4.5, 2.2), 0.45, STEEL(), bevel=0.1)
    f.prism(round_rect(10.2, 3.7, 1.8), 3.4, STEEL(), z=0.3, bevel=0.5)
    f.text(code, 1.3, mat('#5e6066', 0.3, 0.7), z=3.704)
    for s in (-1, 1):
        f.pad(s * 2.44, 0, 1.5, 1.5, hole=0.7, shape='round', solder=False)
    f.silk_box(12, 5.5)


def oscillator(f, code='25.175 MHz'):
    f.box(20.5, 12.8, 0.8, STEEL(), bevel=0.15, r=1.2, z=0.6)
    f.box(19, 11.4, 5, BRUSHED(), z=1.2, bevel=0.7, r=1.5)
    f.text(code, 2.3, mat('#2c2d33', 0, 0.7), y=1.6, z=6.202)
    f.text('OSC  9234', 1.6, mat('#2c2d33', 0, 0.7), y=-2, z=6.202)
    f.silk_box(21.5, 13.8)


def header(f, n, rows=1, h=8.5, female=False, color='#17181c', pitch=2.54, solder=False):
    L = n * pitch
    D = rows * pitch
    f.box(L, D, h if female else 2.5, PLASTIC(color, 0.5), bevel=0.15)
    for i in range(n):
        for j in range(rows):
            x, y = (i - (n - 1) / 2) * pitch, (j - (rows - 1) / 2) * pitch
            f.pad(x, y, 1.7, 1.7, hole=1, shape='round', solder=False)
            if female:
                f.box(0.95, 0.95, 0.02, mat('#050506', 0, 0.9), x, y, h, bevel=0)
                f.box(0.5, 0.18, 0.1, GOLD(), x, y + 0.3, h - 0.02, bevel=0)
            else:
                f.box(0.64, 0.64, h, GOLD(), x, y, 0, bevel=0.14)
    f.silk_box(L + 0.4, D + 0.4)


def solder_row(f, n, pitch=2.54, axis=0):
    """Hilera de agujeros con el pin soldado asomando."""
    for i in range(n):
        x = (i - (n - 1) / 2) * pitch
        f.pad(x, 0, 1.75, 1.75, hole=1, shape='round', solder=False)
        f.lathe([(0.82, 0), (0.62, 0.18), (0.42, 0.55), (0.34, 0.95), (0, 1.0)], TIN(), x, 0)
        f.box(0.55, 0.55, 1.5, GOLD(), x, 0, 0, bevel=0.12)


def jst(f, n=2, color='#ece8dc', plug=False, wires=()):
    L = n * 2 + 2.4
    b = mat(color, 0, 0.45, sss=0.15)
    f.box(L, 6, 1.2, b, bevel=0.15)
    f.box(L, 1, 6, b, 0, 2.5, bevel=0.15)
    for s in (-1, 1):
        f.box(0.9, 6, 6, b, s * (L / 2 - 0.45), 0, 0, bevel=0.15)
    f.box(L, 6, 0.8, b, 0, 0, 5.2, bevel=0.15)
    for i in range(n):
        x = (i - (n - 1) / 2) * 2
        f.box(0.5, 5, 0.5, TIN(), x, 0, 2.6, bevel=0.1)
        f.pad(x, 4, 1, 2.6)
    if plug:
        f.box(L - 2, 6, 3.4, b, 0, -2.6, 1.5, bevel=0.2)
        for i, c in enumerate(wires):
            x = (i - (n - 1) / 2) * 2
            yield_points = c[1]
            f.tube([(x, -5, 3.2), (x, -8, 3.2), *yield_points], 0.75, RUBBER_WIRE(c[0]))


RUBBER_WIRE = lambda c: mat(c, 0, 0.38, coat=0.15, grain=0.004, scale=3)


def usb_c(f):
    outer = round_rect(9, 3.3, 1.6)
    k = f.at(0, 0, 1.65, 0, (90, 0))
    k.prism(outer, 7.4, STEEL(), z=-3.7, bevel=0.12)
    k.prism(round_rect(8.3, 2.6, 1.28), 0.02, mat('#08080a', 0, 0.9), z=3.71, bevel=0)
    k.box(6.7, 0.75, 0.6, PLASTIC('#101114'), z=3.6, bevel=0.1)
    for i in range(12):
        f.pad((i - 5.5) * 0.5, 4.6, 0.3, 1.4, solder=False)
    for s in (-1, 1):
        f.pad(s * 4.6, 1, 1.4, 2.2)
        f.pad(s * 4.6, -2.5, 1.4, 2.2)


def heatsink(f, w, d, h, fins, tone='#23252b', along='x', base=1.6, logo=None):
    m = mat(tone, 0.85, 0.42, grain=0.01, scale=5)
    f.box(w, d, base, m, bevel=0.2)
    span, L = (d, w) if along == 'x' else (w, d)
    for i in range(fins):
        p = (i + 0.5) / fins * span - span / 2
        t = span / fins * 0.42
        if along == 'x':
            f.box(L, t, h - base, m, 0, p, base - 0.05, bevel=0.15)
        else:
            f.box(t, L, h - base, m, p, 0, base - 0.05, bevel=0.15)


def screw(f, r=2.8, h=1.8, tone='#c3c5c9'):
    m = mat(tone, 1, 0.3)
    f.lathe([(0, 0), (r, 0), (r, h * 0.35), (r * 0.86, h * 0.75), (r * 0.5, h), (r * 0.42, h), (r * 0.36, h * 0.45), (0, h * 0.4)], m)
    dark = mat('#26272b', 1, 0.5)
    f.box(r * 0.95, r * 0.2, 0.02, dark, z=h * 0.46, bevel=0)
    f.box(r * 0.95, r * 0.2, 0.02, dark, z=h * 0.46, rot=90, bevel=0)


def standoff(f, h, r=2.6, tone='#c9a14a'):
    f.prism([(r * math.cos(math.radians(60 * i)), r * math.sin(math.radians(60 * i))) for i in range(6)], h, mat(tone, 1, 0.3), bevel=0.15)


def scatter(f, area, n, seed=0, sizes=('0402', '0603', '0603'), avoid=()):
    """Reparte resistencias y condensadores en filas, como los coloca un diseñador."""
    rnd = random.Random(seed)
    x0, y0, x1, y1 = area
    placed = []
    tries = 0
    while len(placed) < n and tries < n * 60:
        tries += 1
        step = 1.6
        x = x0 + round(rnd.uniform(0, x1 - x0) / step) * step
        y = y0 + round(rnd.uniform(0, y1 - y0) / step) * step
        run = rnd.choice([1, 1, 2, 3, 4])
        rot = rnd.choice([0, 90])
        spots = [(x + (i * step if rot else 0), y + (0 if rot else i * step)) for i in range(run)]
        size = rnd.choice(sizes)
        L, W, _ = SIZES[size]
        gap = L / 2 + 0.7
        if any(not (x0 <= a <= x1 and y0 <= b <= y1) for a, b in spots):
            continue
        if any(ax0 - gap < a < ax1 + gap and ay0 - gap < b < ay1 + gap for a, b in spots for ax0, ay0, ax1, ay1 in avoid):
            continue
        if any((abs(a - c) < (L + q) / 2 + 0.6 and abs(b - d) < (L + q) / 2 + 0.6) for a, b in spots for c, d, q in placed):
            continue
        kind = rnd.choice('rcc')
        for a, b in spots:
            g = f.at(a, b, 0, rot)
            if kind == 'r':
                res(g, rnd.choice(['103', '472', '220', '102', '000']) if size != '0402' else '', size)
            else:
                cap(g, size, rnd.choice(['#a88760', '#9a7b57', '#b59a74']))
            placed.append((a, b, L))


COLORS = ['#17151a', '#6d3a1c', '#cf2a22', '#ef7d1c', '#f2cb2c', '#2e8a49', '#2c5cb8', '#7a48a8', '#85878c', '#f2f1ec']


def axial(f, bands=(4, 7, 2, -1), length=10.16, body='#dcc397', z=1.25, pads=True):
    """Resistencia de patas con su código de colores."""
    s = 1.0
    prof = [(0, -3.2), (0.75, -3.15), (1.15, -2.8), (1.22, -2.2), (1.15, -1.75), (0.95, -1.45), (0.92, 0), (0.95, 1.45), (1.15, 1.75), (1.22, 2.2), (1.15, 2.8), (0.75, 3.15), (0, 3.2)]
    f.lathe(prof, mat(body, 0, 0.3, coat=0.35), z=z, axis='x', smooth=80)
    for k, (x, c, r) in enumerate(zip((-2.2, -1.1, -0.2, 2.2), bands, (1.225, 0.945, 0.93, 1.225))):
        w = 0.5
        f.lathe([(r - 0.05, -w / 2), (r + 0.012, -w / 2), (r + 0.012, w / 2), (r - 0.05, w / 2)], mat('#c79a3a', 0.8, 0.35) if c < 0 else mat(COLORS[c], 0, 0.35, wear=0.05), x=x, z=z, axis='x')
    for k in (-1, 1):
        e = k * length / 2
        f.tube([(k * 3, 0, z), (e - k * 0.9, 0, z), (e - k * 0.2, 0, z - 0.3), (e, 0, z - 1), (e, 0, -0.5)], 0.3, TIN())
        if pads:
            f.pad(e, 0, 1.8, 1.8, hole=0.9, shape='round', solder=False)
    if pads:
        f.silk_box(6.6, 2.6)


def to92(f, lines=('2N', '7000'), z=2.5):
    pts = [(2.3 * math.cos(a), 2.3 * math.sin(a)) for a in [math.radians(-32 + 244 * i / 28) for i in range(29)]]
    f.prism(pts, 4.6, EPOXY(), z=z, bevel=0.15)
    y = 2.3 * math.sin(math.radians(-32)) - 0.01
    for i, s in enumerate(lines):
        f.text(s, 1.15, LASER(), 0, y, z + 3 - i * 1.4, axis='y')
    for x in (-1.27, 0, 1.27):
        f.box(0.45, 0.4, z + 1, TIN(), x, 0, -0.5, bevel=0.05)
        f.pad(x, 0, 1.15, 1.6, hole=0.6, shape='round', solder=False)


def plcc(f, w, lines, n=11, size=1.6):
    for rot in range(0, 360, 90):
        g = f.at(0, 0, 0, rot)
        g.group = f.group
        for i in range(n):
            y = (i - (n - 1) / 2) * 1.27
            g.box(0.3, 0.7, 2.2, TIN(), w / 2 + 0.05, y, 0.1, bevel=0.1)
            g.pad(w / 2 + 0.3, y, 1.7, 0.75)
    f.box(w, w, 3.4, EPOXY(), z=0.7, bevel=0.2, taper=0.12)
    f.cyl(0.8, 0.01, mat('#0c0d0f', 0, 0.35), 0, w / 2 - 1.6, 4.1)
    _marks(f, lines, size, 4.106)
    f.silk_box(w + 3, w + 3)


def dsub15(f, tone='#1d4fa0'):
    """Conector VGA hembra. La boca mira hacia +z."""
    def shell(w1, w2, h, r=2):
        import numpy as np
        pts = []
        for (x, y), (a0, a1) in zip(((w1 / 2 - r, h / 2 - r), (-w1 / 2 + r, h / 2 - r), (-w2 / 2 + r, -h / 2 + r), (w2 / 2 - r, -h / 2 + r)), ((-10, 90), (90, 190), (190, 270), (270, 350))):
            pts += [(x + r * math.cos(math.radians(a)), y + r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 9)]
        return [(float(a), float(b)) for a, b in pts]
    f.prism(round_rect(30.8, 12.5, 1.5), 0.8, STEEL(), bevel=0.15)
    f.box(26, 11, 9, PLASTIC('#17181c'), z=-9, bevel=0.3)
    f.prism(shell(17.5, 15.6, 9), 5.8, STEEL(), z=0.6, bevel=0.35)
    f.prism(shell(16.5, 14.6, 8), 0.1, mat(tone, 0, 0.4), z=6.36, bevel=0)
    for r, y in enumerate((2, 0, -2)):
        for i in range(5):
            x = (i - 2) * 2.29 + (0.57 if r != 1 else -0.57)
            f.cyl(0.62, 0.02, mat('#050608', 0, 0.8), x, y, 6.46, bevel=0)
            f.lathe([(0.36, 0), (0.56, 0), (0.56, 0.03), (0.36, 0.03)], GOLD(), x, y, 6.46, seg=24)
    for s in (-1, 1):
        f.prism([(s * 12.5 + 2.6 * math.cos(math.radians(60 * i)), 2.6 * math.sin(math.radians(60 * i))) for i in range(6)], 5, TIN(), z=0.6, bevel=0.2)
        f.cyl(1.3, 0.02, mat('#0a0a0c', 0, 0.8), s * 12.5, 0, 5.6, bevel=0)


def buzzer(f, r=4.5, h=5.5):
    f.cyl(r, h, PLASTIC('#121316', 0.4), bevel=0.35)
    f.cyl(r * 0.2, 0.02, mat('#020203', 0, 0.9), z=h, bevel=0)
    f.pad(-r * 0.5, 0, 1.6, 1.6, hole=0.7, shape='round', solder=False)


def xt60(f, tone='#e8b81f'):
    m = mat(tone, 0, 0.42, sss=0.1)
    f.prism([(-8, -4), (5, -4), (8, -1.6), (8, 1.6), (5, 4), (-8, 4)], 16, m, bevel=0.4)
    for x in (-3.6, 3.6):
        f.cyl(2.3, 0.02, mat('#0b0b0d', 0, 0.8), x, 0, 16, bevel=0)
        f.lathe([(1.3, 0), (1.75, 0), (1.75, 0.6), (1.3, 0.6)], GOLD(), x, 0, 15.6)


def glass_diode(f, z=0.95, length=10.16, pads=True):
    """Diodo Zener de cristal: cuerpo ámbar, dado dentro y anillo negro en el cátodo (hacia +x)."""
    f.lathe([(0, -2), (0.7, -2), (0.93, -1.75), (0.93, 1.75), (0.7, 2), (0, 2)], mat('#e0702a', 0, 0.06, glass=0.55, coat=1, ior=1.5, wear=0), z=z, axis='x', smooth=80)
    f.lathe([(0.9, 0.95), (0.945, 0.95), (0.945, 1.5), (0.9, 1.5)], mat('#141416', 0, 0.35), z=z, axis='x')
    for k in (-1, 1):
        e = k * length / 2
        f.tube([(k * 1.9, 0, z), (e - k * 0.9, 0, z), (e - k * 0.2, 0, z - 0.3), (e, 0, z - 0.95), (e, 0, -0.5)], 0.25, TIN())
        if pads:
            f.pad(e, 0, 1.7, 1.7, hole=0.8, shape='round', solder=False)
    if pads:
        f.silk_box(4.8, 2.4)


def pot(f):
    """Potenciómetro de mando de 16 mm: lata de acero, patas delante y eje estriado hacia arriba."""
    f.lathe([(0, 1.6), (8, 1.6), (8.3, 1.9), (8.3, 8), (7.9, 8.6), (0, 8.6)], STEEL(), seg=96)
    f.box(17, 5, 1.6, mat('#7a4a22', 0, 0.45, grain=0.02, scale=8), y=-9.4, z=1.6, bevel=0.1)
    f.box(16.4, 5, 7, STEEL(), y=-5.6, z=1.6, bevel=0.3)
    for x in (-5, 0, 5):
        f.box(1.5, 5, 0.6, TIN(), x, -13.4, 2.1, bevel=0.1)
        f.box(1.5, 0.6, 3.2, TIN(), x, -15.8, -0.5, bevel=0.1)
        f.pad(x, -15.8, 2.4, 2.4, hole=1.1, shape='round')
    f.box(1.6, 3, 1.6, STEEL(), 6.8, 4.6, 8.4, bevel=0.2)
    brass = mat('#c9a14a', 1, 0.28)
    f.cyl(3.5, 5.6, brass, z=8.4, bevel=0.15)
    for i in range(6):
        f.lathe([(3.4, 0), (3.62, 0.22), (3.4, 0.44)], brass, z=10 + i * 0.6, smooth=180)
    k = [((3 if i % 2 else 2.72) * math.cos(math.radians(i * 10)), (3 if i % 2 else 2.72) * math.sin(math.radians(i * 10))) for i in range(36)]
    f.prism(k, 8.5, ALU(), z=14, bevel=0.2)
    f.box(6.2, 0.6, 6, mat('#26272b', 1, 0.6), z=16.55, bevel=0)


def film_cap(f, w=12, d=5, h=10, tone='#c62f24', lines=('1µF', '63V')):
    """Condensador de película en su caja de plástico."""
    f.box(w, d, h, mat(tone, 0, 0.3, coat=0.2, grain=0.006, scale=6), z=0.3, bevel=0.35)
    for i, s in enumerate(lines):
        f.text(s, d * 0.36, WHITE_INK(), 0, d * (0.2 - 0.42 * i), h + 0.302)
    for k in (-1, 1):
        f.pad(k * w * 0.42, 0, 1.8, 1.8, hole=0.8, shape='round', solder=False)
    f.silk_box(w + 0.8, d + 0.8)

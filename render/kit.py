"""Taller 3D: primitivas, materiales, placas con pistas enrutadas y cámara. Todo se mide en milímetros."""
import math
import os
import random
from contextlib import contextmanager

import bpy  # primero: es quien da acceso a bmesh y mathutils
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont

from routing import draw_board

FONT = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
FONT_ALT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
if not os.path.exists(FONT):
    FONT = FONT_ALT
TMP = os.environ.get('RENDER_TMP', '/tmp/destripa-render')
os.makedirs(TMP, exist_ok=True)

_mats, _meshes = {}, {}
# Modelo ligero para girarlo en el teléfono: misma forma con muchos menos triángulos.
LIGHT = False
_piece = ['']
# Puntos con nombre (patillas, ejes) que la app necesita saber dónde están.
MARKS = {}


@contextmanager
def piece(name):
    """Todo lo que se construye dentro pertenece a esa pieza, que se podrá quitar en el modelo 3D."""
    _piece.append(name)
    try:
        yield
    finally:
        _piece.pop()


def link(o):
    o['pieza'] = _piece[-1]
    bpy.context.scene.collection.objects.link(o)
    return o


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _meshes.clear()
    MARKS.clear()


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


# ---------- Materiales ----------

def mat(color, metal=0.0, rough=0.5, *, coat=0.0, grain=0.0, scale=3.0, glass=0.0, emit=0.0, aniso=0.0, sss=0.0, alpha=1.0, ior=1.5, wear=0.05):
    """Material físico. `grain`: relieve fino. `wear`: variación del brillo, para que nada parezca recién salido del ordenador."""
    key = (color, metal, rough, coat, grain, scale, glass, emit, aniso, sss, alpha, ior, wear)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(f'm{len(_mats)}')
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    s = b.inputs
    s['Base Color'].default_value = srgb(color)
    s['Metallic'].default_value = metal
    s['Roughness'].default_value = rough
    s['Coat Weight'].default_value = coat
    s['Coat Roughness'].default_value = 0.08
    s['Transmission Weight'].default_value = glass
    s['IOR'].default_value = ior
    s['Alpha'].default_value = alpha
    s['Anisotropic'].default_value = aniso
    if sss:
        s['Subsurface Weight'].default_value = sss
        s['Subsurface Radius'].default_value = (1.2, 0.8, 0.6)
        s['Subsurface Scale'].default_value = 0.6
    if emit:
        s['Emission Color'].default_value = srgb(color)
        s['Emission Strength'].default_value = emit
    geo = nt.nodes.new('ShaderNodeTexCoord')
    if wear:
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = 0.35
        n.inputs['Detail'].default_value = 8
        if metal > 0.5:
            wear = min(wear, 0.015)  # en un metal pulido se nota mucho más
        r = nt.nodes.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.3, 0.7
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = max(0.02, rough - wear), min(1, rough + wear)
        nt.links.new(geo.outputs['Object'], n.inputs['Vector'])
        nt.links.new(n.outputs[0], r.inputs['Value'])
        nt.links.new(r.outputs[0], s['Roughness'])
    if grain:
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 4
        k = nt.nodes.new('ShaderNodeBump')
        k.inputs['Strength'].default_value = min(1, grain * 4)
        k.inputs['Distance'].default_value = grain
        nt.links.new(geo.outputs['Object'], n.inputs['Vector'])
        nt.links.new(n.outputs[0], k.inputs['Height'])
        nt.links.new(k.outputs[0], s['Normal'])
    _mats[key] = m
    return m


def image_mat(path, rough=0.4, metal=0.0, coat=0.0, emit=0.0, bump=None, metal_map=None, rough_map=None, bump_mm=0.04, interp='Cubic'):
    m = bpy.data.materials.new(os.path.basename(path))
    m.use_nodes = True
    nt = m.node_tree
    s = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs
    s['Roughness'].default_value, s['Metallic'].default_value, s['Coat Weight'].default_value = rough, metal, coat
    s['Coat Roughness'].default_value = 0.12

    def tex(p, data=True):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(p)
        t.interpolation = interp
        if data:
            t.image.colorspace_settings.name = 'Non-Color'
        return t.outputs['Color']
    c = tex(path, False)
    nt.links.new(c, s['Base Color'])
    if emit:
        nt.links.new(c, s['Emission Color'])
        s['Emission Strength'].default_value = emit
    if metal_map:
        nt.links.new(tex(metal_map), s['Metallic'])
    if rough_map:
        nt.links.new(tex(rough_map), s['Roughness'])
    if bump:
        k = nt.nodes.new('ShaderNodeBump')
        k.inputs['Strength'].default_value = 1
        k.inputs['Distance'].default_value = bump_mm
        nt.links.new(tex(bump), k.inputs['Height'])
        nt.links.new(k.outputs[0], s['Normal'])
    return m


def tiled(path, size, rough=0.3, coat=1.0, bump=0.0, metal=0.0):
    """Imagen repetida cada `size` milímetros sobre cualquier forma (fibra de carbono, telas)."""
    key = (path, size)
    if key in _mats:
        return _mats[key]
    m = image_mat(path, rough=rough, coat=coat, metal=metal)
    nt = m.node_tree
    t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
    t.projection = 'BOX'
    tc, mp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / size,) * 3
    nt.links.new(tc.outputs['Object'], mp.inputs[0])
    nt.links.new(mp.outputs[0], t.inputs[0])
    if bump:
        k = nt.nodes.new('ShaderNodeBump')
        k.inputs['Distance'].default_value = bump
        nt.links.new(t.outputs[0], k.inputs['Height'])
        nt.links.new(k.outputs[0], next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Normal'])
    _mats[key] = m
    return m


def carbon():
    p = os.path.join(TMP, 'carbono.png')
    n, c = 4, 24
    im = Image.new('RGB', (n * c, n * c))
    px = im.load()
    for y in range(n * c):
        for x in range(n * c):
            over = (x // c + y // c) % 4 < 2
            k = (x if over else y) % 6 / 6
            v = (46 if over else 20) + 12 * math.sin(k * math.pi)
            px[x, y] = (int(v), int(v), int(v * 1.08))
    im.save(p)
    return tiled(p, 7.5, rough=0.35, coat=0.8, bump=0.02)


EPOXY = lambda: mat('#17181b', 0, 0.62, grain=0.02, scale=14)
PLASTIC = lambda c='#15161a', r=0.42: mat(c, 0, r, grain=0.008, scale=9)
TIN = lambda: mat('#d6d5d0', 1, 0.28, grain=0.01, scale=5)
STEEL = lambda: mat('#c3c5c9', 1, 0.3, grain=0.004, scale=2)
BRUSHED = lambda: mat('#b9bbc0', 1, 0.36, aniso=0.6)
ALU = lambda: mat('#d9dadd', 1, 0.33, aniso=0.4)
GOLD = lambda: mat('#e8b64f', 1, 0.24)
COPPER = lambda: mat('#d07a45', 1, 0.3)
LASER = lambda: mat('#a7a8a6', 0, 0.8, wear=0)
WHITE_INK = lambda: mat('#e9e8e2', 0, 0.6, wear=0)
RUBBER = lambda c='#111114': mat(c, 0, 0.75, grain=0.015, scale=8)


# ---------- Mallas ----------

def _finish(bm, smooth=35):
    me = bpy.data.meshes.new('m')
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(smooth))
    return me


def _cached(key, build):
    if key not in _meshes:
        _meshes[key] = build()
    return _meshes[key]


def _prism(pts, h, bevel, seg, top_only=False, holes=()):
    if LIGHT:
        bevel, seg = (bevel if bevel >= 0.25 else 0), 1
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in pts]
    if holes:
        edges = [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
        for hole in holes:  # (x, y, radio) o la lista de puntos del hueco
            if isinstance(hole[0], tuple):
                ring = [bm.verts.new((x, y, 0)) for x, y in hole]
            else:
                hx, hy, hr = hole
                ring = [bm.verts.new((hx + hr * math.cos(a), hy + hr * math.sin(a), 0)) for a in np.linspace(0, 2 * math.pi, 17 if LIGHT else 33)[:-1]]
            edges += [bm.edges.new((ring[i], ring[(i + 1) % len(ring)])) for i in range(len(ring))]
        bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges)
        faces = list(bm.faces)
    else:
        faces = [bm.faces.new(vs)]
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bm.normal_update()
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.5]
        if top_only:
            es = [e for e in es if all(v.co.z > h * 0.5 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=seg, affect='EDGES', profile=0.5, clamp_overlap=True)
    return bm


def round_rect(w, d, r, n=8, x=0, y=0):
    r = min(r, w / 2 - 1e-4, d / 2 - 1e-4)
    n = min(n, 3) if LIGHT else n
    out = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            out.append((x + cx + r * math.cos(a), y + cy + r * math.sin(a)))
    return out


class Frame:
    """Sistema de coordenadas donde se colocan piezas. Si pertenece a una placa, también deja sus soldaduras."""

    def __init__(self, m=None, pcb=None, board=None):
        self.m = m or Matrix()
        self.pcb = pcb
        self.board = board if board is not None else Matrix()
        self.group = random.random()

    def at(self, x=0, y=0, z=0, rot=0, tilt=(0, 0)):
        t = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
        if tilt[0]:
            t = t @ Matrix.Rotation(math.radians(tilt[0]), 4, 'X')
        if tilt[1]:
            t = t @ Matrix.Rotation(math.radians(tilt[1]), 4, 'Y')
        return Frame(self.m @ t, self.pcb, self.board @ t)

    def world(self, x=0, y=0, z=0):
        return self.m @ Vector((x, y, z))

    def mark(self, name, x=0, y=0, z=0):
        MARKS[name] = [round(c, 2) for c in self.world(x, y, z)]

    def put(self, me, material, x=0, y=0, z=0, rot=0, scale=None, axis='z'):
        o = bpy.data.objects.new('o', me)
        t = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
        if axis == 'x':
            t = t @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        elif axis == 'y':
            t = t @ Matrix.Rotation(-math.pi / 2, 4, 'X')
        if scale:
            t = t @ Matrix.Diagonal((*scale, 1))
        o.matrix_world = self.m @ t
        if me.materials:
            if me.materials[0] != material:
                o.material_slots[0].link = 'OBJECT'
                o.material_slots[0].material = material
        else:
            me.materials.append(material)
        return link(o)

    def box(self, w, d, h, mat, x=0, y=0, z=0, bevel=0.1, rot=0, r=0, taper=0, seg=3, axis='z'):
        if LIGHT:
            bevel, seg = (bevel if bevel >= 0.25 else 0), 1

        def build():
            pts = round_rect(w, d, r) if r else [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
            bm = _prism(pts, h, 0, seg)
            if taper:
                for v in bm.verts:
                    if v.co.z > h / 2:
                        v.co.x -= math.copysign(taper, v.co.x)
                        v.co.y -= math.copysign(taper, v.co.y)
            if bevel:
                bm.normal_update()
                es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
                bmesh.ops.bevel(bm, geom=es, offset=min(bevel, h * 0.45, w * 0.45, d * 0.45), segments=seg, affect='EDGES', profile=0.5, clamp_overlap=True)
            return _finish(bm)
        return self.put(_cached(('box', w, d, h, bevel, r, taper, seg), build), mat, x, y, z, rot, axis=axis)

    def prism(self, pts, h, mat, x=0, y=0, z=0, bevel=0.1, rot=0, holes=(), seg=3, top_only=False, axis='z'):
        key = ('prism', tuple(pts), h, bevel, tuple(holes), seg, top_only)
        return self.put(_cached(key, lambda: _finish(_prism(pts, h, bevel, seg, top_only, holes))), mat, x, y, z, rot, axis=axis)

    def lathe(self, profile, mat, x=0, y=0, z=0, seg=64, axis='z', smooth=35):
        """Pieza de revolución a partir de su perfil [(radio, altura)]."""
        if LIGHT:
            seg = max(10, min(seg // 2, int(8 + 3 * max(r for r, _ in profile))))

        def build():
            bm = bmesh.new()
            rings = []
            for r, h in profile:
                rings.append([bm.verts.new((0, 0, h))] if r < 1e-6 else [bm.verts.new((r * math.cos(a), r * math.sin(a), h)) for a in np.linspace(0, 2 * math.pi, seg + 1)[:-1]])
            for a, b in zip(rings, rings[1:]):
                for i in range(seg):
                    q = [a[i % len(a)], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i % len(b)]]
                    q = list(dict.fromkeys(q))
                    if len(q) > 2:
                        bm.faces.new(q)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            return _finish(bm, smooth)
        return self.put(_cached(('lathe', tuple(profile), seg, smooth), build), mat, x, y, z, axis=axis)

    def cyl(self, r, h, mat, x=0, y=0, z=0, bevel=0.08, axis='z', seg=64):
        b = min(bevel, h * 0.45, r * 0.45)
        if LIGHT and b < 0.25:
            return self.lathe([(0, 0), (r, 0), (r, h), (0, h)], mat, x, y, z, seg, axis)
        k = 2 if LIGHT else 5
        arc = [(r - b + b * math.sin(a), h - b + b * math.cos(a)) for a in np.linspace(math.pi / 2, 0, k)]
        low = [(r - b + b * math.cos(a), b - b * math.sin(a)) for a in np.linspace(math.pi / 2, 0, k)]
        return self.lathe([(0, 0), *low, *arc, (0, h)], mat, x, y, z, seg, axis)

    def blob(self, w, d, h, mat, x=0, y=0, z=0):
        n = 10 if LIGHT and max(w, d) < 4 else 20

        def build():
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n * 3 // 5, radius=0.5)
            return _finish(bm, 180)
        return self.put(_cached(('blob', n), build), mat, x, y, z, scale=(w, d, h * 2))

    def tube(self, pts, r, mat, closed=False, res=10):
        """Cable: pasa suavemente por todos los puntos."""
        cu = bpy.data.curves.new('c', 'CURVE')
        cu.dimensions = '3D'
        cu.bevel_depth = r
        cu.bevel_resolution = 1 if LIGHT else 5
        cu.resolution_u = 5 if LIGHT else res
        cu.use_fill_caps = True
        sp = cu.splines.new('BEZIER')
        sp.bezier_points.add(len(pts) - 1)
        for p, co in zip(sp.bezier_points, pts):
            p.co = co
            p.handle_left_type = p.handle_right_type = 'AUTO'
        sp.use_cyclic_u = closed
        cu.materials.append(mat)
        o = bpy.data.objects.new('t', cu)
        o.matrix_world = self.m
        return link(o)

    def text(self, s, size, mat, x=0, y=0, z=0, rot=0, align='CENTER', h=0.004, axis='z', font=FONT):
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body = s
        cu.size = size
        cu.align_x, cu.align_y = align, 'CENTER'
        cu.extrude = 0 if LIGHT else h
        if LIGHT:
            cu.resolution_u = 1
        cu.font = next((f for f in bpy.data.fonts if f.filepath == font), None) or bpy.data.fonts.load(font)
        cu.materials.append(mat)
        o = bpy.data.objects.new('t', cu)
        t = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z')
        if axis == 'y':
            t = t @ Matrix.Rotation(math.pi / 2, 4, 'X')
        elif axis == 'x':
            t = t @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
        o.matrix_world = self.m @ t
        return link(o)

    def decal(self, w, d, material, x=0, y=0, z=0, rot=0, axis='z'):
        """Plano con imagen (pantallas, etiquetas)."""
        def build():
            bm = bmesh.new()
            uv = bm.loops.layers.uv.new()
            f = bm.faces.new([bm.verts.new((sx * w / 2, sy * d / 2, 0)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
                l[uv].uv = c
            return _finish(bm)
        if axis == 'z':
            return self.put(_cached(('decal', w, d), build), material, x, y, z, rot)
        o = self.put(_cached(('decal', w, d), build), material)
        t = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
        o.matrix_world = self.m @ t
        return o

    def pad(self, x, y, w, d, solder=True, hole=0.0, net=None, shape='rect'):
        """Isla de soldadura en la placa, con su estaño."""
        if not self.pcb:
            return
        p = self.board @ Vector((x, y, 0))
        ang = math.atan2(self.board[1][0], self.board[0][0])
        self.pcb.pads.append((p.x, p.y, w, d, ang, self.group, hole, net, shape))
        if solder:
            with piece(self.pcb.piece):  # el estaño se queda en la placa
                self.blob(w * 0.98, d * 0.98, 0.12, TIN(), x, y, 0)

    def silk(self, pts, width=0.15, closed=True):
        if self.pcb:
            self.pcb.lines.append(([tuple((self.board @ Vector((x, y, 0))).xy) for x, y in pts], width, closed))

    def silk_box(self, w, d, x=0, y=0):
        self.silk([(x - w / 2, y - d / 2), (x + w / 2, y - d / 2), (x + w / 2, y + d / 2), (x - w / 2, y + d / 2)])

    def ref(self, s, x, y, size=1.2, rot=0):
        if self.pcb:
            p = self.board @ Vector((x, y, 0))
            ang = math.degrees(math.atan2(self.board[1][0], self.board[0][0])) + rot
            self.pcb.words.append((p.x, p.y, s, size, ang))


MASKS = {  # cobre bajo barniz, fibra sin cobre
    'azul': ('#1f5f93', '#0f3558'), 'rojo': ('#a92a22', '#6b1511'), 'verde': ('#2b7346', '#123f25'),
    'negro': ('#2b2e35', '#0f1013'), 'morado': ('#4a2f78', '#281647'), 'naranja': ('#d9641e', '#8d3a0c'), 'blanco': ('#e9e9e4', '#cfcfc8'),
}


class Pcb(Frame):
    """Placa: las piezas dejan sus islas, `finish` enruta pistas entre ellas y pinta cobre, barniz y serigrafía."""

    def __init__(self, parent, w, h, mask='azul', x=0, y=0, z=0, rot=0, tilt=(0, 0), thick=1.6, px=24, r=2, holes=(), outline=None, seed=1, reach=26, grid=0.4, finish='oro'):
        f = parent.at(x, y, z, rot, tilt)
        super().__init__(f.m, self, Matrix())
        self.piece = _piece[-1]
        self.w, self.h, self.mask, self.thick, self.px, self.holes = w, h, mask, thick, px, list(holes)
        self.outline = outline or round_rect(w, h, r)
        self.seed, self.reach, self.grid, self.surface = seed, reach, grid, finish
        self.pads, self.lines, self.words, self.wide, self.nets, self.keep = [], [], [], [], [], []

    def at(self, x=0, y=0, z=0, rot=0, tilt=(0, 0)):
        return Frame(self.m, self, Matrix()).at(x, y, z, rot, tilt)

    def finish(self):
        name = os.path.join(TMP, f'pcb{len(bpy.data.materials)}_{os.getpid()}')
        draw_board(self, name, *[tuple(int(c.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) for c in MASKS[self.mask]], FONT)
        with piece(self.piece):
            self._body(name)

    def _body(self, name):
        side = mat({'negro': '#1c1a16', 'blanco': '#d8d2b8'}.get(self.mask, '#a9a35f'), 0, 0.7, grain=0.03, scale=4)
        self.prism(self.outline, self.thick - 0.01, side, z=-self.thick, bevel=0, holes=self.holes)
        top = image_mat(name + '_c.png', coat=0.25, bump=name + '_b.png', metal_map=name + '_m.png', rough_map=name + '_r.png', bump_mm=0.05)
        bm = _prism(self.outline, 0.01, 0, 1, holes=self.holes)
        uv = bm.loops.layers.uv.new()
        for f in bm.faces:
            for l in f.loops:
                l[uv].uv = (l.vert.co.x / self.w + 0.5, l.vert.co.y / self.h + 0.5)
        self.put(_finish(bm), top, z=-0.01)
        for hx, hy, hr in self.holes:
            self.lathe([(hr, -self.thick), (hr, 0.012), (hr - 0.02, 0.012), (hr - 0.02, -self.thick)], GOLD(), hx, hy)


# ---------- Estudio ----------

def studio(strength=0.55, turn=30, key=1.0):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles/studiolights/world/studio.exr'))
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value[2] = math.radians(turn)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Generated'], mp.inputs[0])
    nt.links.new(mp.outputs[0], env.inputs[0])
    nt.links.new(env.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = strength
    sc['key'] = key


def light(at, target, size, power, color=(1, 1, 1), sx=None):
    """Panel de luz difusa. `power` en vatios por metro cuadrado iluminado, independiente de la escala."""
    d = Vector(target) - Vector(at)
    l = bpy.data.lights.new('l', 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y = size, sx or size
    l.energy = power * d.length_squared * 4
    l.color = color
    o = bpy.data.objects.new('l', l)
    o.location = at
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def rig(center, span):
    """Luz de producto: ventana grande arriba a la izquierda, relleno a la derecha y contraluz."""
    k = bpy.context.scene.get('key', 1)
    c = Vector(center)
    light(c + Vector((-0.9, 0.55, 1.25)) * span, c, span * 0.9, 2.6 * k, (1, 0.97, 0.93))
    light(c + Vector((1.3, -0.2, 0.8)) * span, c, span * 0.8, 0.7 * k, (0.9, 0.95, 1))
    light(c + Vector((0.2, 1.5, 0.6)) * span, c, span * 1.2, 1.1 * k, sx=span * 0.3)


def floor(z=0, size=4000):
    me = bpy.data.meshes.new('f')
    me.from_pydata([(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('suelo', me)
    o.is_shadow_catcher = True
    me.materials.append(mat('#ffffff', 0, 0.8, wear=0))
    bpy.context.scene.collection.objects.link(o)
    return o


def camera(target, dist, elev, azim, lens=85, fstop=None, focus=None):
    c = bpy.data.cameras.new('c')
    c.lens = lens
    c.clip_start, c.clip_end = 0.5, 20000
    o = bpy.data.objects.new('c', c)
    e, a = math.radians(elev), math.radians(azim)
    t = Vector(target)
    o.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
    if fstop:
        c.dof.use_dof = True
        c.dof.focus_distance = (Vector(focus or target) - o.location).length
        c.dof.aperture_fstop = fstop / 1000  # la escena está en milímetros, no en metros
        c.dof.aperture_blades = 9
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def ortho(target, width, axis):
    """Vista sin perspectiva, desde arriba ('z') o de lado ('y'), con +x hacia la derecha."""
    c = bpy.data.cameras.new('o')
    c.type = 'ORTHO'
    c.ortho_scale = width
    c.clip_end = 20000
    o = bpy.data.objects.new('o', c)
    x, y, z = target
    o.location = (x, y, 1000) if axis == 'z' else (x, y - 1000, z)
    o.rotation_euler = (0, 0, 0) if axis == 'z' else (math.pi / 2, 0, 0)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


def shoot(path, w, h, samples=96, transparent=True, exposure=0.0):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    cy = sc.cycles
    cy.device = 'CPU'
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02
    cy.use_denoising = True
    cy.denoiser = 'OPENIMAGEDENOISE'
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transmission_bounces = 10, 4, 5, 10
    cy.transparent_max_bounces = 12
    cy.sample_clamp_indirect = 6
    cy.caustics_reflective = cy.caustics_refractive = False
    sc.render.film_transparent = transparent
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = exposure
    sc.render.use_persistent_data = True
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def project(p):
    """Punto 3D → fracción de la imagen (0-1, 0-1) desde arriba a la izquierda."""
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    v = world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, Vector(p))
    return round(v.x, 4), round(1 - v.y, 4)


def export(png, webp, quality, fade=0.0):
    """Guarda en WebP. `fade` disuelve la sombra hacia los bordes para que no acabe en un corte recto."""
    im = Image.open(png).convert('RGBA')
    if fade:
        a = np.asarray(im).astype(np.float32).copy()
        h, w = a.shape[:2]
        smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
        ramp = lambda n: np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * fade)
        edge = smooth(np.minimum(ramp(h)[:, None], ramp(w)[None, :]))
        solid = smooth((a[..., 3] - 170) / 70)  # el aparato se queda entero; solo se funde la sombra
        a[..., 3] = np.clip(a[..., 3] - 4, 0, None) * 255 / 251 * (solid + (1 - solid) * edge)
        im = Image.fromarray(a.astype(np.uint8), 'RGBA')
    os.makedirs(os.path.dirname(webp), exist_ok=True)
    im.save(webp, quality=quality, method=6, alpha_quality=90)

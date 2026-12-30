"""Saca el modelo 3D ligero de un aparato para girarlo y desmontarlo en la app. Uso: python modelo.py robot

Escribe en src/assets/modelos `<id>.bin` (malla comprimida con gzip) y las caras de sus placas `<id>-<n>.webp`.
El .bin es: tamaño de la cabecera (uint32), cabecera JSON y, uno tras otro, los datos de cada malla.
Lo lee src/ui/scene.ts. Las piezas son las que cada aparato marca con `with piece('...')`
y los puntos con nombre, los que deja con `f.mark('...')`.
"""
import gzip
import importlib
import json
import os
import struct
import sys

import kit
from kit import bpy, np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'src', 'assets', 'modelos')
BOARD_PX = 1024


def corners(o, deps):
    """Posición, normal, uv y material de cada esquina de cada triángulo, ya en su sitio."""
    ev = o.evaluated_get(deps)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    n, t = len(me.loops), len(me.loop_triangles)
    if not t:
        ev.to_mesh_clear()
        return None
    vert, loops, norm = np.empty(n, np.int32), np.empty(t * 3, np.int32), np.empty(n * 3, np.float32)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.loops.foreach_get('vertex_index', vert)
    me.loop_triangles.foreach_get('loops', loops)
    me.corner_normals.foreach_get('vector', norm)
    me.vertices.foreach_get('co', co)
    uv = np.zeros(n * 2, np.float32)
    if me.uv_layers and len(me.uv_layers):
        me.uv_layers[0].uv.foreach_get('vector', uv)
    m = np.array(o.matrix_world)
    p = co.reshape(-1, 3)[vert][loops] @ m[:3, :3].T + m[:3, 3]
    nn = norm.reshape(-1, 3)[loops] @ np.linalg.inv(m[:3, :3])
    nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
    material = o.material_slots[0].material
    ev.to_mesh_clear()
    return p, nn, uv.reshape(-1, 2)[loops], material


def main(name):
    kit.LIGHT = True
    kit.reset()
    importlib.import_module(name).build()
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    look = {m.name: key for key, m in kit._mats.items()}
    palette, faces, groups = [], [], {}
    for o in list(bpy.context.scene.objects):
        got = corners(o, deps)
        if not got:
            continue
        p, n, uv, m = got
        face = -1
        if m.name in look:
            color, metal, rough, _, _, _, _, emit = look[m.name][:8]
            tone = [round(c, 4) for c in kit.srgb(color)[:3]] + [metal, rough, emit]
            if tone not in palette:
                palette.append(tone)
            slot = palette.index(tone)
        else:  # cara de una placa, con su dibujo
            face, slot = len(faces), 0
            faces.append(next(x for x in m.node_tree.nodes if x.type == 'TEX_IMAGE' and x.image.name.startswith(m.name[:-4])).image.filepath)
        assert o['pieza'], f'{o.name} no pertenece a ninguna pieza'
        groups.setdefault((o['pieza'], face), []).append((p, n, uv, np.full(len(p), slot)))

    whole = np.concatenate([g[0] for parts in groups.values() for g in parts])
    lo, size = whole.min(0), np.ptp(whole, axis=0)
    meshes, blob, total = [], b'', 0
    for (piece, face), parts in groups.items():
        p, n, uv, slot = (np.concatenate(x) for x in zip(*parts))
        row = np.concatenate([np.round((p - lo) / size * 65535), np.round(n * 127), np.round(uv * 65535) * (face >= 0), slot[:, None]], axis=1).astype(np.int32)
        solid, idx = np.unique(row, axis=0, return_inverse=True)
        idx = idx.reshape(-1).astype(np.uint32)
        v = len(solid)
        blob += solid[:, :3].astype('<u2').tobytes() + solid[:, 3:6].astype('i1').tobytes() + solid[:, 8].astype('u1').tobytes()
        if face >= 0:
            blob += solid[:, 6:8].astype('<u2').tobytes()
        blob += idx.astype('<u4').tobytes()
        total += len(idx) // 3
        meshes.append({'piece': piece, 'face': face, 'vertices': v, 'indices': len(idx)})
    head = json.dumps({'min': [round(float(x), 3) for x in lo], 'size': [round(float(x), 3) for x in size], 'palette': palette, 'meshes': meshes, 'marks': kit.MARKS}, separators=(',', ':')).encode()
    os.makedirs(OUT, exist_ok=True)
    with open(f'{OUT}/{name}.bin', 'wb') as f:
        f.write(gzip.compress(struct.pack('<I', len(head)) + head + blob, 9, mtime=0))
    for i, path in enumerate(faces):
        im = kit.Image.open(path).convert('RGB')
        im.thumbnail((BOARD_PX, BOARD_PX))
        im.save(f'{OUT}/{name}-{i}.webp', quality=84, method=6)
    print(name, total, 'triángulos,', len({m['piece'] for m in meshes}), 'piezas,', os.path.getsize(f'{OUT}/{name}.bin') // 1024, 'kB')
    for (piece, _), parts in groups.items():
        print('  ', piece, sum(len(x[0]) for x in parts) // 3)


if __name__ == '__main__':
    sys.path.insert(0, HERE)
    for n in sys.argv[1:]:
        main(n)

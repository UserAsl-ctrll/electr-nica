"""Renderiza los aparatos. Uso: python build.py [aparato...] [--borrador] [--sin-macros] [--solo=práctica,...] [--vistas] [--puntos]

Genera en src/assets: `aparatos/<id>.webp`, `piezas/<práctica>.webp` (macro) y `puntos.json`
(dónde cae cada práctica en la foto, sacado del propio modelo 3D). Con `--solo` no repite la foto del aparato.
`--puntos` recalcula solo dónde cae cada práctica. `--vistas` rehace solo los recortes del robot para la pista.
"""
import importlib
import json
import os
import sys
import time

import kit

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'src', 'assets')
SIZE = (1600, 1240)
MACRO = (800, 500)


def sprites(name, draft):
    """El robot recortado para la pista, y dónde cae cada recorte respecto al eje de las ruedas, en milímetros."""
    mod = importlib.import_module(name)
    frames = {}
    for view, (at, w, h, axis) in getattr(mod, 'SPRITES', {}).items():
        kit.reset()
        mod.build()
        kit.studio()
        if axis == 'z':
            kit.floor()
        kit.rig(at, w * 1.4)
        kit.ortho(at, w, axis)
        png = os.path.join(kit.TMP, f'{name}_{view}.png')
        kit.shoot(png, w * 4, h * 4, 24 if draft else 96)
        kit.export(png, f'{OUT}/{name}/{view}.webp', 86, fade=0.12 if axis == 'z' else 0)
        frames[view] = {'x': at[0] - w / 2, 'y': (-at[1] if axis == 'z' else -at[2]) - h / 2, 'w': w, 'h': h}
        print(' ', view, flush=True)
    if frames:
        json.dump(frames, open(f'{OUT}/{name}/encuadre.json', 'w'), indent=1)


def device(name, draft, macros, only=None):
    """`macros` a None: solo recalcula los puntos, sin renderizar."""
    t = time.time()
    kit.reset()
    mod = importlib.import_module(name)
    # Un solo punto por práctica: la etiqueta señala justo lo que enseña la macro.
    spots = mod.build()
    getattr(mod, 'scenery', lambda: None)()
    kit.studio(**getattr(mod, 'STUDIO', {}))
    kit.floor()
    cam = mod.CAMERA
    kit.rig(cam['target'], cam['dist'] * 0.55)
    kit.camera(**cam)
    k = 0.5 if draft else 1
    png = os.path.join(kit.TMP, f'{name}.png')
    if not only and macros is not None:
        kit.shoot(png, int(SIZE[0] * k), int(SIZE[1] * k), 24 if draft else 96)
        print(name, 'aparato', round(time.time() - t), 's', flush=True)
    if not draft:
        if not only and macros is not None:
            kit.export(png, f'{OUT}/aparatos/{name}.webp', 86, fade=0.18)
        r = kit.bpy.context.scene.render
        r.resolution_x, r.resolution_y = SIZE
        path = f'{OUT}/puntos.json'
        data = json.load(open(path)) if os.path.exists(path) else {}
        data[name] = {k: kit.project(p) for k, p in spots.items()}
        json.dump(dict(sorted(data.items())), open(path, 'w'), indent=1)
    if not macros:
        return
    for pid, p in spots.items():
        if only and pid not in only:
            continue
        z = {'dist': 78, 'elev': 38, 'azim': -24, 'lens': 90, 'fstop': 13, **mod.ZOOM.get(pid, {})}
        target = z.pop('target', tuple(p))
        kit.camera(target, **z)
        png = os.path.join(kit.TMP, f'{pid}.png')
        kit.shoot(png, int(MACRO[0] * k), int(MACRO[1] * k), 24 if draft else 72)
        if not draft:
            kit.export(png, f'{OUT}/piezas/{pid}.webp', 80)
        print(' ', pid, round(time.time() - t), 's', flush=True)


if __name__ == '__main__':
    sys.path.insert(0, HERE)
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    only = next((a[7:].split(',') for a in sys.argv if a.startswith('--solo=')), None)
    for n in args or ['consola', 'vga', 'dron', 'gafas', 'altavoz', 'placa', 'robot']:
        points = '--puntos' in sys.argv
        if '--vistas' in sys.argv or not (only or points):
            sprites(n, '--borrador' in sys.argv)
        if '--vistas' in sys.argv:
            continue
        device(n, '--borrador' in sys.argv, None if points else '--sin-macros' not in sys.argv, only)

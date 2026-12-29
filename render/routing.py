"""Enruta pistas entre islas y pinta las capas de la placa (color, metal, brillo y relieve)."""
import heapq
import math
import random

import numba as nb
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


@nb.njit(cache=True)
def astar(owner, sx, sy, ex, ey, net, limit):
    H, W = owner.shape
    dist = np.full((H, W, 9), np.inf)
    prev = np.full((H, W, 9), -1, np.int32)
    dx = (1, 1, 0, -1, -1, -1, 0, 1)
    dy = (0, 1, 1, 1, 0, -1, -1, -1)
    heap = [(0.0, sx, sy, 8)]
    dist[sy, sx, 8] = 0
    n = 0
    end = -1
    while heap:
        f, x, y, d = heapq.heappop(heap)
        n += 1
        if n > limit:
            break
        if x == ex and y == ey:
            end = d
            break
        g = dist[y, x, d]
        for k in range(8):
            if d < 8:
                turn = abs(k - d)
                turn = min(turn, 8 - turn)
                if turn > 1:
                    continue
            else:
                turn = 0
            nx, ny = x + dx[k], y + dy[k]
            if nx < 0 or ny < 0 or nx >= W or ny >= H:
                continue
            o = owner[ny, nx]
            if o != 0 and o != net:
                continue
            if k % 2 and (owner[y, nx] not in (0, net) or owner[ny, x] not in (0, net)):
                continue
            c = g + (1.4142 if k % 2 else 1.0) + 1.5 * turn
            if c < dist[ny, nx, k] - 1e-9:
                dist[ny, nx, k] = c
                prev[ny, nx, k] = d
                ax, ay = abs(nx - ex), abs(ny - ey)
                heapq.heappush(heap, (c + max(ax, ay) + 0.4142 * min(ax, ay), nx, ny, k))
    out = [(sx, sy)]
    if end < 0:
        return out[:0]
    out = [(ex, ey)]
    x, y, d = ex, ey, end
    while d != 8:
        p = prev[y, x, d]
        x, y, d = x - dx[d], y - dy[d], p
        out.append((x, y))
    return out


def plan(b, rnd):
    """Une islas de piezas distintas y cercanas. Lo que no cabe baja a otra capa por una vía."""
    g = b.grid
    W, H = int(b.w / g) + 1, int(b.h / g) + 1
    owner = np.zeros((H, W), np.int32)
    cell = lambda x, y: (min(W - 1, max(0, round((x + b.w / 2) / g))), min(H - 1, max(0, round((y + b.h / 2) / g))))
    back = lambda c: (c[0] * g - b.w / 2, c[1] * g - b.h / 2)
    m = max(1, round(0.5 / g))
    owner[:m, :] = owner[-m:, :] = -1
    owner[:, :m] = owner[:, -m:] = -1

    def block(x0, y0, x1, y1, v):
        (a, c), (d, e) = cell(x0, y0), cell(x1, y1)
        owner[c:e + 1, a:d + 1] = v
    for hx, hy, hr in b.holes:
        block(hx - hr - 1, hy - hr - 1, hx + hr + 1, hy + hr + 1, -1)
    for x0, y0, x1, y1 in b.keep:
        block(x0, y0, x1, y1, -1)
    ids = {}
    for i, (x, y, w, d, ang, *_) in enumerate(b.pads):
        c, s = abs(math.cos(ang)), abs(math.sin(ang))
        hw, hh = (w * c + d * s) / 2, (w * s + d * c) / 2
        block(x - hw, y - hh, x + hw, y + hh, i + 1)
        ids[i] = i + 1

    free = set(range(len(b.pads)))
    pairs = []
    order = list(free)
    rnd.shuffle(order)
    byname = {}
    for i, p in enumerate(b.pads):
        if p[7]:
            byname.setdefault(p[7], []).append(i)
    for v in byname.values():
        for i, j in zip(v, v[1:]):
            pairs.append((i, j, True))
        free -= set(v)
    for i in order:
        if i not in free:
            continue
        xi, yi, gi = b.pads[i][0], b.pads[i][1], b.pads[i][5]
        near = sorted((math.hypot(b.pads[j][0] - xi, b.pads[j][1] - yi) + rnd.random() * 5, j) for j in free if b.pads[j][5] != gi)
        near = [q for q in near if q[0] < b.reach]
        if near and rnd.random() < 0.8:
            j = near[0][1]
            free -= {i, j}
            pairs.append((i, j, False))
    pairs.sort(key=lambda p: (not p[2], math.hypot(b.pads[p[0]][0] - b.pads[p[1]][0], b.pads[p[0]][1] - b.pads[p[1]][1])))
    traces, vias = [], []

    def lay(path, net, width):
        for x, y in path:
            owner[y, x] = net
            if width > g:
                k = int(width / g / 2 + 0.5)
                sub = owner[max(0, y - k):y + k + 1, max(0, x - k):x + k + 1]
                sub[sub == 0] = net
        traces.append(([back(p) for p in path], width))
    loose = list(free)
    for i, j, _ in pairs:
        a, c = b.pads[i], b.pads[j]
        s, e = cell(a[0], a[1]), cell(c[0], c[1])
        net = ids[i]
        old = owner == ids[j]
        owner[old] = net
        path = astar(owner, *s, *e, net, 60000)
        if len(path):
            size = min(a[2], a[3], c[2], c[3])
            lay(path, net, 0.22 if size < 0.5 else rnd.choice([0.25, 0.3, 0.3, 0.5]) if size < 1.2 else rnd.choice([0.3, 0.4, 0.8]))
        else:
            owner[old] = ids[j]
            loose += [i, j]
    for i in loose:
        p = b.pads[i]
        if p[6]:
            continue
        s = cell(p[0], p[1])
        for _ in range(14):
            r, t = rnd.uniform(1.2, 6), rnd.randrange(8) * math.pi / 4 + rnd.uniform(-0.3, 0.3)
            e = cell(p[0] + r * math.cos(t), p[1] + r * math.sin(t))
            k = max(1, round(0.4 / g))
            zone = owner[max(0, e[1] - k):e[1] + k + 1, max(0, e[0] - k):e[0] + k + 1]
            if zone.size == 0 or zone.any():
                continue
            path = astar(owner, *s, *e, ids[i], 4000)
            if len(path):
                lay(path, ids[i], 0.22 if min(p[2], p[3]) < 0.5 else 0.3)
                zone[:] = ids[i]
                vias.append(back(e))
                break
    # Vías de cosido repartidas por el plano de masa
    for _ in range(int(b.w * b.h / 45)):
        e = (rnd.randrange(4, W - 4), rnd.randrange(4, H - 4))
        k = max(1, round(0.6 / g))
        zone = owner[e[1] - k:e[1] + k + 1, e[0] - k:e[0] + k + 1]
        if not zone.any():
            zone[:] = -2
            vias.append(back(e))
    return traces, vias


def draw_board(b, name, copper, bare, font):
    rnd = random.Random(b.seed)
    traces, vias = plan(b, rnd)
    S = b.px
    W, H = round(b.w * S), round(b.h * S)
    pt = lambda x, y: ((x + b.w / 2) * S, (b.h / 2 - y) * S)
    cu = Image.new('L', (W, H), 255)      # cobre
    metal = Image.new('L', (W, H), 0)     # sin barniz
    silk = Image.new('L', (W, H), 0)
    dc, dm, ds = ImageDraw.Draw(cu), ImageDraw.Draw(metal), ImageDraw.Draw(silk)

    def stroke(d, pts, w, v):
        q = [pt(*p) for p in pts]
        d.line(q, fill=v, width=max(1, round(w * S)), joint='curve')
        r = w * S / 2
        for x, y in (q[0], q[-1]):
            d.ellipse((x - r, y - r, x + r, y + r), fill=v)

    def pad(d, p, grow, v):
        x, y, w, h, ang, _, hole, _, shape = p
        w, h = w + grow, h + grow
        if shape == 'round':
            cx, cy = pt(x, y)
            d.ellipse((cx - w * S / 2, cy - h * S / 2, cx + w * S / 2, cy + h * S / 2), fill=v)
            return
        c, s = math.cos(ang), math.sin(ang)
        d.polygon([pt(x + a * w / 2 * c - e * h / 2 * s, y + a * w / 2 * s + e * h / 2 * c) for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))], fill=v)

    def dot(d, x, y, r, v):
        cx, cy = pt(x, y)
        d.ellipse((cx - r * S, cy - r * S, cx + r * S, cy + r * S), fill=v)
    for path, w in traces:
        stroke(dc, path, w + 0.6, 0)
    for p in b.pads:
        pad(dc, p, 0.5, 0)
    for poly in b.wide:
        dc.polygon([pt(*q) for q in poly], fill=0)
    for path, w in traces:
        stroke(dc, path, w, 255)
    for p in b.pads:
        pad(dc, p, 0.06, 255)
        pad(dm, p, 0, 255)
    for x, y in vias:
        dot(dc, x, y, 0.3, 255)
    for hx, hy, hr in b.holes:
        dot(dc, hx, hy, hr + 1.3, 0)
        dot(dc, hx, hy, hr + 1, 255)
        dot(dm, hx, hy, hr + 0.9, 255)
    for pts, w, closed in b.lines:
        q = [pt(*p) for p in (pts + pts[:1] if closed else pts)]
        ds.line(q, fill=255, width=max(1, round(w * S)), joint='curve')
    for x, y, s, size, ang in b.words:
        f = ImageFont.truetype(font, max(4, round(size * S)))
        l, t, r, bt = f.getbbox(s)
        im = Image.new('L', (r - l + 4, bt - t + 4), 0)
        ImageDraw.Draw(im).text((2 - l, 2 - t), s, fill=255, font=f)
        im = im.rotate(ang, expand=True, resample=Image.BICUBIC)
        cx, cy = pt(x, y)
        silk.paste(255, (round(cx - im.width / 2), round(cy - im.height / 2)), im)
    # La serigrafía nunca se imprime sobre el estaño
    silk = Image.composite(Image.new('L', (W, H), 0), silk, metal.filter(ImageFilter.MaxFilter(5)))
    hole = Image.new('L', (W, H), 0)
    dh = ImageDraw.Draw(hole)
    for x, y in vias:
        dot(dh, x, y, 0.13, 255)
    for p in b.pads:
        if p[6]:
            dot(dh, p[0], p[1], p[6] / 2, 255)
    soft = lambda im, r: np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32)[..., None] / 255
    c, m, s, o = soft(cu, 0.8), soft(metal, 0.6), soft(silk, 0.6), soft(hole, 0.7)
    rng = np.random.default_rng(b.seed)
    cloud = np.asarray(Image.fromarray((rng.random((H // 90 + 2, W // 90 + 2)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32)[..., None] / 255
    col = np.array(bare, np.float32) * (1 - c) + np.array(copper, np.float32) * c
    col *= 0.985 + 0.03 * cloud
    gold = np.array((232, 186, 92) if b.surface == 'oro' else (208, 208, 204), np.float32)
    col = col * (1 - m) + gold * m
    col = col * (1 - s * 0.95) + np.array((236, 236, 230), np.float32) * s * 0.95
    col *= 1 - 0.85 * o
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(name + '_c.png', compress_level=1)
    gray = lambda a: Image.fromarray(np.clip(a[..., 0] * 255, 0, 255).astype(np.uint8))
    gray(m * (1 - o)).save(name + '_m.png', compress_level=1)
    gray(0.34 + 0.05 * (cloud - 0.5) + 0.35 * s - 0.08 * m).save(name + '_r.png', compress_level=1)
    gray(0.55 * soft(cu, 1.6) - 0.12 * m + 0.25 * s - 0.4 * o + 0.1).save(name + '_b.png', compress_level=1)

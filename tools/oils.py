"""Regenerate the brush and ground maps with uv run tools/oils.py."""
# /// script
# dependencies = ["numpy", "pillow"]
# ///
from pathlib import Path

import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parents[1] / 'assets'
rng = np.random.default_rng(27431)
w, h = 256, 112
y, x = np.mgrid[-1:1:complex(h), -1:1:complex(w)]


def noise(cols, rows):
    grid = rng.standard_normal((rows, cols)).astype('float32')
    return np.asarray(Image.fromarray(grid).resize((w, h), Image.Resampling.BICUBIC))


def smooth(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def press(i):
    load = .82 + .043 * noise(5, 1) - (i % 4) * .041 * x
    path = rng.uniform(-.09, .09) * (1 - x*x) + .026 * noise(4, 2)
    v = (y + path + .013 * noise(7, 5)) / load
    start = -.88 + .16 * v**2 + .024 * noise(1, 10)
    end = .84 - .22 * v**2 + .058 * noise(1, 9) + .028 * noise(2, 32)
    distance = np.minimum(np.minimum((x-start)*2, (end-x)*2), 1-abs(v))
    mask = smooth(-.04, .034, distance + .014*noise(50, 40)) * smooth(.99, .93, abs(y)) * smooth(.99, .96, abs(x))
    mass = .51 + .058*noise(4, 6) + .031*noise(9, 11) - .068*x
    # Squeezed paint collects at the ferrule end, along the rim and behind lifted bundles.
    mass += .27*np.exp(-((distance-.092)*12)**2) + .19*np.exp(-((x-start-.12)*15)**2)
    for j in range(28):
        width = rng.uniform(.065, .142) if j < 7 else rng.uniform(.011, .04)
        lane = rng.uniform(-.94, .94)
        t = v - lane + .031*noise(4, 1) + .104*x*lane
        drag = rng.uniform(.06, .2) * smooth(rng.uniform(-1, -.69), -.55, x)
        stop = rng.uniform(.21, .97)
        raised = np.exp(-((t-width)/width)**2)
        mass += drag * (1.16*raised - np.exp(-(t/width)**2)) * smooth(stop, stop-.23, x)
        mass += .16*np.exp(-((x-stop)/.045)**2 - (t/(2*width))**2)
    mass += .023*noise(23, 89) + .012*noise(80, 70)
    mass = np.clip(mass * smooth(-.085, .075, distance), 0, 1)
    dy, dx = np.gradient(mass)
    # Broad grooves should still deflect the light after the fine comb is minified.
    dy += .18 * (np.roll(mass, -3, 0) - np.roll(mass, 3, 0))
    dx += .18 * (np.roll(mass, -3, 1) - np.roll(mass, 3, 1))
    return np.stack([.5-2.52*dx, .5+2.08*dy, mass, mask], axis=-1)


def ground(marks):
    n = 1024
    height = np.zeros((n, n))
    color = np.full_like(height, .5)
    for count, size, spread in [(165, 280, .34), (472, 149, .23), (630, 82, .27), (952, 45, .32)]:
        for _ in range(count):
            u, v = rng.integers(n, size=2)
            scale = size * rng.uniform(.6, 1.5)
            width = scale * rng.uniform(.16, .41)
            angle = rng.normal(0, spread) + .16 * np.sin(6*np.pi*v/n)
            c, s = np.cos(angle), np.sin(angle)
            rx = int((abs(c)*scale + abs(s)*width)/2) + 1
            ry = int((abs(s)*scale + abs(c)*width)/2) + 1
            b, a = np.mgrid[-ry:ry+1, -rx:rx+1]
            tx = .5 + (a*c + b*s) / scale
            ty = .5 + (b*c - a*s) / width
            inside = (tx >= 0) & (tx < 1) & (ty >= 0) & (ty < 1)
            index = (v + b[inside]) % n, (u + a[inside]) % n
            sample = marks[rng.integers(16), (ty[inside]*h).astype(int), (tx[inside]*w).astype(int)]
            mass, opacity = sample[:, 2], sample[:, 3]*rng.uniform(.61, 1.)
            height[index] += opacity * (mass*rng.uniform(.46, 1.) - .43*height[index])
            color[index] += opacity * (rng.uniform(.14, .88) + .27*(mass-.5) - color[index])
    dx = np.roll(height, -1, 1) - np.roll(height, 1, 1)
    dy = np.roll(height, -1, 0) - np.roll(height, 1, 0)
    return np.stack([color, .5+1.28*dy-.54*dx, .5+.87*(height-height.mean())], axis=-1)


def strokes(marks):
    n = 1024
    layer = np.full((n, n, 4), .5)
    for _ in range(13500):
        length = rng.uniform(19, 77)
        radius = rng.uniform(2.4, 6.3)
        u, v = rng.integers(n, size=2)
        b, a = np.mgrid[-10:11, -39:40]
        tx = .5 + a / length
        ty = .5 + (b + rng.uniform(-.064, .064)*a + rng.uniform(-.75, .75)*np.sin(tx*4)) / (2*radius)
        inside = (tx >= 0) & (tx < 1) & (ty >= 0) & (ty < 1)
        sample = marks[rng.integers(16), (ty[inside]*h).astype(int), (tx[inside]*w).astype(int)]
        index = (v + b[inside]) % n, (u + a[inside]) % n
        load = sample[:, 2]
        front = tx[inside] + .31*(.52-load)
        ink = np.stack([np.full_like(front, rng.random()), front, load, sample[:, 1]], axis=-1)
        layer[index] += (ink-layer[index])*sample[:, 3, None]
    return layer


marks = np.array([press(i) for i in range(16)])
atlas = marks.reshape(4, 4, h, w, 4).transpose(0, 2, 1, 3, 4).reshape(4*h, 4*w, 4)
for name, data in [('filbert', atlas), ('scumble', ground(marks)), ('strokes', strokes(marks))]:
    image = Image.fromarray(np.uint8(np.clip(data, 0, 1)*255+.5))
    # Chroma subsampling flattens the two independent slopes in a normal map.
    image.save(assets / f'{name}.webp', method=6, quality=94, lossless=name != 'scumble')

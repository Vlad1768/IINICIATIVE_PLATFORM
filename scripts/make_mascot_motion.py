"""Animate the approved pixel artwork for the home screen."""
from math import cos, pi, sin
from pathlib import Path

from PIL import Image


ART = Path(__file__).resolve().parents[1] / "public" / "art"
STILL = Image.open(ART / "club-logo.webp").convert("RGBA")
WIDTH, HEIGHT = STILL.size


def influence(x, y, cx, cy, rx, ry):
    """Compact falloff pins each moving part where it meets a letter."""
    radius = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
    return max(0, 1 - radius) ** 2


def blink(image, openness):
    if openness == 1:
        return image
    left, top, right, bottom = 354, 49, 395, 94
    closed = image.copy()
    for x in range(left, right):
        blend = min(1, (x - left) / 7, (right - x) / 7)
        half = 12 * (1 - blend * (1 - openness))
        for y in range(top, bottom):
            offset = y - 72
            if abs(offset) <= half:
                source_y = 72 + offset * 12 / half
            elif offset < 0:
                source_y = top + (y - top) * (60 - top) / (72 - half - top)
            else:
                source_y = bottom - (bottom - y) * (bottom - 84) / (bottom - 72 - half)
            closed.putpixel((x, y), image.getpixel((x, round(source_y))))
    return closed


def fade(start, stop, value):
    t = min(1, max(0, (value - start) / (stop - start)))
    return t * t * (3 - 2 * t)


def pose(phase):
    # A nod leads the gesture. Each free arm follows on its own beat.
    nod = (1 - cos(phase)) / 2
    left_wave = sin(2 * phase)
    high_wave = (sin(phase - .7) + 1) / 2
    right_wave = sin(2 * phase - 1.1)
    brow = (1 - cos(2 * phase + .8)) / 2
    openness = 1 - .9 * max(0, 1 - abs(phase - pi * 1.5) / .42)
    face = blink(STILL, openness)

    def sample(x, y):
        # Rotate around the neck, pinning the artwork where the letters begin.
        crown = fade(267, 337, x) * (1 - fade(79, 112, y)) * nod
        dx = (13 + .14 * (102 - y)) * crown
        dy = (-11 + .14 * (x - 369)) * crown
        high = influence(x, y, 244, 68, 77, 43) * high_wave
        outer = influence(x, y, 73, 89, 65, 25) * brow
        left = influence(x, y, 32, 229, 28, 55) * left_wave
        right = influence(x, y, 404, 270, 26, 41) * right_wave
        sample_x = x + dx + 9 * high + 13 * left - 10 * right
        sample_y = y + dy + 17 * high + 13 * outer + 21 * left + 15 * right
        return sample_x, sample_y

    mesh = []
    for y in range(0, HEIGHT, 6):
        for x in range(0, WIDTH, 6):
            r, b = min(x + 6, WIDTH), min(y + 6, HEIGHT)
            corners = [sample(x, y), sample(x, b), sample(r, b), sample(r, y)]
            mesh.append(((x, y, r, b), tuple(v for point in corners for v in point)))
    return face.transform(face.size, Image.Transform.MESH, mesh, Image.Resampling.NEAREST)


if __name__ == "__main__":
    # Omit the duplicate endpoint so the seam is a normal time step.
    count = 32
    frames = [pose(2 * pi * i / count) for i in range(count)]
    frames[0].save(ART / "club-greeting.webp", save_all=True, append_images=frames[1:],
                   duration=90, loop=0, lossless=True, allow_mixed=True,
                   minimize_size=True, quality=93, method=5)

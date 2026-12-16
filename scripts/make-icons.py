#!/usr/bin/env python3
"""Generates the extension icons (no third-party libraries): an indigo rounded
square with a white four-point spark. Run once; output goes to icons/."""
import os, struct, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def png(size):
    top, bottom = (99, 102, 241), (67, 56, 202)
    r = size * 0.22
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            cx, cy = x + 0.5, y + 0.5
            # rounded-square coverage
            dx = max(r - cx, 0, cx - (size - r)); dy = max(r - cy, 0, cy - (size - r))
            inside = (dx * dx + dy * dy) <= r * r
            if not inside:
                row += bytes((0, 0, 0, 0)); continue
            t = y / max(size - 1, 1)
            col = [int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)]
            # spark: |u|^0.5 + |v|^0.5 <= k  (astroid-like star)
            u = abs(cx - size / 2) / (size * 0.34); v = abs(cy - size / 2) / (size * 0.34)
            if u ** 0.5 + v ** 0.5 <= 1.0:
                col = [255, 255, 255]
            row += bytes(col + [255])
        rows.append(bytes(row))
    raw = zlib.compress(b''.join(rows), 9)
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', raw) + chunk(b'IEND', b''))

for s in (16, 32, 48, 128):
    with open(os.path.join(ROOT, 'icons', 'icon%d.png' % s), 'wb') as fh:
        fh.write(png(s))
print('icons written')

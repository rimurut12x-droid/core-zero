"""Render the cover / thumbnail PNG procedurally (pure Python, no assets)."""
import math, struct, sys, zlib

FONT = {
 'C': ["01111","10000","10000","10000","10000","10000","01111"],
 'O': ["01110","10001","10001","10001","10001","10001","01110"],
 'R': ["11110","10001","10001","11110","10100","10010","10001"],
 'E': ["11111","10000","10000","11110","10000","10000","11111"],
 'Z': ["11111","00001","00010","00100","01000","10000","11111"],
 '/': ["00001","00010","00010","00100","01000","01000","10000"],
 'F': ["11111","10000","10000","11110","10000","10000","10000"],
 'I': ["11111","00100","00100","00100","00100","00100","11111"],
 'N': ["10001","11001","10101","10011","10001","10001","10001"],
 'A': ["01110","10001","10001","11111","10001","10001","10001"],
 'L': ["10000","10000","10000","10000","10000","10000","11111"],
 'B': ["11110","10001","10001","11110","10001","10001","11110"],
 'S': ["01111","10000","10000","01110","00001","00001","11110"],
 'G': ["01111","10000","10000","10011","10001","10001","01111"],
 'H': ["10001","10001","10001","11111","10001","10001","10001"],
 'T': ["11111","00100","00100","00100","00100","00100","00100"],
 ' ': ["00000"]*7,
}

def render(W, H, path, title=True):
    px = [[(0.0, 0.0, 0.0) for _ in range(W)] for _ in range(H)]
    cx, cy = W / 2, H * 0.47
    s = min(W, H) / 500
    for y in range(H):
        for x in range(W):
            dx, dy = (x - cx) / s, (y - cy) / s
            d = math.hypot(dx, dy)
            # background: deep void gradient
            r = 0.03 + 0.05 * (y / H); g = 0.01; b = 0.06 + 0.06 * (1 - y / H)
            # core glow
            glow = math.exp(-d / 38) * 1.6
            r += 0.15 * glow; g += 0.9 * glow; b += 1.0 * glow
            # solid core
            if d < 46:
                k = 1 - d / 46
                r, g, b = 0.4 + 0.6 * k, 0.95, 1.0
            # shield ring with a gap facing the viewer-right
            ang = (math.degrees(math.atan2(dy, dx)) + 360) % 360
            if 78 < d < 92 and not (330 < ang or ang < 30):
                seg = (ang % 30) < 27
                if seg:
                    r, g, b = 0.12, 0.14, 0.2
                    if d > 89 or d < 81:
                        r, g, b = 0.2, 0.9, 1.0
            # eye in the gap
            ex, ey = 64, 0
            if math.hypot(dx - ex, dy - ey) < 13:
                r, g, b = 1.0, 1.0, 0.95
            # floor ring (ellipse) and shockwave
            fy = (dy - 150) / 0.28
            fd = math.hypot(dx, fy)
            if 200 < fd < 206 or 120 < fd < 124:
                r, g, b = r + 0.2, g + 0.8, b + 1.0
            if abs(fd - 160) < 3:
                r, g, b = r + 1.0, g + 0.2, b + 0.5
            # red laser
            if dx > 80 and abs(dy - 20 - (dx - 80) * 0.35) < 2.5:
                r, g, b = 1.0, 0.25, 0.15
            px[y][x] = (min(r, 1), min(g, 1), min(b, 1))
    if title:
        def text(t, scale, top, col):
            w = len(t) * 6 * scale
            x0 = int((W - w) / 2)
            for i, ch in enumerate(t):
                for row, bits in enumerate(FONT[ch]):
                    for c, bit in enumerate(bits):
                        if bit == '1':
                            for yy in range(scale):
                                for xx in range(scale):
                                    X = x0 + (i * 6 + c) * scale + xx
                                    Y = top + row * scale + yy
                                    if 0 <= X < W and 0 <= Y < H:
                                        px[Y][X] = col
        text("CORE//ZERO", int(7 * s), int(20 * s), (0.75, 1.0, 1.0))
        text("THE FINAL BOSS FIGHT", int(3 * s), H - int(40 * s), (1.0, 0.75, 0.25))
    raw = b''.join(b'\x00' + bytes(int(c * 255) for p in row for c in p) for row in px)
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(png)

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    render(630, 500, f'{out}/cover.png')
    render(512, 512, f'{out}/scene-thumbnail.png')

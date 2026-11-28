"""Procedurally synthesize every sound used by the scene (original, no samples)."""
import math, random, struct, wave, sys, os

SR = 22050
OUT = sys.argv[1] if len(sys.argv) > 1 else 'sounds'
random.seed(7)

def write(name, samples):
    peak = max(1e-9, max(abs(s) for s in samples))
    k = 0.89 / peak
    with wave.open(os.path.join(OUT, name), 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s * k)) * 32767)) for s in samples))

def env(i, n, a=0.01, r=0.3):
    t = i / SR; d = n / SR
    if t < a: return t / a
    return max(0.0, 1 - (t - a) / max(1e-6, d - a)) ** (1 / max(r, 1e-3))

def tone(dur, f0, f1=None, shape='sin', a=0.005, r=1.0, noise=0.0):
    n = int(dur * SR); out = []; ph = 0.0; f1 = f0 if f1 is None else f1
    for i in range(n):
        f = f0 + (f1 - f0) * (i / n)
        ph += 2 * math.pi * f / SR
        if shape == 'sin': v = math.sin(ph)
        elif shape == 'saw': v = 2 * ((ph / (2 * math.pi)) % 1) - 1
        else: v = 1.0 if math.sin(ph) > 0 else -1.0
        v = v * (1 - noise) + (random.random() * 2 - 1) * noise
        out.append(v * env(i, n, a, r))
    return out

def mix(*tracks):
    n = max(len(t) for t in tracks)
    return [sum(t[i] for t in tracks if i < len(t)) for i in range(n)]

def lowpass(x, k=0.15):
    y = 0.0; out = []
    for s in x:
        y += k * (s - y); out.append(y)
    return out

write('shockwave.wav', mix(lowpass(tone(0.9, 120, 35, 'saw', r=0.6, noise=0.5), 0.08), tone(0.9, 60, 30, r=0.5)))
write('laser_charge.wav', mix(tone(1.1, 300, 1400, 'saw', a=0.9, r=3), tone(1.1, 302, 1410, a=0.9, r=3)))
write('laser_fire.wav', lowpass(tone(0.7, 900, 500, 'sq', r=0.7, noise=0.35), 0.3))
write('hit.wav', mix(tone(0.5, 880, 220, 'sq', r=0.5), lowpass(tone(0.5, 200, 60, noise=0.8, r=0.4), 0.2)))
write('hurt.wav', lowpass(tone(0.35, 180, 90, 'saw', r=0.6, noise=0.3), 0.25))
write('spark_ready.wav', mix(tone(0.12, 660), [0] * int(0.1 * SR) + tone(0.12, 880), [0] * int(0.2 * SR) + tone(0.25, 1320, r=0.6)))
write('crack.wav', lowpass(tone(0.4, 90, 40, noise=0.9, r=0.4), 0.12))
write('phase.wav', mix(tone(1.6, 55, 110, 'saw', a=0.4, r=1.5), tone(1.6, 82.5, 165, a=0.4, r=1.5)))
seq = []
for f in (392, 523, 659, 784, 1046):
    seq += tone(0.18, f, shape='sq', r=0.8)
write('victory.wav', mix(seq, [0] * int(0.9 * SR) + tone(1.2, 523, r=1.2), [0] * int(0.9 * SR) + tone(1.2, 784, r=1.2)))
seq = []
for f in (330, 262, 196, 131):
    seq += tone(0.28, f, shape='saw', r=0.9)
write('defeat.wav', lowpass(seq, 0.3))
# seamless 8 s drone loop: integer cycles of every partial
L = 8.0; n = int(L * SR); out = []
parts = [(55, 0.5), (82.5, 0.25), (110, 0.15), (164.375, 0.08)]
for i in range(n):
    t = i / SR
    lfo = 0.6 + 0.4 * math.sin(2 * math.pi * t / L * 2)
    v = sum(a * math.sin(2 * math.pi * f * t) for f, a in parts)
    v += 0.1 * math.sin(2 * math.pi * 220 * t) * (0.5 + 0.5 * math.sin(2 * math.pi * t / L * 4))
    out.append(v * lfo)
write('drone_loop.wav', out)

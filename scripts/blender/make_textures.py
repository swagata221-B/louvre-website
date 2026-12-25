# Procedural, tileable PBR textures for the Grande Galerie (albedo, normal, roughness), made from scratch.
import numpy as np, cv2, os, sys
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def pnoise(n, scale, octaves=4, seed=0):
    """Periodic (tileable) fractal noise in [0,1], built in the frequency domain."""
    r = np.random.default_rng(seed); acc = np.zeros((n, n), np.float32); amp = 1.0; tot = 0
    fy = np.fft.fftfreq(n)[:, None]; fx = np.fft.fftfreq(n)[None, :]; f = np.sqrt(fx * fx + fy * fy) + 1e-6
    for o in range(octaves):
        k = scale * 2 ** o
        spec = np.exp(-((f * n - k) ** 2) / (2 * (k * 0.6) ** 2))
        ph = np.exp(2j * np.pi * r.random((n, n)))
        layer = np.real(np.fft.ifft2(spec * ph)).astype(np.float32)
        layer = (layer - layer.mean()) / (layer.std() + 1e-6)
        acc += amp * layer; tot += amp; amp *= 0.5
    acc /= tot; acc = (acc - acc.min()) / (acc.max() - acc.min()); return acc

def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)

def save(name, albedo, normal, rough):
    cv2.imwrite(f'{OUT}/{name}-albedo.webp', cv2.cvtColor((np.clip(albedo, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 88])
    cv2.imwrite(f'{OUT}/{name}-normal.webp', cv2.cvtColor(normal, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 92])
    cv2.imwrite(f'{OUT}/{name}-rough.webp', (np.clip(rough, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])

# ── Parquet: oak herringbone ("point de Hongrie"). Planks 1 x n plank-widths; the pattern is the lattice
# (1,1), (n,-n) with one horizontal and one vertical plank per cell, which repeats exactly every 2n x 2n.
n = 4; N = 2048; px = N / (2 * n)                 # pixels per plank width
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / px
best_id = np.zeros((N, N), np.int64); along = np.zeros((N, N), np.float32); across = np.zeros((N, N), np.float32); vert = np.zeros((N, N), bool)
inv = np.linalg.inv(np.array([[1, n], [1, -n]], np.float32))   # columns: (1,1) and (n,-n)
A0 = np.floor(inv[0, 0] * xx + inv[0, 1] * yy).astype(int); B0 = np.floor(inv[1, 0] * xx + inv[1, 1] * yy).astype(int)
found = np.zeros((N, N), bool)
for da in range(-n - 2, n + 3):
    for db in (-1, 0, 1):
        A = A0 + da; B = B0 + db
        ox = A + n * B; oy = A - n * B
        rx = xx - ox; ry = yy - oy
        inH = (rx >= 0) & (rx < n) & (ry >= 0) & (ry < 1) & ~found
        inV = (rx >= 0) & (rx < 1) & (ry >= 1) & (ry < 1 + n) & ~found & ~inH
        # Plank ids are taken modulo the texture period so the tile wraps cleanly.
        key = ((A % (2 * n)) * 97 + (B % 2) * 13)
        best_id[inH] = key[inH] * 2; best_id[inV] = key[inV] * 2 + 1
        along[inH] = rx[inH]; across[inH] = ry[inH]; along[inV] = ry[inV] - 1; across[inV] = rx[inV]; vert[inV] = True
        found |= inH | inV
assert found.all(), 'herringbone left gaps'
pr = np.random.default_rng(3); tone = pr.uniform(-1, 1, 100000); off = pr.uniform(0, 40, 100000)
pid = best_id % 100000
fine = pnoise(N, 64, 3, seed=11)
grain = 0.5 + 0.5 * np.sin(across * 26 + np.sin(along * 1.3 + off[pid]) * 1.5 + fine * 6)
base = np.array([0.40, 0.25, 0.13], np.float32)
alb = base * (1 + tone[pid][..., None] * 0.13 + (grain[..., None] - 0.5) * 0.12 + (fine[..., None] - 0.5) * 0.08)
edge = np.minimum(np.minimum(along, n - along) / n * 8, np.minimum(across, 1 - across) * 8)
joint = np.clip(1 - edge / 0.06, 0, 1)
alb *= (1 - 0.6 * joint)[..., None]
h = (1 - joint) * 0.7 + grain * 0.06 + fine * 0.08
rough = 0.34 + fine * 0.1 + grain * 0.06 + joint * 0.45
save('parquet', alb, normal_from_height(cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.0), 3.0), rough)

# ── Plaster walls: warm greige limewash, 1024 px ─────────────────────────────────────────────────────
N = 1024; n1 = pnoise(N, 6, 5, seed=21); n2 = pnoise(N, 60, 3, seed=22)
alb = np.array([0.56, 0.52, 0.46], np.float32) * (0.94 + 0.08 * n1[..., None] + 0.04 * n2[..., None])
save('plaster', alb, normal_from_height(n2 * 0.6 + n1 * 0.4, 1.2), 0.82 + 0.1 * n2)

# ── White marble with fine grey veins (the column shafts), 1024 px ───────────────────────────────────
N = 1024; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
field = pnoise(N, 2, 6, seed=31) * 2.2 + pnoise(N, 6, 4, seed=33) * 0.6
fine = pnoise(N, 50, 2, seed=32)
vein = 0.8 * np.exp(-np.abs(np.sin(np.pi * (field * 1.4 + xx * 1.0))) * 14) + 0.35 * np.exp(-np.abs(np.sin(np.pi * (field * 3.0 - yy * 2.0))) * 26)
cloud = pnoise(N, 4, 4, seed=34)
alb = np.array([0.93, 0.92, 0.89], np.float32) * (0.95 + 0.06 * cloud[..., None]) - vein[..., None] * np.array([0.38, 0.38, 0.36]) + (fine[..., None] - 0.5) * 0.02
save('marble', alb, normal_from_height(fine * 0.3 + vein * 0.05, 0.6), 0.12 + 0.06 * fine + vein * 0.08)

# ── Gilding: burnished gold leaf with fine wear (frames, capitals, cornice), 1024 px ─────────────────
N = 1024; w1 = pnoise(N, 10, 4, seed=41); w2 = pnoise(N, 90, 2, seed=42)
alb = np.array([0.98, 0.76, 0.40], np.float32) * (0.85 + 0.2 * w1[..., None]) - (w2[..., None] > 0.82) * np.array([0.35, 0.3, 0.2])
save('gilt', alb, normal_from_height(w2 * 0.5 + w1 * 0.2, 1.5), 0.22 + 0.25 * w1 + (w2 > 0.82) * 0.4)
print('ok')

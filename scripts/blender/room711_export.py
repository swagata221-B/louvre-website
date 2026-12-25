import numpy as np, sys, os, cv2
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
names = {'floor': 'floor', 'wall_back': 'back', 'wall_front': 'front', 'wall_left': 'left', 'wall_right': 'right'}
arrs = {n: np.load(f'{src}/{n}.npy') for n in names}
ref = max(np.percentile(a, 99.8) for a in arrs.values())
for n, a in arrs.items():
    a = cv2.GaussianBlur(a, (0, 0), 1.6)            # remove sampling noise; the light is soft anyway
    v = np.clip(a / ref, 0, 1) ** (1 / 2.2)
    Image.fromarray((v[::-1] * 255 + 0.5).astype(np.uint8)).save(f'{dst}/lm-{names[n]}.webp', quality=82, method=6)
print('exposure reference', round(float(ref), 3))

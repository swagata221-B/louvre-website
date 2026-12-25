import numpy as np, cv2, json, sys, os
src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
lay = json.load(open(f'{src}/layout.json')); lay['lightmaps'] = {}
for fam in ['floor', 'walls', 'vault', 'stone']:
    a = np.load(f'{src}/lm_{fam}.npy')
    used = a.max(2) > 1e-4
    ref = float(np.percentile(a[used], 99.6))
    # Fill unused atlas space with neighbouring colour so mipmaps do not bleed black into islands.
    a8 = (np.clip(a / ref, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
    mask = (~used).astype(np.uint8) * 255
    a8 = cv2.inpaint(a8, mask, 3, cv2.INPAINT_TELEA) if fam != 'floor' else a8
    a8 = cv2.GaussianBlur(a8, (0, 0), 1.0)
    cv2.imwrite(f'{dst}/lm-{fam}.webp', cv2.cvtColor(a8[::-1], cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 86])
    lay['lightmaps'][fam] = round(ref, 4)
json.dump(lay, open(f'{dst}/galerie.json', 'w'), indent=1)
print(lay['lightmaps'])

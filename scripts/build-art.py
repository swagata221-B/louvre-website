# Rebuilds the game's optimized highlight artwork and photos from assets-source/images.
# The real collection paintings are built by scripts/build-collection.py.
# Usage: python scripts/build-art.py   (requires Pillow)
import json, sys
from PIL import Image
import pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = str(ROOT / 'assets-source' / 'images')
REPO = str(ROOT)
OUT = REPO + '/public/artwork'
import os
os.makedirs(REPO + '/public/images', exist_ok=True)
def save(img, path, longest, q=86):
    img = img.convert('RGB')
    w, h = img.size
    s = min(1, longest / max(w, h))
    if s < 1: img = img.resize((round(w * s), round(h * s)), Image.LANCZOS)
    img.save(path, 'JPEG', quality=q, optimize=True, progressive=True)
    return img.size
sizes = {}
for hid in ['liberty', 'medusa', 'coronation', 'lacemaker', 'money-changer', 'francois', 'bather', 'clubfoot', 'conversation', 'medici-cycle']:
    sizes[hid] = save(Image.open(f'{SRC}/{hid}.jpg'), f'{OUT}/{hid}.jpg', 2048)
save(Image.open(f'{SRC}/louvre-photo.jpg'), f'{REPO}/public/images/louvre-hero.jpg', 2560, 84)
save(Image.open(f'{SRC}/louvre-courtyard.jpg'), f'{REPO}/public/images/louvre-courtyard.jpg', 2560, 84)
print(sizes)

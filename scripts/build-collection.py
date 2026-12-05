# Build collection atlases + collection.json from downloaded thumbnails.
# Source: Wikidata (Louvre ARK IDs P9394, location P276, size P2048/P2049) and Wikimedia Commons images.
# usage: python3 -I scripts/build-collection.py assets-source/collection assets-source/collection/picks.json assets-source/collection/rooms.json public/artwork/collection src/louvre/collection.json
import json, os, re, sys
from PIL import Image
imgdir, collp, roomsp, outpub, outjson = sys.argv[1:6]
rooms = {r['id']: r for r in json.load(open(roomsp))}
d = json.load(open(collp))
BAD = re.compile(r'stamnos|chalice|calice|st[eè]le|view of the former|ancienne salle|coffin|triptych', re.I)
CEIL = re.compile(r'plafond|ceiling|soffitto', re.I)
CEIL_ROOMS = {'apollo', 'greekVases', 'roman'}
def title_of(p):
    t = p.get('label') or ''
    if t: return t
    t = os.path.splitext(p['img'])[0]
    t = re.split(r' - (?:Musée du Louvre|Louvre)| \(Louvre| Louvre ', t)[0]
    parts = [x.strip() for x in re.split(r' [-–] ', t) if x.strip()]
    return parts[1] if len(parts) > 1 and len(parts[0].split()) <= 4 and not any(ch.isdigit() for ch in parts[0]) else parts[0]
def artist_of(p, title):
    if p.get('creator'): return p['creator']
    t = os.path.splitext(p['img'])[0]
    parts = [x.strip() for x in re.split(r' [-–] ', t) if x.strip()]
    if len(parts) > 1 and parts[1] != title and parts[0] != title: return None
    if len(parts) > 1 and parts[1] == title and len(parts[0].split()) <= 4: return parts[0]
    return None
works = []
for p in d:
    f = os.path.join(imgdir, f"{p['ark']}.jpg")
    if not os.path.exists(f): continue
    w, h = p.get('w'), p.get('h')
    if (w and w < 0.15) or (h and h < 0.12): continue
    if BAD.search(p.get('label') or '') or BAD.search(p['img']): continue
    try: im = Image.open(f).convert('RGB')
    except Exception: continue
    title = title_of(p)
    coll = rooms[p['room']]['collection']
    ceiling = bool(CEIL.search(p['img']) or CEIL.search(title)) or (coll in CEIL_ROOMS and (w or 0) * (h or 0) > 6)
    year = p.get('year')
    if year and re.match(r'^-?\d+$', year): year = (year.lstrip('-0') + ' BC') if year.startswith('-') else year.lstrip('0')
    works.append(dict(src=p['img'], ark=p['ark'], title=title, artist=artist_of(p, title), year=year, room=p['room'], w=w, h=h, ceiling=ceiling, im=im))
# card images
os.makedirs(outpub, exist_ok=True)
for wk in works:
    im = wk['im'].copy(); im.thumbnail((768, 768))
    im.save(os.path.join(outpub, wk['ark'] + '.jpg'), quality=84, optimize=True, progressive=True)
# atlases: 4096 sheets, rows of 512 high
S, RH = 4096, 512
sheets, sx, sy, cur = [], 0, 0, None
def new_sheet():
    global cur, sx, sy
    cur = Image.new('RGB', (S, S), (40, 32, 24)); sheets.append(cur); sx = sy = 0
new_sheet()
for wk in sorted(works, key=lambda w: w['im'].height / w['im'].width):
    im = wk['im']; a = im.width / im.height
    cw = max(64, min(S, round(RH * a)))
    if sx + cw > S: sx = 0; sy += RH
    if sy + RH > S: new_sheet()
    cell = im.resize((cw, RH), Image.LANCZOS)
    cur.paste(cell, (sx, sy))
    pad = 2
    wk.update(atlas=len(sheets) - 1, u0=(sx + pad) / S, u1=(sx + cw - pad) / S, v1=1 - (sy + pad) / S, v0=1 - (sy + RH - pad) / S, a=round(a, 4))
    sx += cw
for i, sh in enumerate(sheets):
    sh.save(os.path.join(outpub, f'atlas-{i}.jpg'), quality=86, optimize=True, progressive=True)
    sh.resize((2048, 2048), Image.LANCZOS).save(os.path.join(outpub, f'atlas-{i}-2k.jpg'), quality=84, optimize=True, progressive=True)
json.dump([{'ark': w['ark'], 'title': w['title'], 'commons': 'https://commons.wikimedia.org/wiki/File:' + w['src'].replace(' ', '_')} for w in works], open(os.path.join(outpub, 'sources.json'), 'w'), ensure_ascii=False, indent=0)
for wk in works:
    del wk['im']; del wk['src']
    for k in ('u0', 'u1', 'v0', 'v1'): wk[k] = round(wk[k], 5)
    if wk['artist'] is None: del wk['artist']
    if not wk['year']: wk.pop('year', None)
json.dump({'works': works}, open(outjson, 'w'), ensure_ascii=False, indent=0)
print(len(works), 'works,', len(sheets), 'sheets,', sum(w['ceiling'] for w in works), 'ceiling')

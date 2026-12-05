"""Step 1 (slow): for every piece kept in allow.txt, the person matte and the garment mask of its photo -> seg/<key>.npz"""
import sys, json, os, numpy as np
from PIL import Image
from rembg import new_session, remove
SRC, OUT = sys.argv[1], sys.argv[2]; SH, NSH = int(sys.argv[3]), int(sys.argv[4])
os.makedirs(OUT, exist_ok=True)
cat = {p['id']: p for p in json.load(open(f'{SRC}/catalog.json'))['products']}
UPPER = {'sweatshirts', 'knitwear', 'hoodies', 'jackets', 'shirts', 'tshirts'}
keys = [l.strip() for l in open('allow.txt') if l.strip() and not l.startswith('#')][SH::NSH]
cs = new_session('u2net_cloth_seg'); ps = new_session('isnet-general-use')
for k in keys:
    if os.path.exists(f'{OUT}/{k}.npz'): continue
    pid = k.split('__')[0]; part = 0 if cat[pid]['category'] in UPPER else 1
    im = Image.open(f'{SRC}/{k}.jpg').convert('RGB'); im.thumbnail((1000, 1400)); w, h = im.size
    cm = np.asarray(remove(im, session=cs, only_mask=True).convert('L'))[h * part:h * (part + 1)]
    pm = np.asarray(remove(im, session=ps, only_mask=True).convert('L'))
    np.savez_compressed(f'{OUT}/{k}.npz', im=np.asarray(im), cm=cm, pm=pm, part=part)
    print(k, flush=True)

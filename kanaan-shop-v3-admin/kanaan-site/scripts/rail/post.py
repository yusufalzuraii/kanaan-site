"""Step 2 (quick): from seg/<key>.npz to the rail's files.
   front  <key>.webp    the garment alone: outline smoothed (no ragged cuff where a hand was), small holes mended,
                        a little shade toward its edges so it reads as round, not as a sticker
   back   <key>.b.webp  the inside/back of the garment in its own colour, darker: it shows through the neck (or
                        above the waistband) and gives the piece its thickness when it turns
   rail.json            sizes, and where each piece hangs from"""
import json, glob, os, sys, numpy as np, cv2
from PIL import Image
OUT = sys.argv[1]; MADE = sys.argv[2] if len(sys.argv) > 2 else ''; ONLY = sys.argv[3:] 
os.makedirs(OUT, exist_ok=True)
cat = {p['id']: p for p in json.load(open('rail-photos/catalog.json'))['products']}
allow = [l.strip() for l in open('allow.txt') if l.strip() and not l.startswith('#')]
if not ONLY:
    for f in glob.glob(f'{OUT}/*.webp'): os.remove(f)
E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
def sstep(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

def make(k):
    z = np.load(f'seg/{k}.npz'); im = z['im'].astype(np.float32); part = int(z['part'])
    cm = z['cm'].astype(np.float32) / 255; pm = z['pm'].astype(np.float32) / 255; h, w = cm.shape
    hard = (cm > 0.5).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(hard, 8)
    hard = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    # mend: holes fully inside the garment (a button gap, a speck the model missed)
    ff = hard.copy(); mask = np.zeros((h + 2, w + 2), np.uint8); cv2.floodFill(ff, mask, (0, 0), 1)
    if ff[0, 0] == 1 and hard[0, 0] == 0:
        holes = (ff == 0).astype(np.uint8)
    else: holes = np.zeros_like(hard)
    nh, hl, hs, _ = cv2.connectedComponentsWithStats(holes, 8)
    fill = np.zeros_like(hard)
    for i in range(1, nh):
        if hs[i, cv2.CC_STAT_AREA] < 0.012 * hard.sum(): fill[hl == i] = 1
    hard = np.maximum(hard, fill)
    # the outline, smoothed: a wide blur and a threshold rounds off the ragged ends (cuffs, hem, neck)
    sm = cv2.GaussianBlur(hard.astype(np.float32), (0, 0), 6.5)
    smooth = (sm > 0.5).astype(np.uint8)
    smooth = cv2.morphologyEx(smooth, cv2.MORPH_OPEN, E(13))
    n, lab, st, _ = cv2.connectedComponentsWithStats(smooth, 8)
    smooth = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    soft = cv2.GaussianBlur(smooth.astype(np.float32), (0, 0), 1.6)
    soft = sstep((soft - 0.3) / 0.4)
    # against the background the edge is the person matte's (finer); pulled in a hair so no light rim comes along
    pmc = sstep((cv2.GaussianBlur(pm, (0, 0), 0.8) - 0.45) / 0.4)
    a = soft * pmc
    solid = (a > 0.5).astype(np.uint8)
    # colour for the mended holes and the smoothed-in slivers: carried in from the cloth next to them
    need = ((solid == 1) & ((cm < 0.35) | (fill == 1))).astype(np.uint8)
    need = cv2.dilate(need, E(5))
    rgb = im.astype(np.uint8)
    if need.sum() and need.sum() < 0.06 * solid.sum():
        rgb = cv2.inpaint(rgb, need, 6, cv2.INPAINT_TELEA)
    rgb = rgb.astype(np.float32)
    # a little shade toward the outline: the piece reads as round
    dist = cv2.distanceTransform(solid, cv2.DIST_L2, 5)
    shade = 1 - 0.07 * (1 - sstep(dist / (0.045 * w + 8)))
    rgb *= shade[..., None]
    ys, xs = np.where(solid > 0); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    # the back: the same outline with the neck closed over (tops), in the garment's own colour, darker
    back = solid.copy()
    gh, gw = y1 - y0, x1 - x0
    if part == 0:
        band = back[y0:y0 + int(gh * 0.2)]
        kx, ky = int(gw * 0.26) | 1, int(gh * 0.1) | 1
        closed = cv2.morphologyEx(cv2.copyMakeBorder(band, ky, ky, kx, kx, cv2.BORDER_CONSTANT, value=0), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kx, ky)))[ky:-ky, kx:-kx]
        back[y0:y0 + int(gh * 0.2)] = np.maximum(band, closed)
    back = cv2.dilate(back, E(3))
    col = np.median(im[solid > 0], axis=0)
    yy = np.linspace(0, 1, h)[:, None, None]
    brgb = np.ones((h, w, 3), np.float32) * col * (0.42 + 0.16 * yy)
    ba = cv2.GaussianBlur(back.astype(np.float32), (0, 0), 1.4)
    pad = 8
    X0, X1, Y0, Y1 = max(0, x0 - pad), min(w, x1 + pad), max(0, y0 - pad), min(h, y1 + pad)
    front = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)[Y0:Y1, X0:X1], 'RGBA')
    backi = Image.fromarray(np.dstack([np.clip(brgb, 0, 255), ba * 255]).astype(np.uint8)[Y0:Y1, X0:X1], 'RGBA')
    lim = (540, 560) if part == 0 else (400, 700)
    front.thumbnail(lim, Image.LANCZOS); backi = backi.resize((front.width // 2, front.height // 2), Image.LANCZOS)
    al = np.asarray(front)[..., 3] > 128; H, W = al.shape
    if part == 0:
        ys2, xs2 = np.where(al[: max(3, int(H * 0.05))]); nx = float(xs2.mean()) / W; wl = wr = nx
    else:
        ys2, xs2 = np.where(al[int(H * 0.012): max(4, int(H * 0.045))]); wl, wr = float(xs2.min()) / W, float(xs2.max()) / W; nx = (wl + wr) / 2
    # the piece's shape for the 3D rail: how far each point stands out (front), the back's outline and its depth.
    # A garment is drawn as a filled, rounded body: full depth a little way in from the outline, round at the edge,
    # with the photo's own folds pressed lightly into it.
    def puff(msk, R):
        dd = cv2.distanceTransform(msk, cv2.DIST_L2, 5); t = np.clip(dd / R, 0, 1)
        return cv2.GaussianBlur(np.sqrt(1 - (1 - t) ** 2).astype(np.float32), (0, 0), 2.0)
    R0 = 0.11 * gw + 6
    lum = cv2.cvtColor(np.clip(im, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
    folds = cv2.GaussianBlur(lum, (0, 0), 3) - cv2.GaussianBlur(lum, (0, 0), 14)
    fd = np.clip(puff(solid, R0) * (0.9 + np.clip(folds * 0.8, -0.035, 0.035)), 0, 1) * (solid > 0)
    bd = puff(back, R0) * 0.75
    dm = np.dstack([fd * 255, ba * 255, bd * 255]).astype(np.uint8)[Y0:Y1, X0:X1]
    dimg = Image.fromarray(dm, 'RGB').resize((front.width // 3, front.height // 3), Image.LANCZOS)
    dimg.save(f'{OUT}/{k}.d.webp', 'WEBP', lossless=True, method=6)
    front.save(f'{OUT}/{k}.webp', 'WEBP', quality=84, method=6, alpha_quality=90)
    backi.save(f'{OUT}/{k}.b.webp', 'WEBP', quality=60, method=6, alpha_quality=70)
    return part, {'color': k.split('__')[1], 'file': f'{k}.webp', 'back': f'{k}.b.webp', 'depth': f'{k}.d.webp', 'col': [int(c) for c in col], 'w': W, 'h': H, 'nx': round(nx, 4), 'wl': round(wl, 4), 'wr': round(wr, 4)}

pieces = {}
for k in allow:
    if ONLY and k not in ONLY: continue
    if not os.path.exists(f'seg/{k}.npz'): print('no seg', k); continue
    part, cut = make(k)
    pieces.setdefault(k.split('__')[0], {'id': k.split('__')[0], 'part': part, 'cuts': []})['cuts'].append(cut)
if not ONLY:
    out = sorted(pieces.values(), key=lambda p: -(cat[p['id']].get('createdAt') or 0))
    json.dump({'made': MADE, 'pieces': out}, open(f'{OUT}/rail.json', 'w'), separators=(',', ':'))
    print(len(out), 'pieces', sum(len(p['cuts']) for p in out), 'cuts', sum(os.path.getsize(f) for f in glob.glob(f'{OUT}/*.webp')) // 1024, 'KB')

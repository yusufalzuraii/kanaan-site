import numpy as np, json
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
SRC = "src/assets/logo-compact.webp"  # run from the site folder: python3 scripts/festive/snow.py → logo-snow.webp (move it to src/assets), geo.json
S = 3; PAD = 16                               # work at 3x; 16 px of sky above the letters (in logo px)
im = Image.open(SRC).convert("RGBA"); W, H = im.size
a = np.array(im.resize((W * S, H * S), Image.LANCZOS))[..., 3] > 110
h, w = a.shape
# the K's dot: the small round blob near the top left
lab, n = ndi.label(a); dot = None
for i in range(1, n + 1):
    ys, xs = np.where(lab == i)
    if xs.size < (30 * S) ** 2 and xs.mean() < w * 0.2 and ys.mean() < h * 0.4:
        dot = (xs.mean() / S, ys.mean() / S, (np.sqrt(xs.size / np.pi)) / S)
# what the sky sees: the first ink from the top in each column
top = np.full(w, -1); 
for x in range(w):
    c = np.flatnonzero(a[:, x])
    if c.size: top[x] = c[0]
has = top >= 0
ts = ndi.gaussian_filter1d(np.where(has, top, h).astype(float), 2.0 * S)
slope = np.abs(np.gradient(ts))
rng = np.random.default_rng(7)
wob = ndi.gaussian_filter1d(rng.normal(size=w), 9 * S); wob = wob / np.abs(wob).max()
depth = (14 + 4.5 * wob) * S / (1 + (slope * 1.15) ** 2)      # thick on the round tops, thin on the steep legs
puff = (4.2 + 1.4 * wob) * S / (1 + (slope * 1.6) ** 2)        # how far it stands above the letter
snow = np.zeros((h + PAD * S, w), np.float32)
for x in range(w):
    if not has[x] or depth[x] < 4.5 * S: continue
    y0 = top[x] + PAD * S
    snow[int(y0 - puff[x]): int(y0 + depth[x]), x] = 1
# only on the letters (and the puff above them), then soften into drifts
ink = np.zeros_like(snow); ink[PAD * S:, :] = a
above = ndi.binary_dilation(ink > 0, structure=np.ones((int(7 * S), 1)), origin=(int(3 * S), 0))
snow *= ((ink > 0) | above)
snow = ndi.gaussian_filter(snow, 1.5 * S) > 0.5
snow = ndi.binary_opening(snow, iterations=S)
l2, n2 = ndi.label(snow)
for i in range(1, n2 + 1):
    if (l2 == i).sum() < (9 * S) ** 2: snow[l2 == i] = False
sn = snow.astype(np.float32)
edge_low = np.clip(sn - np.roll(sn, -int(1.4 * S), axis=0), 0, 1)       # the snow's lower lip: a cool shadow
edge_low = ndi.gaussian_filter(edge_low, 0.7 * S)
shade = ndi.gaussian_filter(sn, 2.2 * S)
rgb = np.zeros(snow.shape + (4,), np.float32)
base = np.array([255, 255, 255.]); lip = np.array([186, 205, 228.])
t = np.clip(edge_low * 1.25, 0, 1)[..., None]
rgb[..., :3] = base * (1 - t) + lip * t
rgb[..., 3] = ndi.gaussian_filter(sn, 0.45 * S) * 255
out = Image.fromarray(rgb.clip(0, 255).astype(np.uint8), "RGBA").resize((W * 2, (H + PAD) * 2), Image.LANCZOS)
out.save("logo-snow.webp", quality=90, method=6); out.save("logo-snow.png")
# where a garland can hang: the letters' highest points
peaks = []
tl = np.where(has, ts, 1e9)
for x in range(2 * S, w - 2 * S):
    if has[x] and tl[x] <= tl[max(0, x - 12 * S): x + 12 * S + 1].min() + 1e-6 and tl[x] < 0.2 * h:
        if not peaks or x / S - peaks[-1][0] > 14: peaks.append((round(x / S, 1), round(tl[x] / S, 1)))
json.dump({"w": W, "h": H, "pad": PAD, "dot": [round(v, 1) for v in dot], "peaks": peaks}, open("geo.json", "w"))
print(open("geo.json").read(), out.size)
import os; print(os.path.getsize("logo-snow.webp"))

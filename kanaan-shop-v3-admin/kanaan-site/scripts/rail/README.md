# The rail's cut-outs (homepage, "On the rail")

The pieces on the homepage's rail are cut out of their own photos. Only pieces whose photo cuts out cleanly hang
there (no hand over the garment, nothing cut by the photo's edge); the list is `allow.txt`, chosen by eye.

To hang new pieces:
1. GitHub → Actions → "Rail photos" → Run. It puts the live shop's photos under Releases ("rail-photos").
2. Unpack it as `rail-photos/` next to these scripts (`pip install rembg onnxruntime opencv-python-headless pillow`).
3. Add the new `id__colour` keys to `allow.txt` (look at each cut-out first), then
   `python3 seg.py rail-photos seg 0 1` (slow: two models per photo) and
   `python3 post.py ../../public/rail <date>` (quick: smooths the outline, mends small holes, shades, makes the back).
4. Commit `public/rail/`.

`public/rail/rail.json` lists every cut-out; the site hangs the newest 14 that the live catalogue still sells.

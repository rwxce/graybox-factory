"""The drawing of the hand ends at the cuff. This carries the sleeve on, down and to the right, so the arm always comes from outside the eye.   python3 tools/sleeve.py in.png out.png"""
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); key = im.getpixel((6, 6))
X, Y, R, END = 24, 96, 660, 966  # the hand on the sheet, and the row where the sleeve is cut
MORE, LEAN, BAND = 1100, .42, 70  # how far it goes on, how much to the right, how many rows of cloth are repeated
out = Image.new('RGB', (R - X + int(MORE * LEAN) + 4, END - Y + MORE), key); out.paste(im.crop((X, Y, R, END)), (0, 0))
cloth = im.crop((505, END - BAND, 648, END)).resize((R - 2 - 388, BAND)); wide = cloth.width
for y in range(BAND):  # rim light on the left, shade on the right, as on the hand
    for x in range(wide):
        k = x / wide; f = 1.0 - .38 * k; glow = max(0, 1 - x / 13); p = cloth.getpixel((x, y))
        cloth.putpixel((x, y), tuple(int(v * f * (1 - glow * .75) + w * glow * .75) for v, w in zip(p, (226, 146, 62))))
for i in range(MORE):
    j = i % (2 * BAND); j = 2 * BAND - 1 - j if j >= BAND else j
    out.paste(cloth.crop((0, BAND - 1 - j, wide, BAND - j)), (388 - X + int(i * LEAN), END - Y + i))
for i in range(64):  # and the seam is brushed away
    for x in range(388, R - 2):
        y = END - 1 - i; a = im.getpixel((x, y))
        if a[2] - a[0] > 60: continue
        c = cloth.getpixel((x - 388, i)); k = 1 - i / 64; out.putpixel((x - X, y - Y), tuple(int(v * (1 - k) + w * k) for v, w in zip(a, c)))
out.save(sys.argv[2])

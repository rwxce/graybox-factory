# Red belongs to Iria, and to Nil: the red on Mother Oda's braid and Corb's scarf turns teal.   python3 tools/recolour.py in.png out.png
import sys, numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert("RGB"); a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
top = float(sys.argv[3]) if len(sys.argv) > 3 else 0.4  # nothing above this share of the height: lips and skin stay
red = (r - g > 34) & (np.abs(g - b) < 26) & (r > 1.75 * g) & (np.arange(a.shape[0])[:, None] > a.shape[0] * top)
m = Image.fromarray((red * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.0)); k = np.asarray(m).astype(float)[..., None] / 255
v = r[..., None] / 163.0; teal = np.array([0x3d, 0x6f, 0x78]) * np.clip(v, 0, 1.6)
Image.fromarray(np.clip(a * (1 - k) + teal * k, 0, 255).astype("uint8")).save(sys.argv[2])

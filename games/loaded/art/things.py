"""Your hand (2 x 2), prizes and clothes (4 x 3), the story and the ending (2 x 2) and the icon: from raw/ to what the game loads.  python3 art/things.py"""
from pathlib import Path
import numpy as np
from PIL import Image
HERE = Path(__file__).parent; RAW = HERE / 'raw'; OUT = HERE.parent / 'src/assets'
src = (HERE / 'rivals.py').read_text().split('def eyes(')[0]
ns = {'__file__': str(HERE / 'rivals.py')}; exec(compile(src, 'rivals.py', 'exec'), ns); cut = ns['cut']
def sheet(name, cols, rows, size, out, q=88):
    a = cut(Image.open(RAW / f'{name}-1.png')); H, W = a.shape[:2]; page = Image.new('RGBA', (cols * size[0], rows * size[1]))
    for i in range(cols * rows):
        r, c = divmod(i, cols); cell = a[r * H // rows:(r + 1) * H // rows, c * W // cols:(c + 1) * W // cols]; ys, xs = np.where(cell[..., 3] > 40); im = Image.fromarray(cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1]); k = min((size[0] - 12) / im.width, (size[1] - 12) / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        page.alpha_composite(im, (c * size[0] + (size[0] - im.width) // 2, r * size[1] + (size[1] - im.height) // 2 if name == 'things' else r * size[1] + size[1] - im.height))
    page.save(OUT / out, quality=q, method=6); print(out, page.size, (OUT / out).stat().st_size // 1024, 'KB')
sheet('hand', 2, 2, (320, 360), 'hand.webp'); sheet('things', 4, 3, (200, 200), 'things.webp')
for n in ('story', 'finale'):
    if (RAW / f'{n}-1.png').exists(): Image.open(RAW / f'{n}-1.png').convert('RGB').resize((1536, 1024), Image.LANCZOS).save(OUT / f'{n}.webp', quality=82, method=6); print(n, (OUT / f'{n}.webp').stat().st_size // 1024, 'KB')
(HERE.parent / 'public').mkdir(exist_ok=True); Image.open(RAW / 'icon-1.png').convert('RGB').resize((1024, 1024)).save(HERE.parent / 'public/icon.png', optimize=True)

# Left to draw

Every picture has been drawn once; nothing in the game is a stand-in. If there is quota to spare, in this order
(`./draw.sh <name> <take>`, set the take in `TAKE` in `build.py`, run `python3 build.py`):

1. `pickups` take 2: the weapon bundle is hard to read at 16 px.
2. `icons` take 2: `rescue` (rope knot) is hard to read at 24 px.
3. 16x16 tiles drawn as tiles: `tiles.png` is cut from the 128x128 textures and repeats visibly. Only needed if the view does not use `ground.* path.* walltop.* wallfront.*`. No prompt yet.

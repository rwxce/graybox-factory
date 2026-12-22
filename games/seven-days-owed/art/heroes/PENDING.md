# Still to draw

Codex answered 429 (usage limit, workspace spend cap) on 2026-12-22 at 10:04 UTC. When it is back, from this folder, one at a time, then `python3 build.py`, which takes the new pictures by itself:

1. `./draw.sh p-death 1` · stand-in: cut from the title picture
2. `./draw.sh p-classes 1` · stand-in: the sprites at double size
3. `./draw.sh p-living 1` (smith, captive) · stand-in: simple shapes drawn in build.py
4. `./draw.sh i-chain 1` · stand-in: drawn in build.py; the first picture did not look like a chain
5. Optional: `./draw.sh w-axes 3`, for forge 3 only (it reads as a cross). To keep the other cells, add `('w-axes', 0): 2`, and the same for 1, 2 and 4, to `CELL_TAKE` in build.py

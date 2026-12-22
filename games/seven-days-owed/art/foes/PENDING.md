# Monsters still worth a redraw

Every monster has a usable sheet; nothing here blocks the game. Prompts are ready. Draw with `./draw.sh <id> 2`, set the take to 2 in `build.py`, run `python3 build.py`, look at `check/contact.png`.

| Order | Piece | Why | Prompt |
|---|---|---|---|
| 1 | cultist | The blow is too wide for the 64 px cell, so that frame is 10% smaller and its flash is trimmed: he visibly shrinks when he casts. In the hurt frame the staff changes sides. | `prompts/cultist.txt` (asks for a narrower blow) |
| 2 | stalker | The lunge is 10% smaller for the same reason. The body is dark and was brightened by the build. | `prompts/stalker.txt` (asks for a shorter lunge) |

After a redraw, remove the cultist's `flash` option in `build.py`, and lower `light` if the new picture is bright enough.

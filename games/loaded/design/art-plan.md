# Art plan

Sizes are CSS pixels on a 390 x 844 phone; pictures are kept at up to 3x. Order of makers: code, CC0 pack, Blender, Codex. All lettering is code.

| Piece | For | On screen | Frames | Transparent | Maker | Calls |
|---|---|---|---|---|---|---|
| Style picture | decides the look; does not ship | - | 1 | no | Codex, default model | **1 (done)** |
| Rival bodies, 7 | the person across the table, arms on it | 390 x 330 | 1 each | yes, flat key colour | Codex, Astra | **7**, one each: at 3x a body needs the whole picture |
| Rival heads, 7 sheets | the expressions, laid over the body so the head can turn, nod and lean | 150 x 170 | 6 each: watching, turned away (mirrored for the other side), suspicious, laughing, sly, shocked. Eyes drawn blank: the pupils are code, so they can look at any die | yes | Codex, Astra, from the body with `-i` | **7**, one sheet of 3 x 2 each, 512 px a cell |
| Your hand | tipping, holding the sleeve, open on the table, over the mouth | 130 x 170 | 4 | yes | Codex, Astra | **1**, sheet of 2 x 2 |
| Prizes and clothes | 7 prizes, 5 clothes on hooks | 64-90 | 12 | yes | Codex, Astra | **1**, sheet of 4 x 3; still legible at that size |
| Icon | 1024 px | 60 and up | 1 | no | Codex, default model | **1** |
| Dice, all cuts, pips, lead, parts | the star | 56-64 at the table, 220 in the workshop | live 3D | - | code: real geometry, pips as dents, procedural bone | 0 |
| Table, mat, lamp, matches, vice, candle | the place | - | live 3D | - | code; wood and leather from Poly Haven (CC0) | 0 |
| Shelf, jars, cellar | the depth behind | blurred | live 3D | - | code; Blender script if the lathe shapes look poor | 0 |
| Dust, sparks, shadow, grade, suspicion light | effects | - | - | - | code, shaders | 0 |
| Logo, buttons, bar, eyebrow, sense icons | interface | 44 and up | - | - | SVG and CSS | 0 |
| Title | seven silhouettes in the dark | - | live | - | code, cut from the rivals already drawn | 0 |

## Estimate

**18 calls in the list + 5 in reserve = 23** (1 already used).

- Why 5: on the last game about 12 of 81 were repeated (15%), which gives 3 here. Two more because heads laid over a separate body are new to us, and the first rival will probably need a second round.
- The last game emptied the 5-hour quota at 81 calls. 23 is a bit over a quarter of that, and is spread over the build.

## Order

1. Nothing until the grey boxes are fun and sizes, camera, anchor and key colour are fixed in the game.
2. **Sample: Dolores**, body then heads, in the running game at real size with the real lamp. Fix the prompt.
3. The other six, two calls at a time at most. Grandma last, with everything learnt.
4. Hand, prizes, icon.

If heads over bodies fail twice on Dolores: change to whole figures, 6 poses on 2 sheets, which is the same number of calls at a lower resolution, with the head zone enlarged in shadow.

## In every prompt

Use the image tool, not code · `refs/style.png` with `-i` · size on screen and what must read there · exact grid with wide margins · palette in hex · flat key colour `#00c2ff` (in none of our pieces) · light from the lower left · same head size and eye line in every cell · no text, shadows on the background, scenery, extra hands or repeated parts · no blood, clean clothes, buttoned collar.


## Added on the way (2026-12-23)

The plan was 18 drawings and 5 calls for repeats. Nothing needed repeating, so 4 of those 5 went to what the first complete build showed: everything between tables was flat cartoon drawn in code, and beside the painted rivals it looked like another game.

| Piece | Why it was added | Calls |
|---|---|---|
| Story, 4 pictures on a sheet | the first ten seconds of the game | 1 |
| Finale, 4 pictures on a sheet | the last joke deserves the same Grandma | 1 |
| Hero in six states of undress | after the painted story, the man on the stairs was someone else | 1 |
| Stairwell wall | the painted man needs a painted place; the steps are code with the table's wood | 1 |

The title stays without a drawing: instead of seven silhouettes, one rival at a time sits in the dark and only the eyes are clear, so that the last one stays a secret. Total: **22 of 23**.

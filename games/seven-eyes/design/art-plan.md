# Art plan

Codex makes only faces and key art. Rooms, bodies, light, text and effects are code.

## How many children come out of few drawings
- **One bust per child, drawn with a blank face**: hair, ears, nose, skin, clothes, but no eyes, brows or mouth.
- **One shared set of eyes, brows and mouths** in the same paint, placed by code. 6 eyes x 5 brows x 10 mouths, pupils that move on their own, plus sweat, blush and béchamel in code. Every child gets all expressions and can change halfway through a word.
- **The small puppet in the scene is the same head**, scaled down, on a jointed paper body drawn by code (SVG with paper grain): jumper, trousers, pyjamas, coat, in each child's colours. So the figure in the scene is always the one in front of you.

## Every piece

Sizes are CSS pixels, phone / computer; files are drawn at up to three times that.

| Piece | For | On screen | Frames | Transp. | Maker | Call |
|---|---|---|---|---|---|---|
| Style picture | the target | - | 1 | no | Codex default | 1 |
| Martina, blank face (**sample**) | cases 1, 9 | 230 / 420 tall; 50 in the scene | 1 front | yes | Codex Astra | 2 |
| Eyes, brows, mouths | every face | eye 34 / 60, mouth 60 / 110 | any | yes | drawn by code after the sample: they move better and match the paint | - |
| Pol + Nil | 2, 3, 6, 8, 13 | same as Martina | 1 each | yes | Codex Astra | 4 |
| Queralt + Jan | 5, 6, 11, 12 | same | 1 each | yes | Codex Astra | 5 |
| Twin (the other one mirrored and recoloured by code) + Aina | 4, 7, 10 | same | 1 each | yes | Codex Astra | 6 |
| Grandma Remei + the Kings' page | 6, reprimands | same | 1 each | yes | Codex Astra | 7 |
| Melcior, Gaspar, Baltasar | last case | 200 / 360 | 1 each | yes | Codex Astra | 8 |
| Botifarra the cat: sit, two steps without and two with the sausage scarf, reach, inside the fridge, leap, sit proud, sit staring, asleep twice | 1, 2 | 95-190 / 160-190 | 12 | yes | Codex Astra | 12 |
| Tió without eyes: facing us, turned to the wall | 11 | 110 / 200 | 2 | yes | Codex Astra | 13 |
| Page, father, mother, man of the noses | 1, 4, 8, 10, reprimands | as the children | 1 each | yes | Codex Astra | 9 |
| Clothes and limbs in greys, dyed by code for everybody | every puppet | 20-200 | 16 parts | yes | Codex Astra | 3 |
| En Fumera, half length in soot | title, bucket, ending | 300 / 520 | 1 | yes | Codex Astra | 10 |
| Icon | site | 1024 square | 1 | no | Codex default | 11 |
| Martí's false moustache, wig, jackets, llufa, béchamel | disguises | 20-90 | - | yes | SVG in code | - |
| Dad, sister, passers-by (seen from behind or cut by the frame) | scenes | 110 / 200 | jointed | yes | SVG in code; dad reuses the page's head shape recoloured | - |
| Bodies with joints | scenes | 110 / 200 | jointed | yes | SVG in code | - |
| Rooms: kitchen, living room with crib, bedroom, pantry, corridor, balcony, street | scenes | 340 x 215 / 800 x 520 | - | - | three.js cards, canvas paint | - |
| Food, furniture, crib figures, caganer | scenes | 18-120 | states | yes | SVG in code, on card | - |
| Finger, seven eyes on the beam, soot, levers, coal, present | play | 44-300 | code | - | SVG and shader | - |
| Wood, brick, paper grain | everywhere | tiles | - | - | code, or CC0 Poly Haven if flat | - |
| Logo, bubbles, all text | everywhere | - | - | - | code | - |

## Estimate
**11 calls planned + 7 in reserve = 18.** One is already made (the style picture, kept at the first take).
Reserve of 7, because: painted clothes for the puppets if the coded bodies look poor next to a painted head, decided on the sample (2); a blank face is an odd thing to ask for and Codex may add eyes (2); the set of parts has to match the sample's paint (1); three Kings in one picture is where likeness and dignity can go wrong (1); one free (1).
Before the slug change one call was interrupted with no picture; it is in the log and not in this count.

## Order
1. Grey boxes and case 1 with an ugly face of circles. Nothing is drawn until that is funny.
2. Lock head size, eye line, neck line and flat background colour (`#00a0ff`, a blue no costume uses).
3. Martina, processed and put in the running game at 360 px wide, with coded eyes on top.
4. Eyes, brows and mouths; look again.
5. Then two calls at a time, with the prompt corrected.
**If blank faces fail twice:** draw whole faces and cover eyes and mouth with painted paper patches, which suits the paper theatre.

## What changed while building (17 calls used, 1 left)
- The sheet of eyes and mouths became code; its call went to painted **clothes and limbs**, because coded bodies looked poor beside a painted head.
- The man of the noses went with the grown-ups (call 9), as father and mother needed faces too. The cat and the Tió were first coded; painted ones came at the end, when the poses the scenes really use were known, so none was wasted.
- Two of the five left went to faults the critics named twice: the hand and eyelids, then his mouth. Three were not used.

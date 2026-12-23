# Art log

| Time (2026-12-23) | Piece | Model | Take | Image tool really used? | Result | Fault and cause |
|---|---|---|---|---|---|---|
| 11:21 | style picture of the first, rejected idea | default | 1 | no: interrupted before | no picture; 9,726 tokens used | not a drawing fault: the idea was dropped |
| 11:29 | style picture, `art/prompts/01-style.txt` | default | 1 | yes: the file came from Codex's own generated images | kept; 1672x941, 40,195 tokens, 2 minutes. Seven eyes, one of them shut, right count | none a player would notice. The armchair and the floor tiles are close to the ember red that is kept for the finger: rooms in the game use browns and greens there |
| 11:48 | Martina, blank head (**sample**), `art/prompts/02-martina.txt` | gpt-6.3-astra | 1 | yes | kept; 1254x1254, 13,966 tokens, 1 minute. Truly blank, room for the coded face, in the game it stands beside the style picture | skin a little orange: put right by code (`TINT` in `tools/key.py`), next prompts say "never orange" |
| 11:52 | clothes and limbs in greys, 16 parts, `03-clothes.txt` | gpt-6.3-astra | 1 | yes | kept; 20,054 tokens. Not in the first plan: it takes the place of the sheet of eyes and mouths, which code draws. Dyed by code for everybody | pyjama top came out checked although not asked: used as a checked shirt |
| 11:52 | Pol and Nil, `04-pol-nil.txt` | gpt-6.3-astra | 1 | yes | kept | none |
| 11:55 | Queralt and Jan, `05-queralt-jan.txt` | gpt-6.3-astra | 1 | yes | kept | none |
| 11:55 | Bruna and Biel, `06-bruna-biel.txt` | gpt-6.3-astra | 1 | yes | kept: same face, other hair | jumper redder than asked; harmless, away from the finger |
| 11:56 | Aina and Remei, `07-aina-remei.txt` | gpt-6.3-astra | 1 | yes | kept | none |
| 11:57 | the three Kings, `08-kings.txt` | gpt-6.3-astra | 1 | yes | kept | busts end in a round base instead of the edge: cropped above it |
| 11:57 | page, father, mother, man of the noses, `09-grownups.txt` | gpt-6.3-astra | 1 | yes | kept | none |
| 11:59 | en Fumera, half length, `10-fumera.txt` | gpt-6.3-astra | 1 | yes | kept; he is the title, the bucket and the ending. Seven live eyes by code on the smooth brow | bricks under his hands are redder than the palette: covered by the lintel of the title |
| 12:06 | icon, `art/prompts/11-icon.txt` | default | 1 | yes | kept; 1254x1254, scaled to 1024 in `public/icon.png`. Seven eyes counted, one astonished | none |
| 12:17 | Botifarra the cat, 12 poses in one 4x3 sheet, `art/prompts/12-cat.txt` (1536x1152; about 160-190 px on screen, 384 px cells) | gpt-6.3-astra | 1 | yes | kept; 17,454 tokens. Poses taken from the running scenes, not from the plan: walking with and without the scarf, reaching for the fridge, inside the fridge from behind, leaping, sitting, asleep | one pose twice (looking back in the fridge) is the same picture mirrored by code |
| 12:17 | the Tió, facing us and turned to the wall, `art/prompts/13-tio.txt` (two drawings, 1774x887) | gpt-6.3-astra | 1 | yes | kept; 15,166 tokens. A sheet of its own: it is half as big again as the cat. No eyes, code moves them | none |


| time | drawing | model | calls | first take | kept | fault |
|---|---|---|---|---|---|---|
| 12:35 | en Fumera's pointing hand, three states of an eyelid, a béchamel moustache, `art/prompts/14-hand.txt` (1536x1024) | gpt-6.3-astra | 1 | yes | kept. Named fault: the look critic gave the coded hand and lids 2 of 5 | the sleeve ends at the cuff: `tools/sleeve.py` carries it on with its own cloth |
| 13:13 | en Fumera's mouth, sulking and smiling, under a moustache, `art/prompts/15-mouth.txt` (1024x1024) | gpt-6.3-astra | 1 | yes | kept. Named fault: two look critics gave the coded mouth of the title as its clearest primitive shape | none |

| 13:27 | nativity figures (two shepherds in five states, washerwoman, palm), the stable standing and fallen, the wig of plaits in two states, grandma's portrait: `art/prompts/16-props.txt` | gpt-6.3-astra | 1 | yes | kept. Named fault: a look critic gave "finish 3" to the nativity, the wig and the flat portrait | none |
| 13:36 | the caganer, eyes shut and looking sideways, `art/prompts/17-caganer.txt` (1536x768) | gpt-6.3-astra | 1 | yes | kept. Named fault: once his neighbours were painted he was the simplest shape in the picture | none |

**17 calls used of 18 planned. No repeat was needed.**

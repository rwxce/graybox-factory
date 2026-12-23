"""Writes the prompts of the six rivals that follow Dolores, so that all say the same in the same order.  python3 art/prompts/make.py"""
from pathlib import Path
HERE = Path(__file__).parent
WHO = {
 'pim': dict(who='Pim, a nervous apprentice of nineteen: skinny, long thin neck, big sticking-out ears that glow in the lamp light, freckles, large front teeth, a long nose, shiny with sweat.', hat='a flat cloth cap much too big for him, slipping to one side', wear='a brown jacket two sizes too large, sleeves down to the knuckles, a thin mustard scarf round the neck', pose='shoulders hunched up, both hands lying flat and close together', wide='62%', skin='pale, sweaty',
   f=['nervous toothy half smile', 'whistling innocently, a drop of sweat', 'one eyebrow very high, biting his lip', 'laughing with all his teeth, relieved', 'guilty grin, cheeks sucked in', 'mouth wide open in a silent scream, cap jumping']),
 'odile': dict(who='Madame Odile, a fortune-teller of sixty who cannot see well: long bony face, huge hooked nose, painted beauty spot, heavy blue eyelids, big theatrical mouth.', hat='a wine-red velvet turban with a brass brooch, and thick round spectacles pushed UP onto the turban where they are of no use (never over the eyes)', wear='a fringed dark violet shawl over a mustard dress closed at the neck, big hoop earrings, a ring on every finger', pose='elbows wide, hands resting on both sides of a small crystal ball that stands on the same base line', wide='78%', skin='powdered',
   f=['grand mysterious smile', 'chin high, gazing dreamily at nothing, lips parted', 'one eyebrow raised into the turban, lips pursed', 'laughing like a singer, mouth huge', 'knowing sideways smile, chin down', 'scandalised, mouth a big O']),
 'anselm': dict(who='Brother Anselm, a monk of fifty: very long horse face, big jaw, enormous talkative mouth, red nose, round shaved crown with a ring of grey hair, large ears.', hat='no hat: the shaved crown shines in the light', wear='a rough brown habit with the hood lying down behind the neck, a cord, wooden prayer beads round one wrist (no cross, no religious symbols)', pose='hands folded together in the middle, elbows out', wide='72%', skin='ruddy',
   f=['pious sweet smile, mouth already half open to speak', 'looking up to heaven, humming', 'one eyebrow raised, lips pressed together with great effort', 'roaring with laughter', 'saintly smirk, eyebrows like a roof', 'both hands forgotten, jaw dropped to the chest']),
 'quill': dict(who='Doctor Quill, a dentist of forty-five: thin as a needle, hollow cheeks except ONE cheek that bulges as if he kept a small cube in his mouth, sharp waxed goatee, slick black hair with a centre parting, very perfect big white teeth.', hat='a round shiny dentist mirror on a leather band across the top of his forehead (never over the eyes)', wear='a spotless white dentist tunic with a high collar buttoned at the side, long thin fingers, small steel instruments in the breast pocket', pose='very upright, long hands flat, fingertips just touching', wide='66%', skin='pale and cool',
   f=['thin polite smile, mouth closed, one cheek bulging', 'looking away, chin up, pretending to think, cheek bulging', 'one eyebrow raised, lips tight, cheek bulging', 'laughing, showing two perfect rows of teeth', 'sly closed-mouth smile, the bulge now in the other cheek', 'choking, cheeks full, lips squeezed']),
 'bray': dict(who='Inspector Bray, a policeman of fifty-five off duty: square head like a block, no neck, gigantic grey walrus moustache that hides the mouth, eyebrows like two brushes, heavy eyelids, broken nose.', hat='a dark brown bowler hat pushed down hard', wear='a buttoned beige trench coat with the collar up and a dark tie (no badge, no uniform)', pose='like a wall: forearms flat, one big hand over a small closed black notebook, a pencil stub in the other', wide='84%', skin='weathered',
   f=['stern and watching, moustache straight', 'looking away, deep in thought, moustache pushed to one side', 'one brush eyebrow very high, the other low', 'laughing hard, moustache flying up, a row of teeth under it', 'pretending innocence, eyes to one side, moustache curled', 'moustache standing on end, mouth open under it']),
 'nana': dict(who='a tiny sweet grandmother of eighty: round apple cheeks, a thousand friendly wrinkles, small pointed chin, dimples, a very clever face.', hat='white hair in a big round bun with two wooden knitting needles stuck through it', wear='a hand-knitted lilac cardigan buttoned to a white lace collar, a small round brooch', pose='small hands resting on a ball of pickle-green wool in the middle', wide='58%', skin='soft, rosy',
   f=['the sweetest smile in the world', 'looking away, humming, lips pursed', 'one eyebrow raised, lips thin: she knows exactly what you did', 'giggling with joy, eyes shut, few teeth', 'wicked little smile, chin down, terribly pleased with herself', 'delighted surprise, mouth a round O, eyebrows up']),
}
LIGHT = 'LIGHT: one warm amber oil lamp (#ffb648) from the lower LEFT: the left side brightly lit, the right side falling into deep aubergine shadow (#1d1420) but still readable, a thin faint green rim light on the right edge.'
FLAT = 'BACKGROUND: one single flat colour, pure cyan #00c2ff, everywhere, no gradient, no shadow on it, no cyan or light blue on the character.'
for id, w in WHO.items():
    (HERE / f'{id}-body.txt').write_text(f"""Use your image generation tool to paint this picture. Do NOT draw it with code. Save it as {id}-body.png in the current folder and do nothing else.
style-reference.png shows the painting style of the game, ref-dolores-body.png is ANOTHER character of the same game: copy her framing, light, brushwork, background and base line, but paint a different person with a clearly different silhouette.

WHAT: a character cut-out for a game: {w['who']} Wears {w['wear']}. On the head: {w['hat']}. Alone, from the waist up, facing us, seated behind a table that is NOT drawn. Landscape 3:2 (1536x1024).
POSE: {w['pose']}. Forearms and hands rest on an invisible table: their lower edges form ONE straight horizontal line near the bottom of the picture. Exactly two arms and two hands, five fingers each. The figure is centred and fills about {w['wide']} of the width, with free margin left and right.
HEAD: a little large for the body, centred, looking straight at us, mouth closed, the neck and collar clearly visible. Big expressive eyes. The whole head and what is on it stay inside the picture with margin at the top.
{LIGHT}
{FLAT}
STYLE: painterly caricature, thick confident brushwork, real skin texture ({w['skin']}), funny and full of personality, a little menacing. Seen at 390 px wide on a phone: big clear shapes.
MUST NOT APPEAR: table, dice, lamp, text, letters, numbers, frame, other people, extra hands, blood, stains, real people or known characters.
""")
    (HERE / f'{id}-heads.txt').write_text(f"""Use your image generation tool to paint this picture. Do NOT draw it with code. Save it as {id}-heads.png in the current folder and do nothing else.
ref-{id}-body.png is the character: same person, same thing on the head ({w['hat']}), same skin, same light, same brushwork. ref-dolores-heads.png is the sheet of ANOTHER character of the game: copy its layout, its head size, its empty eyes and its background exactly.

WHAT: a sheet of 6 heads of this ONE character, landscape 3:2 (1536x1024), a strict grid of 3 columns by 2 rows, each cell 512x512, no lines between cells. In every cell only the head with what it wears on it and the short upper neck, no shoulders, no hands. Same head size in all six (about 420 px high with what is on the head), centred in its cell, chin at the same height, at least 40 px of free background on every side; nothing touches a neighbour or the edge.
EYES, very important: the eyes are BIG, each about one sixth of the width of the face, and wherever they are open the eyeballs are PLAIN OFF-WHITE and EMPTY: no iris, no pupil, no dot, no reflection, nothing in front of them. The game draws the pupils later. Eyelids clearly painted around them.
CELLS, left to right, top row then bottom row:
1 WATCHING: facing us, eyes well open, {w['f'][0]}.
2 TURNED AWAY: head turned three quarters towards the LEFT side of the picture, eyes open, {w['f'][1]}.
3 SUSPICIOUS: facing us, one eye narrowed but still visibly open, {w['f'][2]}.
4 LAUGHING: facing us, eyes squeezed shut, {w['f'][3]}.
5 SLY: facing us, eyes open, {w['f'][4]}.
6 SHOCKED: facing us, eyes huge, {w['f'][5]}.
{LIGHT}
{FLAT}
MUST NOT APPEAR: text, numbers, lines, bodies, hands, extra heads, pupils, spectacles in front of the eyes, blood.
""")

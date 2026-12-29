# Every event and its answer

Emitted by the sim (`w.events`) or by the menus. Size: s small, m medium, l large, xl the biggest. Where it happens is in the event (x, y, z), so what is heard has a side and a distance: blows from behind are heard before they are seen.

| Event | See | Hear | Camera | Size |
|---|---|---|---|---|
| `stroke` {stroke} | a ring runs over the water from the far tower | the great bell, far and wet, one stroke; you can count them | — | m |
| `strokeLate` {stroke 9-13} | the same, and the water visibly rises | the bell nearer, cracked, a low roar of sea under it, growing | a slow tremble | l |
| `step` {depth} · `run` {depth} | rings round your feet | a foot in wet stone, or wading when depth > 0.3 | bob | s |
| `foeStep` | rings round its feet | a heavier foot, coral creaking | — | s |
| `stirs` | its head turns | a wet breath | — | s |
| `behind` | ink on the side where he stands, and the arrow with words | two wet breaths, close, from that side | — | s |
| `noticed` | two pale glints in the helmet; ink at the side it comes from | a rising groan that says words nobody understands yet | — | m |
| `lost` | the glints go out | the breath leaves | — | s |
| `windLight` | the sword is drawn back to one side | coral dragged, short and rising | — | m |
| `windHeavy` | the sword straight over the head, water falls off it | a deep drawn breath and a low drone: cannot be mistaken for the other | — | m |
| `now` {kind} | a pale glint runs along the blade | light: a thin bright ring; heavy: a low drum | — | m |
| `blow` {kind} | a smear | air cut; heavy also breaks the water | — | m |
| `swing` | a pale smear | a short cut of air | tiny | s |
| `guard` | the blade across | leather and steel | — | s |
| `parry` | sparks and a star on the blade, the Drowned thrown open | steel and coral, bright, long | 90 ms stop | l |
| `block` | a few sparks, the arm gives | dull | shake | m |
| `guardBroken` | the blade is knocked aside | dull, then a gasp | shake | m |
| `clang` | a spark, the blade bounces | dead coral | small shake | m |
| `break` {breaks, need} | plates of coral fly | a crack like a branch, wet | 70 ms stop | l |
| `kneel` | it falls to its knees in a wide ring | armour in water, then almost nothing | — | l |
| `finish` | coral bursts, a wound closes | a cut, a long breath out | stop | l |
| `spare` | the glints soften, it stands and turns away | one warm low note, the only one below | — | l |
| `rises` | it stands again | creaking | — | m |
| `whiff` · `slip` {kind} | the blow passes; the edges of the picture stretch | air, close to the ear | small roll | s |
| `dodge` | the picture leans, water flies | cloth and water | roll | s |
| `wound` {kind, unguardable} | splash, both hands thrown down; no colour over the picture | a hit in the body, water in the ears for a moment | shake, 60 ms stop | l |
| `winded` | breath in front of the mouth | a dry gasp | — | s |
| `reach` | the hand opens | cloth | — | s |
| `take` | the ember jumps to the lantern and the light grows | a small bright breath of fire, then a home's silence | — | l |
| `dark` | the window goes out | a chair, a door, very soft: somebody was there | — | m |
| `give` | the window lights again | the same breath backwards, warm | — | l |
| `full` | the lantern shakes its head | iron | — | s |
| `tale` | the line of the home | one plucked string | — | s |
| `lampUp` | the arm brings the lantern up | cloth, then iron | — | s |
| `match` | sparks, a small flame in the other hand | a scrape and a burst | — | m |
| `lampLit` | the wick catches, the light grows | a breath of fire; two warm notes the first time | — | m |
| `lampDown` | the light goes, a thread of smoke, the arm goes down | a flame blown out, then iron | — | s |
| `lampNo` | the match goes out at once (the living city) | a scrape and a breath | — | s |
| `captain` | a third colour of coral in the mist | your own lullaby, hummed low | — | l |
| `captainStops` | he lowers the sword | the lullaby stops in the middle | — | l |
| `out` | moonlight, the steps | the sea closing behind you | — | l |
| `drowned` · `fallen` | the sea over the picture · red, then black | water closing over the ears | — | xl |
| `nilKneels` | everything stops | the bell, struck by nobody | slow | xl |
| `bellBreaks` | the crack runs, pieces fall, the sea comes apart as rain | its own voice cracked twice, bronze falling, rain | slow | xl |
| `placed` · `unplaced` {district} | a quarter of the city lights up · goes out | ember breath, short | — | m |
| `emptied` {district} | its last windows go out one by one | a door closed far away | — | l |
| `hover` · `press` · `back` | the option moves | a drop; a small bell damped by a hand; the drop backwards | — | s |
| `surfaces` | somebody rises from the water: drops thrown up, a wide ring, the picture shakes a little, ink on that side | bubbles, a low swell, water falling from armour |
| `spill` | a wound knocks an ember out: sparks fall in the water | a hiss, two falling notes |
| `shove` | whoever does not want to hurt pushes you: splash, shake | a dull push, water |
| `bump` | two bodies touch: ripple, small shake | cloth on armour |
| `yields` | the one of night 1 lowers the sword | steel let down, a breath |
| `passes` | one spared on an earlier night steps aside | a boot, a breath |

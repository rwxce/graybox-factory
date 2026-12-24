# People and places

Read `GAME.md`, `design/look/look.md` and `design/contract.md` first. The portraits in `design/art/{iria,nil,oda,elna,corb}.png` are the truth for faces, hair and clothes: the 3D figure must be that person at a glance, from behind too. **Red belongs to Iria and Nil only.** Orange is somebody's light.

## People: `src/view/people.js`, `models/people.build.py`, `src/assets/models/people.glb` (people worker)
`createPeople({ quality })` → `{ spawn(kind) }`; `spawn(kind)` → `{ group, pose(name, t, dt), dispose() }`, feet at the origin, facing **+z**, true height. Same shading as the rest (`ink`, `dress`, `outline`).
- **nil**: the duel and the scenes at the tower. The body, coral and clips of the Drowned with his own bare head: the portrait's hair, face, scar, coral on the neck, red sash. He is seen at 2.4 m, lit by five embers' worth of light: the face is the most careful piece of all. He is spawned by `drowned.js`: `spawn({ captain: true })` puts his head and sash where the helmet was, all clips the same. On night 3 he wears the helmet and still the red sash: `spawn({ captain: true, helmet: true })`.
- **oda**: standing, in the white mantle, hood back, thick braid, the lantern pendant. Seen from 3 to 6 m on the wall, three-quarter and from behind.
- **corb**: the harbour boy, bandaged ears, drawing board under the arm.
- **elna**: apron, rolled sleeves, the folded napkin.
- **folk0** to **folk3**: a man, a woman, an old man, a child of about nine, in plain clothes of the city below. Poses `Stand` and `Afraid` (turned away, arms up or hugging themselves), `Walk` for them moving off.
- **crowd**: one light mesh of 8 to 10 people standing, for the wall and the steps in the endings.
Budget: nil's head and sash 12,000 triangles, the others 8,000 each, folk 4,000, outlines included; one skeleton and simple held poses are enough. All in under 2 MB.

## Places: `src/view/places.js`, `models/places.build.py`, `src/assets/models/places.glb` (places worker)
`createPlaces({ quality, people, sky })` → `{ group, show(name | null), at(name, about, time), update(dt, about, time) }`; may return a promise from `createPlaces`.
- `show(name)`: only that place is visible; `null` hides all.
- `at(name, about, time)` → `{ from: [x,y,z], look: [x,y,z], hour, ember?: [x,y,z,power], city?: false, night?, water?, alive?, lamps?: false, windows?: false }`: where the camera stands. `about` is `{ scene, run }` in a scene, `{ run, given: Set }` on the day screen, `{ knees: true }` at the choice.
- It may add lights to `air.uLamps` through `lamps: [{ x, y, z, reach }]` in what `at` returns.

| Place | When | What must be seen |
|---|---|---|
| `title` | title screen | target shot: the steps going down into the held-back sea, one ember swinging on a lantern hung or set there; quiet dark space where the logo is (left on a wide screen, top on an upright phone) and room for the menu |
| `steps` | intro, and after falling | the top of the steps at night, looking down the street, Oda beside you |
| `wall` | every dawn, the day screen, two endings | target shot `dawn`: **Vesper from the wall**, five districts one can tell apart (Forge with its chimneys, Infirmary with arches and white sheets, Ropewalk with its long shed and ropes, Archive with a dome or tower, Harbour with masts and hanging boats), each lit or dark by `about.run.districts[d]`: lit has warm windows and smoke, dark has none, `gone` is dead, with shutters and no smoke. On the day screen `about.given` lights them at once as you share. Oda in white beside you; Corb too when the harbour is not gone |
| `tower` | last scene, duel, choice | target shot `duel`: the open top of the bell tower with the great cracked bell hanging, `TOWER` in `src/sim/map.js` is the floor (y = 300 is its ground), low parapet, **Vesper lit above in the distance on one side and the drowned city below or upside down in the sky on the other**, sea all round. Nil stands or kneels (`about.knees`) in the scenes; in the duel the sim puts him there |
| `home` | the scene at night 4 | inside your own house in the living city: the table laid with four plates, hearth, Elna, and Nil at the door with his helmet off |
| `alive` | the ending below | the street of the living city, every window lit, folk, Elna, light falling like snow |
| `both` | the ending that breaks the bell | the two cities in one place: the steps full of people from both, sea falling as rain, the broken bell |
Budget: any place 250,000 triangles and 120 draw calls at quality 2, half at quality 1. All in under 2 MB; reuse the pieces of `city.glb`, `sky.js` and `water.js` where they help. A scene is held still for up to 45 seconds: it needs small movement (cloth, smoke, water, a swinging lantern).

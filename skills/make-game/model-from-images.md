# Detailed models from pictures

Use this when a piece deserves to look great: the hero, the car, the boss, the landmark of a level. The user gives drawings, photos or concept art, and Blender gets the piece built part by part until a critic finds nothing left to fix. Packs (`assets.md`) are still quicker for a bin or a bush.

Start once the grey-box version works. The grey box already fixed the size, the collider and how it moves; the model has to fit it, never the other way round.

## 1. Gather the pictures

Ask for what exists: a drawing, a photo, a screenshot. One picture shows one side, so ask for or make the others: front, side, back, three quarters. Codex can draw the missing views as one sheet, a single call, so they agree with each other (`plan-codex-art`). Show them to the user first and check that the count of wheels, windows and fingers agrees between views. Throw away the view that disagrees.

Keep them in `design/references/<piece>/` with a line saying where each came from and whether the game may use it. If there are no pictures, describe the piece in writing and get a yes on the description.

## 2. Write the inventory before touching Blender

List every part you can see, from big to small, in `design/references/<piece>/parts.md`:

| Level | What goes here | Example on a rally car |
|---|---|---|
| Big shapes | what you recognise at thumbnail size | body, cabin, wheels, wing |
| Parts | what has its own edge or moves by itself | doors, bumpers, lamps, mirrors, rims |
| Small details | what makes it look real from close up | bolts, wipers, door gaps, tread, exhaust tips, number plate |

For each part note the count, the material, whether it moves, and which picture shows it. Mark guesses as guesses. This list is what the critic checks, and a detail that is not on it will not get made.

## 3. Set the budget

| Piece | Triangles, seen close | Second version for far away |
|---|---|---|
| Player character or vehicle | 20,000 to 40,000 | about a quarter |
| Weapon, large prop, landmark | up to 20,000 | about a quarter |
| Scenery used many times | up to 8,000, instanced | about a tenth |

Draw calls matter as much as triangles: join everything that moves together into one mesh, with one material per surface. These are starting points; measure on the weakest device the game must run on.

## 4. Build it as a script

Write the model as a Python file that draws it from nothing, and keep that file in the game's repository. Every change is then a diff, a colour or a size is one line, and the far-away version comes from the same file with the small details left out.

```sh
blender --background --python-exit-code 1 --python assets-src/car.build.py -- car.glb
blender --background --python-exit-code 1 --python assets-src/car.build.py -- car-lod.glb --lod
```

[`assets-src/brick-car.build.py`](https://github.com/rwxce/graybox-factory/blob/main/assets-src/brick-car.build.py) is a complete example: a small set of helpers (box, outline pushed along an axis, outline spun round an axis) and then the car, part by part. For shapes a script draws badly, such as faces or cloth, open the `blender-image-to-3d` guide in the `game-library` skill, which covers topology, texture baking and rigs. Script and live Blender both run Python with your permissions: read `blender-mcp.md` before the first run.

Go in this order, and do not start a step until the one before passes:

1. **Big shapes**, checked against the silhouette in each picture.
2. **Parts**, each one named and sitting where the pictures put it.
3. **Small details.**
4. **Surfaces**: bevel the edges so they catch the light, clean normals, colours and roughness.

What makes the difference: no perfectly sharp edges, dark gaps where two panels meet, depth behind glass and grilles, and one or two materials with a clearly different shine.

## 5. Bring in the critic

Render the same views as the pictures, plus the view the player really has, and put them side by side. Then judge them with fresh eyes: a separate agent that has the pictures, the inventory and the renders, and has not seen how the model was made. Ask it for a list, worst first: what is missing, what is the wrong size or place, what crosses through something else, what looks flat.

Fix the top of the list, render again, repeat. Stop when every line of the inventory is there and the critic's list holds only taste. If three rounds pass without getting better, show the user the side-by-side and ask.

## 6. Put it in the game

- **Keep the contract of the grey box**: same size, same origin, same names for parts the code moves (`WheelFL`), and the same simple collider. Detail never goes into the physics.
- Parts that turn hang from an empty node that carries only a position.
- Colours become glTF materials. Procedural textures do not export: bake them first.
- Shrink with `gltfpack -kn -km`, which keeps the names of nodes and materials.
- Use the detailed version for what the player looks at and the light one for the rest.
- Run the playtest, then compare speed and download size before and after. Write both down.

## Worked example

Brick Rally's car was remade this way, with the old car as its reference and the physics untouched:

| | Before | After |
|---|---|---|
| Triangles | 4,672 | 29,114 |
| Meshes in the player's car | 33 | 3 |
| File | 84 kB | 490 kB |
| Rivals' version | 34 kB | 130 kB, 6,634 triangles |

The critic's first round caught the wheel arches cutting through the top of the body, which no check on sizes or names would have seen.

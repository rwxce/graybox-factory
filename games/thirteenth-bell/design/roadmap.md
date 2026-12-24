# Roadmap

Lead: one agent. Four workers at a time at most. States: ready, doing, waiting, done.

| id | task | lane | needs | owns | done when | state |
|----|------|------|-------|------|-----------|-------|
| C1 | contract, map of the city, shared shading | lead | — | design/contract.md, src/sim/map.js, src/view/ink.js, frame.js | a shape on the stage has two tones, ink and mist | done |
| G1 | the fight in grey boxes, mouse and thumbs | lead | C1 | src/sim, src/main.js, src/input.js | a scripted reader of blows wins, a guesser does not; judged against the question of GAME.md | doing |
| V1 | hands, lantern, blade | asset | C1 | models/hands.build.py, src/view/hands.js | beside refs/street.png | doing |
| V2 | the Drowned, rig and clips | asset | C1 | models/drowned.build.py, src/view/drowned.js | silhouettes of both blows told apart at 8 m, half hidden | doing |
| V3 | one street, water, held-back sea, sky | asset | C1 | src/view/city.js, water.js, sky.js, models/city.build.py | beside refs/street.png | doing |
| V4 | the street judged | critic | V1-V3, G1 | design/look/score.json | every criterion 4 or more on `street` | waiting |
| P1 | art plan, wall, logo sheet | lead | C1 | design/art-plan.json | sheet sent to the orchestrator | ready |
| G2 | the night: strokes, water, embers, weight, cover, homes | lead | G1 | src/sim | a night can be won and lost by the bots | waiting |
| G3 | the day, districts, saving, story, duel, endings in grey boxes | lead | G2 | src/sim, src/story, src/ui | five nights and three endings played by a script | waiting |
| T1 | goal of the fun pass | lead | G3 | dev/measure.mjs, dev/goal.json | careful 2-3 districts, greedy falls 30-50%, no 60 s without a decision | waiting |
| A1 | the rest of the city, Vesper, the tower, the living city | asset | V4 | src/view/ | target shots `rising`, `dawn`, `duel` | waiting |
| A2 | Nil, Oda, Corb, the mother | asset | V4 | models/people.build.py | model critic | waiting |
| S1 | sound: bell, water, breath, blows, the Drowned's voices, music | coder | G2 | src/audio/ | every event heard, measured offline | waiting |
| M1 | title, menus, dialogue, three languages | lead | G3 | src/menu.js, src/ui | title shot passes | waiting |
| P2 | portraits, logo, second wall | lead | quota | public/art | in the game | waiting |
| L1 | look gate | critics | A*, S1, M1 | design/look/score.json | `look.mjs gate` | waiting |
| H1 | strangers on a computer and an emulated phone | critics | L1 | design/strangers.md | nothing broken | waiting |

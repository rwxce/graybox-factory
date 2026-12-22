# Roadmap

| id | task | lane | needs | owns | done when | state |
|----|------|------|-------|------|-----------|-------|
| C1 | contract, types, core loop in grey | lead | — | src/sim/core,content,sim.ts, src/main,save,stage,settings,events.ts, tuning.json | a scripted run is won | done |
| S1 | sprite pipeline trial | lead | — | — | one coherent sheet in true pixels | done |
| G1 | warrior and mage, shared cards | coder | C1 | src/sim/classes/{warrior,mage}.ts, src/sim/cards.ts | own Node check | doing |
| G2 | archer and necromancer | coder | C1 | src/sim/classes/{archer,necromancer}.ts, thrall in foes-ally.ts | own Node check | doing |
| G3 | ten monsters, seven great monsters | coder | C1 | src/sim/foes.ts, src/sim/bosses.ts | own Node check | doing |
| G4 | places, the seven days, story, all strings | coder | C1 | src/sim/levels.ts, src/sim/days.ts, src/strings.ts | every level crossable, win and lose | doing |
| V1 | the view: sprites, light, effects | coder | C1 | src/view.ts, src/view/ | 60 fps, four stages drawn | doing |
| U1 | menus, HUD, choice panels, input, touch | coder | C1 | src/ui/, src/input.ts, src/style.css, index.html | keyboard, mouse and phone | doing |
| A1 | heroes, weapons, icons, portraits | asset | S1 | src/assets/heroes, art/heroes | sheets.json valid, critic | doing |
| A2 | monsters and great monsters | asset | S1 | src/assets/foes, art/foes | sheets.json valid, critic | doing |
| A3 | tiles, props, things, title, logo | asset | S1 | src/assets/world, art/world, public/ | sheets.json valid, critic | doing |
| X1 | sound and music | coder | C1 | src/audio.ts, src/audio/ | every event heard | waiting |
| T1 | AI player, rules, browser playtest, measure | coder | G1-G4 | src/sim/autopilot.ts, tools/, dev/ | npm test | waiting |
| F1 | fun and balance pass | lead + critic | T1 | tuning.json | goal in GAME.md | waiting |
| L1 | look gate | critic | V1, A1-A3 | design/look/score.json | 4 of 5 everywhere | waiting |
| W1 | home page, catalog, film, CI, README | coder | L1 | site/, scripts/, README | site playtest | waiting |

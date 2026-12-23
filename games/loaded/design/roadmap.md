# Roadmap

| id | task | lane | owns | done when | state |
|---|---|---|---|---|---|
| S1 | rules, run, scripted players, measure | lead | src/sim, dev/measure.mjs | whole roads end, nobody stuck | done, balance at F1 |
| D1 | dice: shape, cuts, pips; physics throw that ends on the chosen face | worker | src/view/dice.ts, src/view/throw.ts | 200 throws all end on their face, by numbers and by eye | doing |
| W1 | every word, three languages | worker | src/strings.ts, src/lines.ts | same keys in the three, read aloud | doing |
| A1 | sound and music | worker | src/audio.ts, src/audio/ | every event sounds, measured offline | doing |
| G1 | grey box: table, eyes, thumb | lead | src/main.ts, src/view/stage.ts, src/ui | the question about the eyes answered | doing |
| U1 | bench, road, title, menus | worker | src/ui/menus, bench | clicked through on 360 px | waiting G1 |
| F1 | balance per table | lead | tuning | goal in dev/goal.json | waiting |
| R1 | Dolores, sample, in the game | lead | art | looks right at real size | waiting G1 |
| R2 | six rivals, hand, prizes, icon | worker | art | same family | waiting R1 |
| L1 | table, lamp, room, effects | worker | src/view | look gate | waiting |
| T1 | rules.mjs, play.mjs, portable | worker | tools | npm test green | waiting U1 |
| C1 | critics, strangers, fixes | - | - | gate | waiting |

# Feel, effects and sound

Every event in `src/events.ts` has something to see, something to hear and, when it matters, something in the camera. `tools/play.mjs events` fires all of them in the real page and fails if one is silent or invisible. What is seen is in `src/view/fx.ts` (`LOOK`), what is heard in `src/audio/sfx.ts`.

| Event | See | Hear | Camera, hand | Size |
|---|---|---|---|---|
| throw, land | dice fly by real physics, dust at each knock | one knock for every blow, by its force; lead sounds dull | small shake on the hard ones | small |
| the last wobble | each die rocks on its edge and dies out, the last one longest | faster and softer ticks | - | small |
| keep, free | amber or grey sparks, the die steps forward or back | wood click up, click down | - | small |
| a rat | red sparks, a rat runs off | its own small cry | - | small |
| three rats | red burst | a falling line | - | medium |
| push | the die leans under a painted finger, a ring fills | a scrape that climbs as it goes | the buttons get out of the way | small |
| tip, sleeve | green burst, the sum jumps | soft fall, then nothing: you got away with it | - | medium |
| they are about to look | the pool of light flickers | two rising notes | - | small |
| nearly seen | red sparks on your side | phew | - | small |
| seen | the page flashes red, their face changes | the whole pit, and then one trombone | shake | big |
| suspicion | eyebrow climbs, lamp shrinks and reddens, their eyes narrow | a string gets tighter | - | slow |
| "Hands on the table!" | they come at you, both your hands go flat, green pins on the crooked dice | the biggest hit so far, and the music steps back | leans in | big |
| swallow | a painted hand takes the die and comes at the camera | gulp | - | big |
| caught | biggest red burst | the lowest and longest | shake | biggest |
| clean after all | amber burst, a shocked face | the music lets go | leans back | medium |
| they cheat: thump | their dice hop | a fist, and dice rattling | shake | big |
| win a hand | gold burst, the sum grows, a match goes out | arpeggio by the size of the win | - | medium |
| win a table | the biggest gold burst, then their prize goes on your hook | fanfare; the music waits for it | - | biggest |
| lose a table | dust; on the stairs you leave a garment | falling line | - | big |
| workshop | pigment, molten lead or bone dust as long as you hold | a sound for each tool; it stops when you let go | the die bumps | small |
| menus | wood sinks under the finger | wood knock on release | - | small |

Reduced motion takes away the shake, the breathing and the flicker, and keeps every sound and burst.

**Not checked by anybody:** no person has listened to it. Levels were measured offline; the quietest are the false sum, the fourth throw and light taps.

# The sound

All of it is made in Web Audio when the game starts: no files. The code is `src/audio/`, the interface `design/contract-audio.md`, the measuring `node tools/listen.mjs` (add `--pictures` for spectrograms, or names to hear only those). It writes to `shots/sound/`.

| File | What |
|---|---|
| `desk.js` | buses, limiter, rooms, side and distance, how many sources are alive (40 at most) |
| `bakes.js` | bodies worked out once, sample by sample: the bell is one source, not fourteen |
| `patches.js` | one answer per event |
| `speech.js` | the voices and the humming |
| `places.js` | street, home, the living city, the wall |
| `music.js` | the lullaby and its four arrangements |

## The fight, by ear
Four sounds mean "a blow is coming" and nothing else in the game may resemble them.

| Event | It is | Why it cannot be another |
|---|---|---|
| `windLight` | teeth: coral that sticks and slips, quicker and higher for half a second | it is rough, and it climbs |
| `windHeavy` | a breath going in over a drone that sinks, one second | it is smooth, long, and it goes down |
| `now`, light | a thin ring at 2 kHz | the only pure high sound below |
| `now`, heavy | a big skin struck once | a thud with its own partials from 318 to 664 Hz, for speakers with no bass |

`listen.mjs` compares them as a phone plays them (300 Hz to 6 kHz): alone, behind you, behind you at the last stroke with another Drowned moaning, and under the Captain's lullaby. It fails if one is nearer to another's pattern than to its own, or less than 6 dB over the rest.

Behind you a sound loses its edge (a low-pass down to about 3 kHz) but not its level: it still has to save you. `parry` is steel in open fifths over A, a crack of coral, a short weight, and the same steel a fifth higher 85 ms later. Everything else steps back for it.

## The bell
A minor-third bell on D: 73, 146, 175, 221, 294, 371, 441, 592, 736, 787 Hz and up. Each partial is a pair a third of a hertz apart, so it breathes. Always the same recording of itself: from stroke 1 to 13 the filter opens and it gets louder and less wet. From the ninth a second layer joins, the same partials shivering against a crack, and the sea swells under it after the blow, so that the stroke can still be counted. For Nil it has no blow at the beginning: it swells out of nothing.

## The voices
The vowels of the line (`src/vowels.js`) through three formant filters.
- **The Drowned:** 74 Hz, with a second throat a hair flat and a third an octave down, slurred. As events they are behind a low-pass at 680 Hz that sways, with bubbles: a moan with the shape of the sentence, 13 vowels at most. An event with `clear: true` says it in the open voice, for the nights with subtitles. `voice("drowned", …)` is always the open one.
- **The people:** a low hum of the vowels with as much breath as tone, dull above 1.2 kHz, falling at the end of every sentence, about as long as it takes to read. Small intervals: wide ones are what makes a babble funny.

## The lullaby of Iria and Nil
Original. Eight bars of three, D minor, no leading note. It rises in two waves and the second one, bar 6, is the one that hurts.

| Bar | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Tune | D4 – F4 | A4 – G4 | F4 E4 D4 | E4 – – | F4 – A4 | C5 – Bb4 | A4 G4 E4 | D4 – – |
| Bowed | D3 A3 | F3 C4 | Bb2 F3 | A2 E3 | D3 A3 | F3 A3 | G2 D3 | D3 A3 |
| String | D3 A3 F4 | F3 C4 F4 | Bb2 F3 D4 | A2 E3 E4 | D3 A3 F4 | F3 C4 A4 | G2 G3 D4 | D3 A3 D4 |

- **Title**, 54 beats a minute: the string alone, then the tune an octave up, then hummed. The bell, far, every eight bars.
- **Vesper**, 59: the same, quieter, with verses where nobody plays the tune, because people talk over it.
- **Duel**, 75: the tune at its real height, low, over a heart in the drum and the bell.
- **Endings**, 50: hummed alone first.
- **The Captain** hums it an octave lower, 65, from where he stands. `captainStops` cuts it in the middle of the note.

Below there is no music. The only thing in tune is `spare`: a D and its fifth.

## Known limits
Nobody has listened to it: it was judged by its numbers and its spectrograms. A phone's own speaker and the balance between music and voice need an ear.

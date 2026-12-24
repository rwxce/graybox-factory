# Sound: the figures

Measured, not heard. `node tools/listen.mjs [folder for wavs]` with a server on 5207 renders everything offline and fails what is silent, clipped, harsh, lost on a phone, late, or mistaken for another voice. **Nobody has listened to it yet**: these figures say that it is there, in tune and in balance, not that it is funny.

- Code: `src/audio.ts` (events, waking, fades) and `src/audio/` (`kit` desk, `voice`, `effects`, `music`).
- The melody of "El desembre congelat" was copied from a printed score ([La música dels fassers](http://fassersmusica.blogspot.com/2019/11/el-desembre-congelat.html)) and the test types it again on its own. The harmony, the dress and the interludes are ours.
- In "case" the band loses a player each time an excuse falls: flabiol, drum, high strings, and the bass that is left thins out.

## Voices

One same line for everybody. Pitch: the median of what was measured.

| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz | Pitch Hz | Noise |
|---|---|---|---|---|---|---|---|---|
| martina | -6.5 | -21.1 | 2.09 | 1156 | 93 % | 0.0 % | 325 | 3 % |
| marti | -7.1 | -20.9 | 2.09 | 485 | 66 % | 0.0 % | 216 | 0 % |
| nil | -7.5 | -22.3 | 2.08 | 776 | 98 % | 0.0 % | 423 | 0 % |
| pol | -6.4 | -21.8 | 2.09 | 1428 | 82 % | 0.3 % | 377 | 6 % |
| queralt | -6.6 | -20.6 | 2.03 | 830 | 98 % | 0.0 % | 378 | 0 % |
| jan | -6.5 | -20.9 | 2.09 | 837 | 81 % | 0.0 % | 252 | 0 % |
| bruna | -6.7 | -20.4 | 2.09 | 926 | 98 % | 0.0 % | 347 | 0 % |
| biel | -6.4 | -20.4 | 2.10 | 925 | 91 % | 0.0 % | 275 | 0 % |
| aina | -7.4 | -22.8 | 2.10 | 2222 | 69 % | 0.8 % | 584 | 99 % |
| remei | -5.9 | -22.1 | 2.09 | 1047 | 82 % | 0.0 % | 193 | 2 % |
| page | -5.8 | -21.1 | 2.10 | 1154 | 93 % | 0.0 % | 160 | 1 % |
| melcior | -5.8 | -22.2 | 2.09 | 810 | 80 % | 0.0 % | 118 | 4 % |
| gaspar | -6.1 | -21.6 | 2.09 | 624 | 81 % | 0.0 % | 133 | 5 % |
| baltasar | -6.7 | -21.3 | 2.10 | 399 | 65 % | 0.0 % | 98 | 0 % |
| dad | -6.5 | -21.4 | 2.09 | 445 | 71 % | 0.0 % | 128 | 0 % |
| mum | -6.3 | -21.1 | 2.10 | 1117 | 76 % | 0.1 % | 223 | 2 % |
| nassos | -5.6 | -21.6 | 2.10 | 726 | 88 % | 0.0 % | 91 | 7 % |
| fumera | -5.5 | -22.0 | 2.10 | 442 | 58 % | 0.0 % | 73 | 2 % |
| off | -9.3 | -24.9 | 2.09 | 654 | 96 % | 0.0 % | 299 | 0 % |

Nearest neighbours: semitones between pitches and dB between average spectra (16 bands). The two add up: asked, 3 semitones, or 4 dB, or some of each.

- melcior / gaspar: 2.1 semitones, 3.8 dB
- gaspar / dad: 0.7 semitones, 4.7 dB
- queralt / bruna: 1.5 semitones, 4.6 dB
- jan / mum: 2.1 semitones, 4.7 dB
- baltasar / nassos: 1.1 semitones, 5.3 dB
- nil / pol: 2.0 semitones, 5.9 dB
- remei / mum: 2.5 semitones, 5.7 dB
- jan / biel: 1.5 semitones, 6.3 dB

### Moods, on Martina

| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz | Pitch Hz |
|---|---|---|---|---|---|---|---|
| calm | -6.5 | -21.1 | 2.09 | 1147 | 93 % | 0.0 % | 322 |
| smile | -6.6 | -20.9 | 2.09 | 1137 | 92 % | 0.0 % | 335 |
| smug | -6.5 | -21.2 | 2.09 | 1139 | 92 % | 0.0 % | 302 |
| swear | -6.5 | -20.0 | 2.09 | 1131 | 92 % | 0.0 % | 348 |
| nervous | -6.3 | -20.8 | 2.09 | 1126 | 92 % | 0.0 % | 348 |
| shock | -6.7 | -19.8 | 2.09 | 1201 | 94 % | 0.0 % | 426 |
| collapse | -6.9 | -23.6 | 2.09 | 1126 | 82 % | 0.0 % | 254 |
| think | -7.2 | -22.7 | 2.09 | 1138 | 88 % | 0.0 % | 301 |
| excuse | -6.3 | -20.7 | 2.09 | 1125 | 93 % | 0.0 % | 343 |
| proud | -6.5 | -20.2 | 2.09 | 1135 | 92 % | 0.0 % | 341 |
| sulk | -7.4 | -23.9 | 2.09 | 1172 | 81 % | 0.0 % | 257 |
| sweet | -7.4 | -21.6 | 2.08 | 1101 | 93 % | 0.0 % | 361 |
| sleepy | -7.3 | -23.7 | 2.08 | 1172 | 82 % | 0.0 % | 260 |
| whisper | -8.9 | -25.1 | 2.10 | 2585 | 58 % | 0.8 % | - |
| shout | -6.2 | -18.5 | 2.09 | 1180 | 93 % | 0.0 % | 403 |
| eat | -6.3 | -20.4 | 2.09 | 1068 | 95 % | 0.0 % | 304 |
| weep | -6.3 | -21.0 | 2.09 | 1114 | 92 % | 0.0 % | 322 |

### What bends it, on Bruna

- "?" ends 5.4 semitones over its start; "." ends -0.8.
- "!" sits 2.7 semitones higher.
- Collapse sinks -6.8 semitones along the line; calm -0.9.
- Nervous moves 0.3 semitones every 10 ms; calm 0.2.

## Effects

| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz |
|---|---|---|---|---|---|---|
| hover | -21.9 | -35.4 | 0.03 | 1101 | 98 % | 0.2 % |
| click | -15.3 | -29.4 | 0.07 | 679 | 99 % | 0.0 % |
| back | -13.7 | -28.0 | 0.11 | 533 | 99 % | 0.0 % |
| room | -13.2 | -27.7 | 0.22 | 741 | 96 % | 0.1 % |
| point | -6.3 | -20.4 | 0.12 | 342 | 57 % | 0.0 % |
| zoom | -17.4 | -34.6 | 0.17 | 1285 | 95 % | 0.2 % |
| letgo | -19.5 | -34.2 | 0.08 | 1698 | 87 % | 1.5 % |
| scrub | -15.3 | -31.8 | 0.06 | 806 | 98 % | 0.2 % |
| eyeopen | -12.3 | -27.7 | 0.16 | 866 | 100 % | 0.0 % |
| shut | -10.5 | -27.4 | 0.54 | 916 | 82 % | 0.6 % |
| fall | -9.1 | -28.5 | 0.62 | 1283 | 61 % | 1.6 % |
| wash | -12.4 | -28.6 | 0.76 | 1150 | 98 % | 0.3 % |
| breaks | -6.0 | -28.5 | 1.09 | 1804 | 82 % | 3.1 % |
| backs | -9.4 | -25.6 | 0.67 | 1799 | 86 % | 1.1 % |
| nothing | -11.4 | -25.9 | 0.30 | 450 | 95 % | 0.1 % |
| again | -11.8 | -25.6 | 0.18 | 582 | 100 % | 0.0 % |
| bribe | -7.5 | -28.4 | 1.04 | 1485 | 88 % | 1.6 % |
| ratchet | -10.3 | -27.6 | 0.50 | 741 | 94 % | 0.0 % |
| lever | -4.9 | -22.9 | 0.31 | 443 | 81 % | 0.0 % |
| coal | -5.9 | -22.9 | 0.86 | 497 | 71 % | 0.2 % |
| present | -6.8 | -25.2 | 0.87 | 1080 | 77 % | 0.1 % |
| right | -10.1 | -25.1 | 0.71 | 1635 | 73 % | 2.3 % |
| wrong | -10.4 | -22.0 | 0.62 | 427 | 59 % | 0.0 % |
| page | -12.5 | -22.3 | 0.33 | 1009 | 99 % | 0.0 % |
| arrive | -11.8 | -27.8 | 0.61 | 934 | 89 % | 0.8 % |
| leave | -10.8 | -29.0 | 0.59 | 924 | 92 % | 0.5 % |
| night | -9.9 | -26.3 | 2.73 | 554 | 99 % | 0.0 % |
| orders | -9.4 | -24.5 | 1.09 | 1096 | 98 % | 0.3 % |
| seal | -5.5 | -23.7 | 0.34 | 401 | 64 % | 0.1 % |
| bucket | -6.3 | -23.9 | 1.81 | 1951 | 81 % | 3.0 % |
| ending | -9.1 | -25.2 | 1.38 | 1507 | 92 % | 1.4 % |
| smoke | -14.2 | -30.3 | 0.50 | 1072 | 88 % | 0.7 % |
| sheep | -12.3 | -23.0 | 0.71 | 851 | 100 % | 0.0 % |
| meow | -10.6 | -19.8 | 0.76 | 812 | 100 % | 0.0 % |
| seal, silver | -5.5 | -26.3 | 0.62 | 540 | 71 % | 0.1 % |
| seal, gold | -5.5 | -27.1 | 1.07 | 947 | 81 % | 0.0 % |
| scrub at 2 s/s | -15.1 | -31.3 | 0.06 | 984 | 97 % | 0.3 % |
| scrub at 12 s/s | -14.0 | -29.6 | 0.07 | 1895 | 88 % | 1.6 % |
| scrub at -12 s/s | -14.4 | -29.5 | 0.07 | 1531 | 93 % | 1.0 % |

## Music

With the fire and the wind.

| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz |
|---|---|---|---|---|---|---|
| title | -11.6 | -29.3 | 44.90 | 761 | 63 % | 0.4 % |
| case, four players | -12.0 | -34.0 | 44.90 | 663 | 44 % | 0.7 % |
| case, one player left | -12.1 | -34.2 | 44.90 | 601 | 43 % | 0.6 % |
| thinking | -15.2 | -34.1 | 44.87 | 418 | 30 % | 0.2 % |
| morning | -9.7 | -30.1 | 44.85 | 1036 | 65 % | 0.8 % |
| kings | -12.4 | -31.0 | 44.91 | 650 | 66 % | 0.3 % |
| a whole scene (mix) | -5.4 | -26.9 | 23.68 | 932 | 79 % | 0.2 % |

- The carol by the strings: 68 of 68 notes right, the worst 0 cents away.
- The carol by the flabiol: 68 of 68 notes right, the worst 14 cents away.
- The carol by the reed: 68 of 68 notes right, the worst 9 cents away.

## Balance

Voices -21.4 dB, the big effects -23.9 dB, music -32.1 dB: 10.7 dB under the voices, and 7 dB more while somebody talks.

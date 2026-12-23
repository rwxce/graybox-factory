# Sound: the figures

Measured, not heard. `node tools/listen.mjs [folder for wavs]` with a server on 5207 renders everything offline and fails what is silent, clipped, harsh, lost on a phone, late, or mistaken for another voice. **Nobody has listened to it yet**: these figures say that it is there, in tune and in balance, not that it is funny.

- Code: `src/audio.ts` (events, waking, fades) and `src/audio/` (`kit` desk, `voice`, `effects`, `music`).
- The melody of "El desembre congelat" was copied from a printed score ([La música dels fassers](http://fassersmusica.blogspot.com/2019/11/el-desembre-congelat.html)) and the test types it again on its own. The harmony, the dress and the interludes are ours.
- In "case" the band loses a player each time an excuse falls: flabiol, drum, high strings, and the bass that is left thins out.

## Voices

One same line for everybody. Pitch: the median of what was measured.

| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz | Pitch Hz | Noise |
|---|---|---|---|---|---|---|---|---|
| martina | -6.5 | -19.8 | 1.68 | 1085 | 91 % | 0.1 % | 339 | 6 % |
| marti | -7.6 | -19.5 | 1.69 | 476 | 55 % | 0.1 % | 224 | 9 % |
| nil | -7.4 | -19.6 | 1.68 | 724 | 98 % | 0.1 % | 426 | 7 % |
| pol | -6.2 | -19.7 | 1.68 | 1230 | 87 % | 0.3 % | 403 | 16 % |
| queralt | -6.3 | -20.0 | 1.61 | 727 | 98 % | 0.1 % | 387 | 12 % |
| jan | -6.7 | -19.8 | 1.68 | 817 | 69 % | 0.0 % | 263 | 5 % |
| bruna | -6.8 | -19.7 | 1.67 | 812 | 98 % | 0.0 % | 361 | 6 % |
| biel | -6.5 | -19.9 | 1.69 | 844 | 88 % | 0.1 % | 287 | 6 % |
| aina | -6.7 | -22.0 | 1.69 | 2180 | 72 % | 0.9 % | 593 | 97 % |
| remei | -5.8 | -20.6 | 1.67 | 949 | 76 % | 0.1 % | 201 | 4 % |
| page | -5.9 | -20.9 | 1.68 | 1138 | 91 % | 0.0 % | 160 | 9 % |
| melcior | -5.8 | -20.6 | 1.68 | 771 | 75 % | 0.1 % | 121 | 8 % |
| gaspar | -6.2 | -20.2 | 1.68 | 618 | 76 % | 0.1 % | 151 | 11 % |
| baltasar | -6.7 | -19.7 | 1.69 | 443 | 57 % | 0.2 % | 103 | 10 % |
| dad | -6.5 | -19.9 | 1.67 | 463 | 57 % | 0.1 % | 134 | 12 % |
| mum | -6.3 | -20.0 | 1.69 | 1040 | 70 % | 0.1 % | 246 | 6 % |
| nassos | -5.8 | -21.2 | 1.68 | 699 | 83 % | 0.1 % | 99 | 15 % |
| fumera | -5.4 | -20.9 | 1.68 | 488 | 47 % | 0.2 % | 76 | 22 % |
| off | -9.6 | -23.9 | 1.67 | 579 | 96 % | 0.0 % | 323 | 0 % |

Nearest neighbours: semitones between pitches and dB between average spectra (16 bands). The two add up: asked, 3 semitones, or 4 dB, or some of each.

- gaspar / dad: 2.0 semitones, 3.8 dB
- jan / mum: 1.2 semitones, 4.5 dB
- martina / bruna: 1.1 semitones, 4.6 dB
- baltasar / nassos: 0.7 semitones, 4.8 dB
- queralt / bruna: 1.2 semitones, 5.1 dB
- page / gaspar: 1.1 semitones, 5.2 dB
- melcior / gaspar: 3.8 semitones, 2.3 dB
- melcior / nassos: 3.5 semitones, 3.1 dB

### Moods, on Martina

| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz | Pitch Hz |
|---|---|---|---|---|---|---|---|
| calm | -6.5 | -19.9 | 1.68 | 1086 | 91 % | 0.1 % | 340 |
| smile | -6.8 | -19.7 | 1.67 | 1069 | 92 % | 0.1 % | 364 |
| smug | -6.6 | -20.0 | 1.69 | 1082 | 90 % | 0.1 % | 328 |
| swear | -6.5 | -18.9 | 1.68 | 1069 | 92 % | 0.1 % | 390 |
| nervous | -6.1 | -20.0 | 1.68 | 1071 | 93 % | 0.1 % | 371 |
| shock | -6.4 | -18.0 | 1.68 | 1048 | 96 % | 0.0 % | 487 |
| collapse | -6.8 | -22.7 | 1.69 | 1111 | 77 % | 0.1 % | 269 |
| think | -7.6 | -20.8 | 1.68 | 981 | 90 % | 0.0 % | 313 |
| excuse | -6.2 | -19.8 | 1.68 | 1066 | 92 % | 0.1 % | 378 |
| proud | -6.5 | -19.1 | 1.68 | 1073 | 92 % | 0.1 % | 376 |
| sulk | -8.2 | -23.0 | 1.67 | 1138 | 79 % | 0.0 % | 266 |
| sweet | -7.4 | -20.4 | 1.68 | 1055 | 93 % | 0.0 % | 393 |
| sleepy | -7.8 | -21.9 | 1.68 | 1070 | 86 % | 0.0 % | 283 |
| whisper | -9.5 | -24.4 | 1.67 | 2571 | 62 % | 0.8 % | - |
| shout | -6.1 | -17.2 | 1.68 | 1040 | 94 % | 0.1 % | 451 |
| eat | -6.5 | -19.2 | 1.70 | 1016 | 93 % | 0.0 % | 317 |
| weep | -6.2 | -19.7 | 1.69 | 1041 | 93 % | 0.1 % | 336 |

### What bends it, on Bruna

- "?" ends 6.0 semitones over its start; "." ends -0.6.
- "!" sits 3.2 semitones higher.
- Collapse sinks -7.8 semitones along the line; calm -0.5.
- Nervous moves 0.4 semitones every 10 ms; calm 0.2.

## Effects

| Sound | Peak dBFS | Loudness dB (RMS while it sounds) | Length s | Centre Hz | 300-3000 Hz | Over 6 kHz |
|---|---|---|---|---|---|---|
| hover | -21.9 | -35.4 | 0.03 | 1101 | 98 % | 0.2 % |
| click | -15.3 | -29.4 | 0.07 | 679 | 99 % | 0.0 % |
| back | -13.7 | -28.0 | 0.11 | 533 | 99 % | 0.0 % |
| room | -13.2 | -27.7 | 0.22 | 741 | 96 % | 0.1 % |
| point | -6.3 | -20.4 | 0.12 | 342 | 57 % | 0.0 % |
| letgo | -19.5 | -34.2 | 0.08 | 1698 | 87 % | 1.5 % |
| scrub | -15.3 | -31.8 | 0.06 | 806 | 98 % | 0.2 % |
| eyeopen | -12.3 | -27.7 | 0.16 | 866 | 100 % | 0.0 % |
| shut | -10.5 | -27.4 | 0.54 | 916 | 82 % | 0.6 % |
| fall | -9.1 | -28.5 | 0.62 | 1283 | 61 % | 1.6 % |
| wash | -12.4 | -28.6 | 0.76 | 1150 | 98 % | 0.3 % |
| breaks | -5.3 | -29.6 | 1.10 | 1692 | 85 % | 2.6 % |
| backs | -10.5 | -26.8 | 0.60 | 2002 | 85 % | 1.6 % |
| nothing | -11.4 | -25.9 | 0.30 | 450 | 95 % | 0.1 % |
| again | -11.8 | -25.6 | 0.18 | 582 | 100 % | 0.0 % |
| bribe | -7.5 | -28.4 | 1.04 | 1485 | 88 % | 1.6 % |
| ratchet | -10.3 | -27.6 | 0.50 | 741 | 94 % | 0.0 % |
| lever | -4.9 | -22.9 | 0.31 | 443 | 81 % | 0.0 % |
| coal | -5.9 | -22.9 | 0.86 | 497 | 71 % | 0.2 % |
| present | -6.8 | -25.2 | 0.87 | 1080 | 77 % | 0.1 % |
| right | -8.1 | -24.3 | 0.71 | 1682 | 79 % | 2.1 % |
| wrong | -10.4 | -22.0 | 0.62 | 427 | 59 % | 0.0 % |
| page | -12.5 | -22.3 | 0.33 | 1009 | 99 % | 0.0 % |
| arrive | -11.8 | -27.8 | 0.61 | 934 | 89 % | 0.8 % |
| leave | -10.8 | -29.0 | 0.59 | 924 | 92 % | 0.5 % |
| night | -9.9 | -26.3 | 2.73 | 554 | 99 % | 0.0 % |
| orders | -9.4 | -24.5 | 1.09 | 1096 | 98 % | 0.3 % |
| seal | -5.5 | -23.7 | 0.34 | 401 | 64 % | 0.1 % |
| bucket | -6.3 | -23.9 | 1.81 | 1951 | 81 % | 3.0 % |
| ending | -9.8 | -26.4 | 1.41 | 1588 | 83 % | 1.8 % |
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
| title | -10.4 | -29.2 | 44.90 | 782 | 62 % | 0.4 % |
| case, four players | -12.5 | -33.9 | 44.90 | 671 | 43 % | 0.7 % |
| case, one player left | -11.8 | -34.1 | 44.90 | 641 | 43 % | 0.6 % |
| thinking | -15.2 | -34.0 | 44.87 | 422 | 31 % | 0.2 % |
| morning | -9.5 | -29.8 | 44.83 | 907 | 60 % | 0.6 % |
| kings | -12.4 | -31.1 | 44.91 | 611 | 65 % | 0.3 % |
| a whole scene (mix) | -5.5 | -26.9 | 23.77 | 918 | 78 % | 0.2 % |

- The carol by the strings: 68 of 68 notes right, the worst 1 cents away.
- The carol by the flabiol: 68 of 68 notes right, the worst 14 cents away.
- The carol by the reed: 68 of 68 notes right, the worst 9 cents away.

## Balance

Voices -20.1 dB, the big effects -23.9 dB, music -32.0 dB: 11.9 dB under the voices, and 7 dB more while somebody talks.


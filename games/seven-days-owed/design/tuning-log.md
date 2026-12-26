# Tuning log

**The week below was replaced on the way: no more hours or choice of places, but seven fixed maps in order. Its numbers are kept because the fights carried over. The new week is at the end.**

Measured with `node dev/measure.mjs all <seeds> <decent|novice> --table`. Rounds 1 to 7 use 5 weeks per class, the rest 10 (20 and 40 weeks in all).
Growth: how much faster the hero takes health off the stag than off the miller. Spread: slowest class against quickest, mean over the seven great monsters (in rounds 0 to 5, at the monster where they differ most).

| Round | Day one, min | Other days | Week | Won | Deaths | Growth | Spread | Hours unspent | Longest idle, s | Novice won |
|---|---|---|---|---|---|---|---|---|---|---|
| 0, before | 1.95 | - | 12.9 | 100 % | 0 | about 15 | - | 4.8 | 32 | - |
| 1 | 2.49 | 2.64 | 18.6 | 100 % | 0 | 13.0 | 3.4 | 3.7 | 39 | - |
| 2 | 2.74 | 3.02 | 20.8 | 100 % | 0 | 6.8 | 4.6 | 3.6 | 146 | - |
| 3 | 4.32 | 5.01 | 34.2 | 100 % | 1.6 | 4.5 | 3.6 | 3.1 | 55 | 70 % |
| 4 | 4.32 | 5.06 | 34.2 | 100 % | 1.0 | 4.5 | 2.7 | 3.0 | 41 | 55 % |
| 5 | 4.48 | 5.81 | 40.0 | 100 % | 0.6 | 4.8 | 2.5 | 2.6 | 353 | 55 % |
| 6 | 5.18 | 5.70 | 39.8 | 90 % | 2.1 | 4.8 | 1.30 | 1.9 | 29 | 35 % |
| 7 | 5.68 | 5.75 | 39.9 | 95 % | 0.6 | 4.5 | 1.17 | 2.2 | 35 | 65 % |
| 8 | 5.53 | 5.76 | 40.3 | 93 % | 1.0 | 4.2 | 1.26 | 2.2 | 36 | 40 % |
| 9 | 5.83 | 5.82 | 40.5 | 93 % | 1.5 | 4.0 | 1.19 | 1.9 | 54 | 45 % |
| 10 | 6.15 | 5.77 | 40.8 | 82 % | 2.0 | 4.2 | 1.42 | 1.7 | 100 | 47 % |
| 11 | 6.12 | 5.81 | 40.6 | 97 % | 1.0 | 4.2 | 1.69 | 1.9 | 37 | 57 % |
| 12, final | 5.92 | 5.75 | 41.0 | 95 % | 1.0 | 3.8 | 1.14 | 1.8 | 37 | 35 % |

## What changed, and why

1. **Content.** Bigger fields with five packs, a second field to cross, more places offered on day one, a second pack when a chest is opened or a captive is freed. The week was over in 13 minutes. Also fixed: the hero could start the twins' lair inside a rock.
2. **Less stacking.** Might 12 to 8 %, swift 8 to 6 %, keen 6 to 5 %, glass cannon 30 to 20 %, steady, bone lord and blood pact lower, forge 20 to 12 % a step, great form 35 to 15 %, critical hits x2 to x1.8, burn (4 + day) to (3 + 0.4 day). Monsters grow 35 % a day instead of 20 %. Necromancer: scythe, bell and dagger +25 %.
3. **Fewer levels, longer duels.** 28 + 14 experience a level to 60 + 50: 26 levels a week had been hiding every other number. Great monsters 2 to 4 times the health. Hours 28 to 40 s, less gold and ore, dearer smith. The ossuary's shell breaks at 2 % of its health, not 3 %.
4. **Places twice as long.** Seven packs in a field, six in a cave, five in a rescue or a shrine, three at the smith. 70 + 70 experience a level. Healing by damage halved (it grew with damage). Warrior blows +30 %.
5. **Second waves.** Two packs instead of one, and at the shrine too. The raised dead no longer borrow the master's damage: they alone were more than half of the necromancer's late damage. Great traps weaker, common monsters 1.7 times the health. The scripted player now also forges its second weapon.
6. **Day one and danger.** Two caves and a near second field on day one, elites x2 health instead of x3, monsters hit 15 % harder, the drowned bride softer (most novices fell there). Warrior 130 to 120 health, archer 95 to 105. The 353 s of idling was the scripted player stuck behind a wall, not the game.
7. **Archer and elites.** Archer weapons +20 %, knight 125 to 90 health, hours 50 s, day-one packs one larger. The bride's geysers and pools and the ossuary's heave are fairer.
8. **Money and late danger.** Smith 50/110/220 gold, half the ore, monsters hit 40 % harder than at the start while the first two great monsters hit softer. Later days ask for eight hours of places, so something is left.
9. **Lengths.** Moth, twins, king and stag shorter, hours 55 s, day-one packs one larger, mage 86 health.
10. **Early necromancer.** Lantern, scythe and dagger harder, wisps bring more of a soul, miller 6200 health. The scripted player's first guess for a visit is 1.2 hours, now that an hour is longer.
11. **Great monsters call helpers sooner** (after 3 s of walking, then every 6, instead of 7 and 11). A necromancer alone with the miller had no corpse to raise for 100 s.
12. **Warrior.** Weapons and two skills about +20 %: the helpers kept the warrior off the great monster. Bride 5700 health.

## The new week: seven maps in order

5 weeks per class (20 in all). Nothing ends the week now, so every player finishes; deaths tell the danger.

| Round | Day one, min | Other days | Week | Deaths | Growth | Longest idle, s | Novice week | Novice deaths |
|---|---|---|---|---|---|---|---|---|
| 13, structure only | 4.40 | 5.08 | 35.3 | 0.7 | 3.8 | 46 | - | - |
| 14 | 4.89 | 5.24 | 36.2 | 0.8 | 4.1 | 40 | 57.0 | 10.8 |

14. **Waves.** Fewer places in a day, so each holds more: two more waves in the field, one at the smith. Late great monsters 5 to 18 % shorter, because the hero ends the week two levels lower. The warrior's great forms and later skills hit harder. Monsters that cannot see the hero now walk round the walls to reach them, or the last of a wave was left behind a rock and the way out stayed shut.

## Harder, longer, and the body you see (rounds 15 on)

10 weeks per class and per player. Before is the published version (round 14). Four numbers: warrior / mage / archer / necromancer.

| | Before | After | Goal |
|---|---|---|---|
| Map 1, min | 4.6 / 5.1 / 4.9 / 4.9 | 6.3 / 6.8 / 6.2 / 6.3 | 6-9 |
| Week, min | 37.2 / 34.9 / 38.7 / 37.5 | 42.2 / 48.5 / 44.3 / 42.2 | 38-55 |
| Deaths, decent | 1.1 / 0.3 / 2.1 / 1.1 | 1.1 / 2.5 / 2.7 / 1.2 | 1-4 |
| Deaths, novice | 4.7 / 7.5 / 15.9 / 12.5 | 5.2 / 11.3 / 15.2 / 7.5 | 5-12 |
| Weeks finished, decent and novice | 100 % | 100 % | 80-100 % |
| Damage growth | 3.3 / 4.4 / 5.0 / 5.3 | 4.3 / 4.2 / 4.5 / 4.6 | 4-5 |
| Longest without a decision, s | 26 / 23 / 29 / 42 | 27 / 26 / 31 / 35 | under 45 |

15. **Numbers.** Monster damage 1.4 to 1.85, a level 70 + 70 to 75 + 88 experience, great monsters from map 3 on 11 to 33 % more health. Smith 60/130/260 gold and 4/8/14 ore. Warrior's first blows softer, late ones harder, so the damage grows with the week. Fixed: letting go of a charged blow threw away the skill cast with it.
16. **Mercy.** Every fall on the same map makes its monsters hit 12.5 % softer, down to half. Novices were shut in one map for 20 minutes.
17. **The drawn body.** Shots, swings, zones and skills meet the body in the picture, not a circle at its feet (sim/body.ts). Fights got easier to land, so the great monsters hit harder.
18. **More waves, tried and dropped.** Six repeats in the first field reached the length but were padding. Now those who come afterwards come as acts: a swarm from four sides, hunters, captains with their guard, or one champion as a duel. Never more than three in a place, never the same twice.
19. **Map 1.** Its field also has a chest (a second weapon) and a shrine (a bargain), each once.
20. **Classes.** Balancing by health alone had put the warrior at 74 and the archer at 150. Now warrior 112, archer 106, necromancer 94, mage 76. The archer is 8 % faster, dodges again 25 % sooner and stays untouchable longer after a hit; a shield lets 30 % through, not 20 %.

Not met: the novice archer still falls 15 times, nearly all of them to great monsters from map 3 on.

## A fall in the lair leaves you at its door

5 weeks per class and player. Walking the map again used to give a novice the levels they lacked; without it a novice archer could stay in the king's lair for ever (2 weeks of 5 did). So each fall there takes 8 % of the great monster's health, down to 44 %, and its blows go on softening to 30 %.

| | Warrior | Mage | Archer | Necromancer |
|---|---|---|---|---|
| Week, min, decent / novice | 42 / 48 | 45 / 60 | 43 / 56 | 43 / 47 |
| Deaths, decent / novice | 0.4 / 7.8 | 3.2 / 15.8 | 3.4 / 18.0 | 1.0 / 7.2 |

Every week is finished. Novice deaths went up for the mage and the archer, but each now costs one fight and not a map.

## Roads that are not alike

30 weeks per class for the decent player and 15 for the novice (`node dev/measure.mjs <class> <weeks> <player> --varied`), against the same without `--varied`, with the weight of the blows in both. Every week with the rules is finished. Of those without, one is not: necromancer, seed 27, for ever in the field of day five, on main too.

| | Warrior | Mage | Archer | Necromancer |
|---|---|---|---|---|
| Decent, falls a week, before / now | 0.9 / 0.9 | 3.1 / 1.9 | 4.2 / 3.5 | 1.5 / 1.6 |
| Decent, minutes, before / now | 41 / 35 | 44 / 38 | 44 / 38 | 42 / 36 |
| Novice, falls a week, before / now | 9.4 / 9.2 | 17.3 / 13.8 | 24.1 / 19.7 | 8.9 / 12.5 |

How alike two places are, 0 to 100 (`node dev/alike.mjs 3 decent new`): two roads 66 to 52, two places of one road 53 to 48, and pairs that are the same thing twice 16 to 0 of 210.

What brought the falls down after the first try (3.6 a week): a quarter of your health and some ore when a deed is done, fewer of them on you at once, waves that wait until you are in, and pay for those left standing.
The weight of the blows changes none of it: the same weeks without it give 1.9 falls for the decent player and 13.8 for the novice, with it 1.9 and 13.9.
Not met: the week is 6 minutes shorter. Its first day lasts 6 minutes, at the edge of the 6 to 9.

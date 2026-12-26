# SEVEN DAYS OWED

Approved by the user on 2026-12-22, with sprites drawn by Codex (Astra). Lines marked *(my guess)* were shown and accepted.

You died. Death lends you seven days, and wants seven great monsters' souls in return.

**In your words** (user, 2026-12-22, Catalan):
- "algo tipo pixel art que ets un guerrer o mag o etc i has de guanyar skills i matat monstres per aconseguir algo i fer una historia"
- "posa diferents armes i tot que cada classe tingui diferents i pugui millorarlos o aconseguir dissenys xulos amb mes caracteristiques"
- Picked from options: the pact with Death, real-time action seen from above, and all four classes.

**The player:** warrior, mage, archer or necromancer, chosen at the start. Should feel stronger on every map, and more afraid of what waits at the end of it.

## Classes and weapons

Each class has its own four weapons, and no other class can use them. A weapon changes how you attack, not only the damage. *(The weapons themselves are my guess.)*

| Class | Plays like | Weapons |
|---|---|---|
| Warrior | holds the line, blocks and parries | sword and shield · greatsword · twin axes · war hammer |
| Mage | big damage, fragile | fire staff · frost wand · storm orb · rune tome |
| Archer | fast, fights from afar, traps | longbow · crossbow · twin daggers · trap launcher |
| Necromancer | raises what it kills | bone scythe · soul lantern · grave bell · blood dagger |

**Finding them:** you start with one; the others come from chests, elite monsters and the blacksmith. You carry two and swap in a fight.

**Improving them** *(my guess)*:
1. **Forge levels, +1 to +3.** Paid with ore and gold at the blacksmith. Each level changes how the weapon looks, not only its numbers.
2. **Traits.** Found weapons roll one or two: burns, chains to a second enemy, heals on kill, longer dodge after a hit. The blacksmith can replace one.
3. **Great forms.** Each great monster leaves a relic. Two relics turn one +3 weapon into its great form: a new design, a new glow and a new special attack. Seven relics make three great forms at most, and your class has four weapons, so you choose.

## A day is a map (changed by the user on 2026-12-22)

"Ha de ser ben definit: primer mapa 1, després 2, després 3… i fins que no acabes un mapa no pots saltar al següent."

- Seven maps in a fixed order. Each is a short road of 3-4 steps, the same every time: a fight, then a cave, a rescue or a shrine, the blacksmith, and the great monster.
- **Each road has one idea, and each of its three places turns it another way**, so no two places of the first six roads ask for the same thing (below). The last road mixes three of them, others every week.
- **Once on each road its great monster comes to look at you**, when a gate has just opened. You may leave at once. If you stay, what it loses there (up to 15 % of its health) it has lost for its lair too.
- The next map opens only when this map's great monster is dead. No choosing where to go, no hours to spend.
- **At the end of the map:** the great monster. Its body and an ember shape on the ground announce each blow, and it changes at half health.
- The week lasts about 35-50 minutes.

| Road | First place | Second | Third |
|---|---|---|---|
| 1 Village | a plain fight, to learn | catch the thief who has the key: it passes on four times | a plain fight |
| 2 Graveyard | stand on each grave until it closes | closed ones open again: have all shut at once | they must fall on top of the pit, to fill it |
| 3 Marsh | follow a light that walks | you carry the flame and it burns down: from lamp to lamp | from island to island before the water rises. It drowns them too |
| 4 Wood | the dark comes behind you | it comes from every side: each one that falls gives light back | a rest by the fire |
| 5 Crypt | two captains must fall together | only one of the two is flesh, the other is stone, and they change | cut the cords that hold him up, then him |
| 6 Moor | hold the circle | they come for the captive, not for you | the fire jumps between two circles |

A place shows its goal first: the view goes there for a second while the world waits (any key ends it). The rules are in `src/sim/roads.ts`, and `?roads=today` plays the week without any of this.

## Skills

- **Level up:** choose one of three cards from the class's own skills, about every 2-3 minutes.
- **Each great monster's soul** unlocks a new active skill before Death takes it. Four active skills on the bar.
- **Each class has its own fuel:** warrior, rage from fighting close; mage, mana; archer, focus from keeping distance; necromancer, corpses to raise or blow up. The necromancer also attacks and orders the dead where to go, up to five at once.

## Win and lose

- **Win:** hand over the seven souls. The last one comes with a choice about the pact.
- **Dying** wakes you at the start of the place where you fell, or at the door of the lair if the great monster killed you. No place is ever skipped, and what was given once stays given. You keep levels, skills, weapons, gold and ore. Death says something each time.
- **No game over:** you repeat the place until you get through it.
- **Escalation:** each map is darker, with new monsters and shorter warnings. Danger marks never get darker.

## Like these, and why they work

Hades (one of three, and the weapon changes the verbs), Death's Door (short, bosses that read clearly), Halls of Torment (bosses change the build). Patterns only; sources in `design/research.md`.

## Looks and sounds like

Detailed pixel art seen from above. Teal is your soul and your magic; ember is danger. Four target shots in `design/look/refs/`: start, fight, boss, title. Dark music that gains a layer each day, a bell at dusk, and a sound on every hit. What kills a monster shows in how it dies, and each of the sixteen weapons has a death of its own: the sword cuts along the line of that very swing, the hammer flattens, the frost wand freezes and breaks, the lantern pulls the soul out. The teal of its soul shows in every one.

## Plays on

Computer with keyboard and mouse (pointer captured, the mouse aims), plus on-screen controls on touch. Catalan, Spanish and English. Saves every few seconds and on leaving, down to the spot where you stand. *(my guess, as in the other games)*

## First version, riskiest first

1. Combat: move, attack, dodge, readable enemies
2. Four classes with their fuel and skills
3. The seven maps in order
4. Seven great monsters
5. Sixteen weapons: forge, traits, great forms
6. The story with Death and the ending
7. Title screen, menus, sound, saving

**Not in it:** multiplayer, open world, crafting beyond the blacksmith, voices, cinematics.
**The first grey box must answer:** is one warrior against five monsters fun for three minutes, with no story or loot?
**We rethink if:** repeating a map after dying feels like a chore, or two classes feel the same.
**Goal of the fun pass:** the scripted player beats day one in 6-9 minutes, with never more than 60 s without a decision.
**State for tests:** day, step, souls, class, level, hp, fuel, weapons, skills, enemies, boss, won

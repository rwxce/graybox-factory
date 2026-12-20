# Spook Heist — genre research

Written for the new design: first-person horror heist with spell-casting. It replaces the research for the older 2D comedy version. Method: `skills/genre-research/SKILL.md`, sections 1-5. Numbers come from web searches in December 2026. Each number has its source; third-party estimates are marked **(est.)**. Descriptions of mechanics come from the sources plus general knowledge of the games. They are not measurements.

## 1. The kind of game

**Labels:** first-person horror · stealth heist · museum at night · spell-casting skill minigames

**Fantasy:** *"A witch-thief alone in a dark museum lit only by emergency lights: I curse the art so it terrifies the guards, and walk out with the piece."*

**Current design (input):** First person in low light: emergency lights and a fingertip light spell. You hex paintings, statues and exhibits through a short skill minigame (rune, key sequence or osu!-style timing circle). Spellbooks found in the museum unlock new hexes. A hexed piece scares a guard who passes it, the guard flees, and the route opens so you can steal the piece. Guards chase you if they see you, and a warning fires when one is close. There are hiding places and an invisibility cloak. A black cat comes up to you and gives hints.

## 2. The hits

| Game | Team | Numbers (source) |
|---|---|---|
| Thief: The Dark Project (1998) — the classic that started the kind | Looking Glass (studio) | ~500k units by 2000, the studio's best seller ([PC Gamer](https://pcgamer.com/20-years-ago-thief-the-dark-project-defined-the-stealth-game), [VGChartz](https://www.vgchartz.com/game/7298/thief-the-dark-project/sales)) |
| Dishonored (2012) | Arkane (large) | ~5.8M copies **(est.)**, series ~8M **(est.)** ([levvvel](https://levvvel.com/dishonored-statistics/)); Bethesda: "far exceeding" forecasts ([PC Gamer](https://www.pcgamer.com/bethesda-talk-up-dishonoreds-sales)) |
| Hitman: World of Assassination | IOI (large) | 75M+ players (Jan 2025; players, not sales) ([Game Developer](https://gamedeveloper.com/business/hitman-world-of-assassination-tops-75-million-players)) |
| Thief Simulator (2018) | Noble Muffins (small internal PlayWay team) | 2.1M+ copies (2021) ([Shazoo](https://shazoo.ru/2021/09/29/116138/prodazhi-simulyatora-vora-thief-simulator-prevysili-2-milliona-kopij)); ~39k Steam reviews, Very Positive ([Steambase](https://steambase.io/games/thief-simulator/reviews)); paid back ~300k PLN in 24 h ([PlayWay report](https://gameindustrylibrary.com/documents/raport-bie-cy-nr-59-20-popremierowy-raport-sprzeda-owy-dot-gry-thief-simulator)) |
| Amnesia: The Dark Descent (2010) | Frictional (small studio) | 920k–1.4M units by 2012, by Frictional's own pessimistic and optimistic counts ([Game Developer postmortem](https://www.gamedeveloper.com/production/amnesia-two-years-later), [PCGamesN](https://www.pcgamesn.com/indie/frictional-games-optimistically-speaking-amnesia-has-sold-almost-14-million-units)) |
| **Granny (2017)** | **DVloper, solo** | 100M–480M mobile downloads; fandom wiki figures conflict, **(est., unverified)** ([Granny wiki](https://granny.fandom.com/wiki/Granny_(game))) |
| Hello Neighbor (2017) | Dynamic Pixels / tinyBuild | franchise 30M+ downloads/players (2020) ([GamesBeat](https://gamesbeat.com/tinybuild-hello-neighbor-indie-game-hits-30-million-downloads/)); 100k Steam copies in one week in 2026 ([tinyBuild](https://www.tinybuild.com/single-post/8-years-later-hello-neighbor-breaks-ccu-record-ships-100k-units-in-a-week-on-steam-why)) |
| **Phasmophobia (2020)** | **Kinetic Games, small UK indie** | 25M+ sold ([KitGuru](https://www.kitguru.net/tech-news/mustafa-mahmoud/phasmophobia-hits-new-sales-milestone-with-over-25-million-copies-sold)); peak 112,717 CCU ([PCGamesN](https://www.pcgamesn.com/phasmophobia/steam-concurrent-players-halloween)); ~835k reviews **(tracker est.)** ([Steambase](https://steambase.io/games/phasmophobia/reviews)) |
| **The Mortuary Assistant (2022)** | **Brian Clarke / DarkStone Digital, solo** | 7.2k reviews → 210k–430k copies **(est., Boxleiter)** ([Steam Page Analyzer](https://www.steampageanalyzer.com/games/1295920), [Raijin](https://raijin.gg/app/1295920/The_Mortuary_Assistant)); Steam bestseller at launch ([GamesRadar](https://gamesradar.com/the-mortuary-assistant-looks-terrifying-and-disgusting-but-its-flying-up-the-steam-charts)) |
| **Dark Deception (2018)** | **Glowstick Entertainment, small indie** | ~22–24k reviews, 89% positive ([SteamDB](https://steamdb.info/app/332950/graphs), [Steambase](https://steambase.io/games/dark-deception/reviews)) |
| **Pacify (2019)** | **Shawn Hitchcock, solo** | ~33k reviews, 86% positive, $4.99 ([Steam](https://store.steampowered.com/app/967050/Pacify/)) |
| **Untitled Goose Game (2019)** | **House House, 4 people** (Wikipedia: the first hire after launch was the fifth member) | 1M+ in ~3 months ([Engadget](https://www.engadget.com/2019-12-31-untitled-goose-game-1-million-copies-sold.html), [House House](https://en.wikipedia.org/wiki/House_House)) |
| Ghost Master (2003) — scaring humans as the goal | Sick Puppies (small) | Metacritic 81 (PC); GameSpot game of the month ([Wikipedia](https://en.wikipedia.org/wiki/Ghost_Master), [GameSpot](https://www.gamespot.com/reviews/ghost-master-review/1900-6074005/)) |

**Spell-input references** (each is the minigame side, not the whole genre):

| Game | Input | Numbers (source) |
|---|---|---|
| Magicka (2011), Arrowhead (small) | Queue of 8 element keys (QWER/ASDF) combined into spells; you can backfire and hurt yourself | 1.3M core copies in the first year ([Game Developer](https://gamedeveloper.com/business/-i-magicka-i-sells-1-3m-copies-4m-dlc-packs-worldwide)) |
| Arx Fatalis (2002) | Ctrl + draw runes with the mouse; up to 3 spells can be pre-cast | Recognition is "finicky" and strict, which players complained about ([GOG forum](https://gog.com/forum/arx_fatalis/is_there_any_way_to_make_casting_more_responsive), [Wikipedia](https://EN.wikipedia.com/wiki/Arx_Fatalis)) |
| Crypt of the NecroDancer (2015), Brace Yourself (small) | Every move falls on the beat | ~26k reviews, 96% positive; ~1.3M copies **(est.)** ([games-stats](https://games-stats.com/steam/game/crypt-of-the-necrodancer/), [gamerevenuedata](https://gamerevenuedata.pages.dev/games/crypt-of-the-necrodancer/)) |
| Typing of the Dead: Overkill (2013) | Type the word to shoot the zombie in front of you | ~2.4k English reviews, 87% positive ([Steam](https://store.steampowered.com/app/246580/The_Typing_of_The_Dead_Overkill/)) |

## 3. Each one taken apart

**Thief: The Dark Project.** *Core loop:* move from shadow to shadow, take the loot, reach the exit. *Every 10-60 s:* read the light gem, put out a torch with a water arrow, time a guard's patrol, pick a lock while the guard is turned away. *Rule:* light and sound reveal you. The light gem shows your visibility and floor surfaces set your noise. *Losing:* guards fight you and you are weak, so you die and reload. Higher difficulty adds "no kills" objectives. *What runs out:* water and moss arrows, health. *Escalation:* missions get bigger, undead and magic enemies appear, difficulty adds objectives. *Threat:* mostly heard ("guard barks", footsteps) before it is seen. *Length:* missions of 30-90 min. *Why it spread:* it invented a genre. People remember the overheard guard chatter and the zombie levels.

**Dishonored.** *Core loop:* infiltrate the district, deal with the target (lethally or not), get out. *Every 10-60 s:* Blink to a ledge, peek with Dark Vision, choose to choke, sleep-dart or avoid each guard. *Rule:* guards have vision cones, alert states and sound radius. Chaos (how many you kill) changes the world. *Losing:* death, or a high-chaos dark ending. *What runs out:* mana (slow refill, potions), sleep darts, Blink charges. *Escalation:* tall guards, Overseers who cancel magic, walls of light. *Threat:* seen, with a detection indicator. *Length:* 30-90 min missions. *Why it spread:* creative power combos and ghost/no-kill runs.

**Hitman (WoA).** *Core loop:* study a sandbox level, set up a target's death, escape. *Every 10-60 s:* eavesdrop, change disguise, put a poison or prop on a route, wait for the target to arrive. *Rule:* NPCs follow readable fixed routines, so a trap placed on a routine always fires. *Losing:* spotted, then combat, then death or a worse score. *What runs out:* tools in your loadout, disguise trust. *Escalation:* Master difficulty, Elusive Targets (one try only). *Threat:* seen, with a suspicion meter. *Length:* 20-60 min per level, replayed many times. *Why it spread:* "accident" kills you set up yourself. **Pattern for us:** a hex placed on a guard's route is a Hitman trap.

**Thief Simulator.** *Core loop:* case a house in daytime, rob it at night, fence the goods, upgrade. *Every 10-60 s:* watch the owners' schedule, pick a lock (minigame), choose what to carry, run before the police arrive. *Rule:* residents follow schedules and react to noise. *Losing:* caught, then police and lost loot. *What runs out:* time before residents return, bag space. *Escalation:* richer houses, alarms and cameras, new tools. *Threat:* seen, with a noise and alert meter. *Length:* 10-20 min per job. *Why it spread:* streamers got chased by home-owners, and the fantasy is easy to understand.

**Amnesia: The Dark Descent.** *Core loop:* explore, solve a puzzle, hide from the monster. *Every 10-60 s:* choose between light and dark (lantern oil vs sanity), close doors, hide in a closet, decide whether to look at the monster. *Rule:* looking at the monster and staying in the dark both drain sanity, and light can reveal you. *Losing:* the monster kills you, then you go back to a checkpoint. *What runs out:* oil, tinderboxes, sanity. *Escalation:* new areas, more pursuers. *Threat:* mostly heard and half-seen, because looking costs you. *Length:* 8-10 h. *Why it spread:* Let's Plays of screaming players (PewDiePie). **Pattern for us:** our fingertip light should be Amnesia's lantern, with light as a resource that also puts you at risk.

**Granny (solo).** *Core loop:* find the keys and tools to unlock the exit door within 5 days. *Every 10-60 s:* listen for her, sneak, pick up an item, hide under a bed, avoid dropping things. *Rule:* she hears every noise you make (a dropped item, a creaking floor) and comes to the sound. *Losing:* caught = lose one of 5 days. The 5th capture is a bad ending. *What runs out:* the days (lives). *Escalation:* harder modes, and items spawn in random places. *Threat:* heard first (footsteps and her voice), then seen chasing you. *Length:* 10-60 min per run. *Why it spread:* children's YouTube and mobile, jump scares when she catches you.

**Hello Neighbor.** *Core loop:* break into the neighbour's house. He learns your routes. *Every 10-60 s:* plan a route, create a distraction, throw objects, run. *Rule:* the AI adapts: he puts cameras and traps where you came in before. *Losing:* caught = sent back home, with the house changed. *What runs out:* not much. Time is lost when he catches you. *Escalation:* acts, plus the AI adapting. *Threat:* seen, with chase music. *Length:* 3-5 h. *Why it spread:* the mystery and the chases. **Pattern for us:** guards who adapt (move to a piece that was hexed before, become immune) keep the second half fresh.

**Phasmophobia (small).** *Core loop:* investigate a haunted site, collect 3 pieces of evidence, identify the ghost type, leave. *Every 10-60 s:* check EMF or the thermometer, use the spirit box, set up cameras, watch sanity, and run or hide when the ghost hunts. *Rule:* each ghost type gives 3 evidences and has its own behaviour, and hunts start when sanity is low. *Losing:* killed in a hunt, which loses your gear. A wrong identification loses the payout. *What runs out:* sanity (team), sanity pills, time. *Escalation:* difficulty settings, bigger maps, ghost types with tells. *Threat:* heard (steps, voice) and half-seen (flickering). The ghost can reach you. *Length:* 10-25 min per contract. *Why it spread:* voice-recognition jump scares and co-op screams on Twitch. **Pattern:** short contracts, a random ghost each run, evidence deduction.

**The Mortuary Assistant (solo).** *Core loop:* embalm bodies as a step-by-step task while working out which demon possesses you and which body it is in. *Every 10-60 s:* run the embalming steps (mouse-gesture tasks), find sigils with lettering strips, react to hauntings. *Rule:* find 4 sigils, put them on the Mark, mark the right body and burn it. *Losing:* possession, which rises with time and with each scare you witness, or a wrong body or wrong sigils, both of which give a bad ending ([TouchTapPlay](https://www.touchtapplay.com/how-to-get-all-endings-in-the-mortuary-assistant/)). *What runs out:* time before possession. *Escalation:* scares get more aggressive within a shift. *Threat:* half-seen (figures in doorways), audio. *Length:* 45-90 min per shift. Each shift has a random demon and haunting set. *Why it spread:* scares that hit while your hands are busy with a task. **Pattern:** a skill task you must finish while the threat closes in. This is exactly our hex minigame.

**Dark Deception (small).** *Core loop:* collect all the shards in a maze while monsters chase you. *Every 10-60 s:* choose a corridor, use a power-up (speed, invisibility, telefrag), avoid the monster's line of sight. *Rule:* each chapter's monster has a different hunting behaviour. *Losing:* caught = restart the level. *What runs out:* power-up charges. *Escalation:* the last shards bring a speed-up and extra monsters. *Threat:* seen and heard, with chase music. *Length:* 5-15 min per level. *Why it spread:* monster mascots and chase panic. **Pattern:** collecting the final items speeds up the chase; invisibility as a power with charges.

**Pacify (solo).** *Core loop:* collect dolls and burn them to calm a ghost girl who is hunting you. *Every 10-60 s:* grab a doll, throw it to distract her, hide, run. *Rule:* toys calm and distract her; the more dolls you burn, the more aggressive she gets. *Losing:* caught (a co-op player can revive you). *What runs out:* a timer, toys. *Escalation:* the ghost speeds up as you progress. *Length:* 20-40 min. *Why it spread:* cheap co-op screaming for streamers.

**Untitled Goose Game (4 people).** *Core loop:* a to-do list of pranks on villagers. *Every 10-60 s:* watch an NPC, place an object, honk, steal, run. *Rule:* NPCs have predictable reactions and chase you to take their item back. *Losing:* soft. They take the item back, and you retry. *What runs out:* nothing. *Escalation:* new areas and combined pranks. *Threat:* comic chase. *Length:* 2-4 h. *Why it spread:* clips of the goose stealing the gardener's things, and the "honk" meme. **Pattern:** set-up → NPC walks into it → payoff, with a checklist of goals.

**Ghost Master.** *Core loop:* place haunters on rooms and objects and scare all the humans out. *Every 10-60 s:* choose which power to use on whom, and spend plasm. *Rule:* fear makes humans flee. Some are resistant, and too much fear in one place drives them mad. Scaring humans **produces plasm**, and powers **cost plasm** ([Wikipedia](https://en.wikipedia.org/wiki/Ghost_Master)). *Losing:* run out of plasm, or the humans call ghostbusters who catch your haunters. *Escalation:* tougher humans and new haunters. *Why it worked:* scaring people is the economy itself. **This is the closest match to our hex-to-scare loop.**

**Spell-input references.**
- **Magicka:** you queue elements from the keyboard and combine them. Fast, readable, with room for mistakes that backfire. Short sequences (2-5 keys) work in real time.
- **Arx Fatalis:** drawing runes with the mouse is atmospheric, but the recognition annoyed people. Pre-casting helped. **Lesson:** keep recognition tolerant and let the player prepare spells in a safe place.
- **NecroDancer:** a rhythm input that keeps time running and makes every action a timing decision.
- **Typing of the Dead:** a skill input done *while* the threat moves toward you, so getting it wrong costs time, and time is danger.

## 4. Pattern table

| Pattern | Games that have it | Verdict |
|---|---|---|
| A threat that can reach you, mostly heard or half-seen before it is seen | Thief, Amnesia, Granny, Phasmo, Mortuary, Dark Deception, Pacify, Hello Neighbor | **Requirement** |
| A readable detection rule (light, sound, line of sight, schedule) that you learn and then doubt | Thief, Dishonored, Hitman, Thief Sim, Granny, Amnesia, Hello Neighbor | **Requirement** |
| A real fail with a cost (life, day, loot, ending) | all except Goose | **Requirement** |
| Something limited to spend | Thief, Dishonored, Amnesia, Granny, Phasmo, Mortuary, Dark Deception, Ghost Master, Thief Sim | **Requirement** |
| Light is both a resource and a risk | Thief, Amnesia, Phasmo, Mortuary | **Requirement** (our emergency lights and fingertip light) |
| Set-up then payoff on NPC routines (place a trap, wait for the victim) | Hitman, Goose, Ghost Master, Thief Sim | **Requirement** (it is our core: the hex as a trap) |
| A skill task done *while* the threat moves | Mortuary, Typing of the Dead, Thief Sim (lockpicking), Granny (fiddly items) | **Requirement** for our minigame |
| Escalation within a run (the final items speed up the chase) and between runs | Dark Deception, Pacify, Mortuary, Granny, Phasmo, Hello Neighbor | **Requirement** |
| Randomness so runs differ (target, items, ghost type) | Phasmo, Mortuary, Granny, Thief Sim | **Requirement** |
| Short sessions (10-30 min) | Phasmo, Granny, Dark Deception, Pacify, Thief Sim | **Requirement** (browser) |
| Scaring produces the resource you spend | Ghost Master (and Phasmo the other way round: sanity drain) | Strong fit; recommended |
| A streamer moment: a chase or a scream | Phasmo, Granny, Pacify, Dark Deception, Hello Neighbor, Goose (comic) | **Requirement** |

## 5. Check against our design

| Check | Our game |
|---|---|
| What does the player **decide** every 10-60 s? | Partly. Which piece to hex, when to cast, hide or run. **Missing:** casting costs nothing and carries no risk, so "when to cast" is not yet a decision. |
| Which **rule** do they learn, and how is it tested? | **Missing.** There is no explicit guard perception rule (light? sound? cone?) and no rule for which hex scares which guard. |
| How can they **lose**, and what does it cost? | **Missing.** "Guards chase you" has no defined outcome. |
| What **runs out**? | **Missing.** No mana, no light budget, no cloak limit, no time limit. |
| How does it **escalate**? | Partly (new hexes from spellbooks). **Missing:** the threat gets no harder. Guards do not adapt or multiply, and lights do not go out. |
| What is **different** on a second run? | **Missing.** Nothing random is defined. |
| Longest stretch with **no decision**? | At risk. Walking between exhibits and carrying the loot out. Carrying is not designed yet. |
| Which **moment** would someone clip? | Good candidates: a guard screaming and fleeing a painting that comes alive; a guard turning round mid-cast. They need a stake (the risk of being caught) to be worth clipping. |
| Does every fear/reward/story idea **ask the player to do something**? | The cat only gives hints, which is passive. The warning when a guard is close is passive. The emergency lights are only mood unless they matter to detection. |

### Proposed changes (each fills a gap above)

1. **Mana = "Dread", earned by scaring** (from Ghost Master's plasm). Hexes cost Dread. Each scared guard refills it. The fingertip light and the cloak drain it every second. This is the thing that runs out, and it pushes the player to keep scaring.
2. **The light rule** (Thief light gem, Amnesia lantern). Guards see you in emergency-light pools and in your own fingertip light. You see almost nothing without the light. Show a visibility gem on screen. The guard's torch cone is half-seen threat.
3. **The sound rule** (Granny). Running, knocking over objects and **a failed minigame (loud backfire, from Magicka)** make noise that guards walk to. A cast takes 2-5 s in real time while guards keep moving (Mortuary, Typing of the Dead), so each cast is a timing decision.
4. **A real fail state** (Granny's 5 days). Caught = lose 1 of 3 "nights" and the run restarts the night with the museum reshuffled. Being spotted raises a museum alarm level; at max, a 60 s lockdown countdown to the exit.
5. **Readable guard routines plus fear rules** (Hitman, Goose). Guards walk visible loops. Each hex scares a guard only if the guard *looks at* the piece in passing. A scared guard flees for ~20-30 s, then comes back **more alert and avoids that piece** (Hello Neighbor adapting). This gives a window to steal in. Some guards are skeptics: immune to one hex school (Ghost Master's resistant humans).
6. **Carrying the loot is a phase.** Stolen pieces are heavy: slower, noisier, and the light can't be used. As in Dark Deception, the last piece speeds up the hunt and puts out emergency lights, so getting out is the climax.
7. **Randomness per run.** A random target list (2-4 pieces), random spellbook spots, patrol routes picked from a set, and which guard is the skeptic (Phasmo, Mortuary).
8. **Keep spell input tolerant** (Arx lesson). Use one input type per hex school, 2-5 s long. Allow **pre-casting** one hex in a safe spot at extra Dread cost.
9. **Make the cat ask for something.** The cat reveals the next guard's route or the skeptic only if you follow it, or feed it Dread. It can also meow and give you away if ignored. Make the "guard close" warning something you act on (e.g., the cat's hiss gives you 2 s to hide).
10. **Cloak = charges, not a toggle** (Dark Deception power-ups): e.g., 3 charges per night of ~6 s each, plus Dread drain.
11. **Session length:** 3 nights of 8-12 min each, more guards and fewer working lights each night.

**Question for the user (it changes what the game is):** in the current fantasy the *player* is the scary one. The research shows horror hits need a threat that can reach the player (Granny, Phasmo, Amnesia). Guards alone may feel like stealth, not horror. One option: hexes are unstable, so a hexed piece left too long turns on *anyone* nearby, the witch included. Another: something in the museum is truly haunted and hunts the player when the Dread level gets high (a Phasmophobia-style hunt threshold). Which way should it go?

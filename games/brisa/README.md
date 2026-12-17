# BRISA · The Seventh Pulse

Six sleepers aboard an orbital vessel. Seven heartbeats.

BRISA is a single-player 3D mystery for desktop and mobile browsers. Restore four ship systems and fly toward Lumen. Solve four more puzzles along the way to build NOVA. Four optional crew notes and three bodies tell the story of the Nacre incident. Save each entry to hear from Evan Ward in the lower dialogue bar. Tap anywhere or press E, Enter or Space to reveal the rest of the line, then advance. The soft typing ticks follow the sound toggle. The journal orders evidence by time. Collect all seven entries to unlock an extra ending passage.

## Play

Use a WebGL 2 browser. From the game directory, run `npm ci` and `npm run dev -- --host`. Open the URL printed by Vite, using the network URL for a phone on the same trusted network. For a standalone desktop copy, run `npm run build` and open `dist/Brisa.html`. The file includes the astronaut model and fonts.

Choose Catalan, Spanish or English on the Make Games AI home page. Without a saved preference, BRISA follows the browser language and falls back to English.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Walk | WASD or arrow keys | Drag the left joystick |
| Run | Hold Shift while moving | Push the joystick near its outer edge |
| Use a console, read a record, enter or leave a locker | E | Tap the illuminated object or the action button |
| View progress, assemble or use NOVA | F | Tap the NOVA control |
| Open the map and log | M | Tap the map or mission |
| Pause | Escape | Tap pause |

The pilot now walks and runs more slowly, especially on stairs. Allow a moment to accelerate when you start moving. Footsteps are quiet so you can hear the ship around you. Sound starts on the first input.

## Find a route to the bridge

Tap the mission for seven seconds of directional help. The same cue appears after eighteen seconds of movement without progress. Open the map to see the same route as a dashed line. Dark areas brighten as you explore them. Locker and unread record symbols appear in discovered rooms. Open the journal from the expanded map. The initial briefing is also available from Pause.

1. **Reactor, deck C.** Collect the crew quarters part on B and the workshop part on C. Route power across nine tiles in the engine room.
2. **Hydroponics, deck B.** Cross cargo and climb the medical stairs. Pass the infirmary and balance the water supply.
3. **Radio, deck A.** Take the forward stairs, recover the lab part and tune the signal.
4. **Bridge, deck A.** Go past the observatory, calibrate the radar, assemble NOVA and face the pursuer.
5. **Cockpit, deck A.** After the encounter, take the newly unlocked door on the forward starboard side. Choose Port Vela or Sira Bay and confirm the course. Both routes converge at the Vesper distress signal.

Restoring power wakes the pursuer. It follows corridors, opens shutters and searches the last place it saw you. Break sight around a corner or take a service passage. The old stun pulse is gone.

Each creature starts patrolling a random compartment away from the player. Footsteps get louder as it approaches and stop when it stands still. Both creatures pursue immediately on sight. Sprinting carries farther. If the creature loses sight of you, it investigates footfalls and can use service ducts to cut ahead.

**Green bars mark lockers.** Approach one and interact to hide. You can see through the slats while the creature keeps moving. Wait for it to pass, then interact again to leave. Opening a puzzle or the log pauses the chase. Getting caught returns you to a checkpoint with your records and parts intact.

## NOVA puzzles

The mission route automatically includes the three parts. Older saves can recover missing parts before calibrating the radar.

| Location | Puzzle |
| --- | --- |
| Crew quarters, B | Restore links by pairing matching symbols across the panel. |
| Workshop, C | Release the latches by turning each needle toward its amber marker. |
| Laboratory, A | Decode the log by repeating the displayed sequence from left to right. |
| NOVA control, after calibrating the radar | Synchronize the crystals. Each tap changes both the selected crystal and its neighbor. Light all three. |

Once assembled, NOVA tracks the visible creature and fires automatically at close range. Tap **Fire** or press F to shoot during the brief lock-on window. After impact, listen to Evan and proceed to the cockpit.

## Finale and accessibility

After confirming a port, the camera pulls back from the decks as the hull seals. Brisa approaches Lumen and cuts its engines when a derelict appears. Advance the final dialogue to board Vesper or open the journal. You can also board from the completed BRISA journal.

## Chapter II · Vesper

Investigate an unknown crew and their planetary survey. Four clues and one medical timeline lead to the central relay. Follow the outer diagonals or use the radial tunnels to avoid the six-legged collector. Both decisions return you to the cleared BRISA cockpit without overwriting the first campaign. Finish the debrief to fly to Lumen and watch the evacuation from orbit. The closing shot offers replay and journal controls. Each ship has its own save and journal in the current browser. Append `?chapter=2` or `?chapter=1` to select a ship directly.

On both ships, saving an entry removes the interaction prompt and marks the discovery on the map. Reread it in the journal.

Enable **Reduce jump scares** in the pause menu to suppress visor close-ups, the corridor apparition and the chase impact sound. The system reduced-motion preference also enables this mode and takes the exterior sequence directly to its final view.

Browser storage keeps mission progress, position, records, NOVA parts, explored areas, locker state and the pursuer's defeat. Starting over clears the run.

## Development and tests

The game uses TypeScript, Three.js, Web Audio and Vite. Edit `src/decks.ts` to change the walkable grid, map, stations, lockers and caches. `src/looks.ts` holds the light and the surfaces: every lamp and console lights its room, worked out once at load, and the edges, scratches and damp patches are drawn in the shader, with no image files. `src/night.ts` adds the glow, the contact shadows and the final colour, and lowers its own quality when the game runs slowly. The astronaut ships as a GLB. To regenerate it, run `blender --background --factory-startup --python tools/pilot.py` from the game directory.

After changing how the game looks, run `node tools/clips.mjs` to film the briefing clips and the website pictures again. It needs ffmpeg.

Use Node.js 22.18+ and install Chromium with `npx playwright install chromium`. Keep Vite running on port 5173 for the browser checks, or set `GAME_URL` to another served build. Run these commands in a second terminal from the game directory.

| Command | Coverage |
| --- | --- |
| `npm run build` | Type checking, production bundle and standalone HTML |
| `node --experimental-strip-types tools/geometry.mjs` | Route connectivity, floor heights and shutter clearance in both directions |
| `npm test` | Joystick, keyboard, reload, four main puzzles and exterior finale |
| `node tools/touch.mjs` | Touch interaction and record persistence |
| `node tools/mix.mjs` | Offline audio levels, mute recovery and peak headroom |
| `node tools/dialogue.mjs` | Save flow, portrait, text pagination and objective room highlights across three languages |
| `node tools/story.mjs` | Body investigation, reflections, journal, automatic shot and complete archive ending |
| `node tools/hunt.mjs` | Walking and sprinting encounters on all four routes, safe duct entrances |
| `node tools/pursuit.mjs` | Chase without a stun pulse, capture and checkpoint recovery |
| `node tools/survival.mjs` | Locker entry, movement lock, reload, exit, four NOVA puzzles and persistent defeat |
| `node tools/darkness.mjs` | Visor encounter and reduced-motion behavior |
| `node tools/filed.mjs` | Saved notes and bodies stay inactive after reload |
| `node tools/home.mjs` | Lumen approach, evacuation, final dialogue, replay and journal |
| `node tools/vesper.mjs` | Boarding, sector clues, medical timeline, both decisions and return to BRISA |
| `node tools/ending.mjs` | Exterior sequence, orientation changes, replay and return to the log |
| `node tools/alignment.mjs` | Measure cable and plot endpoints across four viewport sizes |
| `node tools/atlas.mjs` | Briefing, interactive records, exploration, persistence and map |
| `node tools/locker.mjs` | First-person concealment, search and exit |
| `node tools/navigation.mjs` | Workshop turns, turbine corridor, reactor approach and handoff |
| `node --experimental-strip-types tools/routes.mjs` | Check route continuity from every walkable cell |
| `node tools/hints.mjs` | Hidden by default, requested hint expiry and automatic help |

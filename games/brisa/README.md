# BRISA · The Seventh Pulse

Six sleepers aboard an orbital vessel. Seven heartbeats.

BRISA is a single-player 3D mystery for desktop and mobile browsers. Restore four ship systems to reach orbit. Along the way, you can recover four crew records and solve four extra puzzles to build NOVA.

## Play

Use a WebGL 2 browser. From the game directory, run `npm ci` and `npm run dev -- --host`. Open the URL printed by Vite, using the network URL for a phone on the same trusted network. For a standalone desktop copy, run `npm run build` and open `dist/Brisa.html`. The file includes the astronaut model and fonts.

Choose Catalan, Spanish or English on the Make Games AI home page. Without a saved preference, BRISA follows the browser language and falls back to English.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Walk | WASD or arrow keys | Drag the left joystick |
| Run | Hold Shift while moving | Push the joystick near its outer edge |
| Use a console, read a record, enter or leave a locker | E | Tap the action shown |
| Track parts, assemble or use NOVA | F | Tap the NOVA control |
| Open the map and log | M | Tap the map or mission |
| Pause | Escape | Tap pause |

The pilot now walks and runs more slowly, especially on stairs. Allow a moment to accelerate when you start moving. Footsteps are quiet so you can hear the ship around you. Sound starts on the first input.

## Find a route to the bridge

Follow the dashed line on the map. Amber stairs connect the three decks.

1. **Reactor, deck C.** Leave cryogenics on B, cross the mess hall and take the aft stairs down. Route power across nine tiles in the engine room.
2. **Hydroponics, deck B.** Cross cargo and climb the medical stairs. Pass the infirmary and balance the water supply.
3. **Radio, deck A.** Take the forward stairs and tune the signal.
4. **Bridge, deck A.** Go past the observatory and plot a course.

Restoring power wakes the pursuer. It follows corridors, opens shutters and searches the last place it saw you. Break sight around a corner or take a service passage. The old stun pulse is gone.

**Green bars mark lockers.** Approach one and interact to hide. You can see through the slats while the creature keeps moving. Wait for it to pass, then interact again to leave. Opening a puzzle or the log pauses the chase. Getting caught returns you to a checkpoint with your records and parts intact.

## Optional NOVA puzzles

Open NOVA and choose a room to replace the mission route with directions to a gold diamond. Select **Track mission** to switch back. Collect the first three parts in any order.

| Location | Puzzle |
| --- | --- |
| Crew quarters, B | Restore links by pairing matching symbols across the panel. |
| Workshop, C | Release the latches by turning each needle toward its amber marker. |
| Laboratory, A | Decode the log by repeating the displayed sequence from left to right. |
| NOVA control, after collecting all three parts | Synchronize the crystals. Each tap changes both the selected crystal and its neighbor. Light all three. |

When the prompt changes to **Use NOVA**, press F or tap it to defeat the pursuer for the rest of the run. Do this before completing the bridge console to unlock the NOVA ending. If the pursuer survives, finding all four records changes the ending text.

## Finale and accessibility

After the bridge puzzle, the camera pulls back from the decks as the hull seals and the engines ignite above a planet. Choose **Continue** to return to the log, then **View ship again** to replay the exterior sequence.

Enable **Reduce jump scares** in the pause menu to suppress visor close-ups, the corridor apparition and the chase impact sound. The system reduced-motion preference also enables this mode and takes the exterior sequence directly to its final view.

Browser storage keeps mission progress, position, records, NOVA parts, the tracked room, locker state and the pursuer's defeat. Starting over clears the run.

## Development and tests

The game uses TypeScript, Three.js, Web Audio and Vite. Edit `src/decks.ts` to change the walkable grid, map, stations, lockers and caches. The astronaut ships as a GLB. To regenerate it, run `blender --background --factory-startup --python tools/pilot.py` from the game directory.

Use Node.js 22.18+ and install Chromium with `npx playwright install chromium`. Keep Vite running on port 5173 for the browser checks, or set `GAME_URL` to another served build. Run these commands in a second terminal from the game directory.

| Command | Coverage |
| --- | --- |
| `npm run build` | Type checking, production bundle and standalone HTML |
| `node --experimental-strip-types tools/geometry.mjs` | Route connectivity, floor heights and shutter clearance in both directions |
| `npm test` | Joystick, keyboard, reload, four main puzzles and exterior finale |
| `node tools/touch.mjs` | Touch interaction and record persistence |
| `node tools/pursuit.mjs` | Chase without a stun pulse, capture and checkpoint recovery |
| `node tools/survival.mjs` | Locker entry, movement lock, reload, exit, four NOVA puzzles and persistent defeat |
| `node tools/darkness.mjs` | Visor encounter and reduced-motion behavior |
| `node tools/ending.mjs` | Exterior sequence, orientation changes, replay and return to the log |

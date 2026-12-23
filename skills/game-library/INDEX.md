# Index

Written by `scripts/vendor.mjs`. Open only the `SKILL.md` you need.

## disciplines

- [ai-behavior-trees-utility-ai](gamedev/skills/disciplines/ai-behavior-trees-utility-ai/SKILL.md): Engine-neutral behavior tree and utility AI code for NPCs in any language: Blackboard, reactive composites, decorators and response-curve scoring.
- [audio-design](gamedev/skills/disciplines/audio-design/SKILL.md): Engine-neutral game audio technique: bus layout, volume sliders in decibels, loudness, ducking music under dialogue, adaptive music and SFX variation, with Godot, Unity and FMOD/Wwise mappings.
- [camera-systems](gamedev/skills/disciplines/camera-systems/SKILL.md): Builds game camera rigs with engine-neutral math, Godot and Cinemachine 3 examples.
- [create-game-assets](gamedev/skills/disciplines/create-game-assets/SKILL.md): Plans, generates or sources, and validates consistent game art: style guides, sprites, pixel art, tilesets, icons and textures, with QA and licence records.
- [dialogue-systems](gamedev/skills/disciplines/dialogue-systems/SKILL.md): Implements branching dialogue in Ink, Yarn Spinner or JSON.
- [game-ai](gamedev/skills/disciplines/game-ai/SKILL.md): Designs engine-neutral enemy and NPC AI: picks FSM, behavior tree, utility or GOAP, and builds perception, steering and A* pathfinding. **Read also [our gotchas](ours/game-ai.md).**
- [game-feel](gamedev/skills/disciplines/game-feel/SKILL.md): Adds engine-neutral juice to a working mechanic: trauma-based screen shake, hit-stop, eased tweens, squash and stretch, and knockback. **Read also [our gotchas](ours/game-feel.md).**
- [game-ui-ux](gamedev/skills/disciplines/game-ui-ux/SKILL.md): Designs a game's HUD and menu flow. **Read also [our gotchas](ours/game-ui-ux.md).**
- [game-visuals](gamedev/skills/disciplines/game-visuals/SKILL.md): Turns everyday requests for a game's look into lighting, materials, particles and rendering choices.
- [input-systems](gamedev/skills/disciplines/input-systems/SKILL.md): Engine-neutral input architecture with Godot InputMap code: named actions, stick deadzones, buffered presses and rebinding with conflict checks.
- [level-design](gamedev/skills/disciplines/level-design/SKILL.md): Engine-neutral level design with Godot checks: player metrics from the real controller, key and ability gating with a soft-lock check, and pacing. **Read also [our gotchas](ours/level-design.md).**
- [performance-optimization](gamedev/skills/disciplines/performance-optimization/SKILL.md): Finds and fixes game frame-rate problems by measurement in Godot, Unity, Unreal or Roblox: CPU- vs GPU-bound, then the biggest fix (draw calls, pooling, GC spikes).
- [physics-tuning](gamedev/skills/disciplines/physics-tuning/SKILL.md): Engine-neutral physics tuning with Godot checks: fixed timestep and interpolation, CCD against tunnelling, damping, solver iterations and collision layer matrices.
- [procedural-gen](gamedev/skills/disciplines/procedural-gen/SKILL.md): Engine-neutral procedural generation in Python with Godot and Unity mappings: seeded RNG, dungeon layouts, wave function collapse, noise terrain and loot tables.
- [save-systems](gamedev/skills/disciplines/save-systems/SKILL.md): Engine-neutral save and load with Godot and Python code: what to serialize, slots and autosave, atomic writes and versioned migration. **Read also [our gotchas](ours/save-systems.md).**
- [shader-programming](gamedev/skills/disciplines/shader-programming/SKILL.md): Engine-neutral shader technique in GLSL with HLSL equivalents: how dissolve, outline, fresnel rim and post effects work, and porting GLSL to HLSL.

## ebitengine

- [ebitengine-game](gamedev/skills/ebitengine/ebitengine-game/SKILL.md): Creates, debugs and packages 2D games in Go with Ebitengine v2: a play-and-retry loop, input, pixel-art scaling, text, audio and desktop, WASM or mobile builds.

## genres

- [card-game](gamedev/skills/genres/card-game/SKILL.md): Designs card games and deckbuilders in any engine: cards as data with one effect interpreter, deck zones, a trigger stack and seeded shuffles.
- [fps-shooter](gamedev/skills/genres/fps-shooter/SKILL.md): Designs first-person shooter combat in any engine: hitscan vs projectiles, time-to-kill, damage falloff, recoil patterns, ADS sensitivity and lag-compensated hits.
- [platformer](gamedev/skills/genres/platformer/SKILL.md): Designs 2D platformer movement and levels.
- [puzzle](gamedev/skills/genres/puzzle/SKILL.md): Designs grid and logic puzzle games in any engine: match-3 cascades, Sokoban pushing, unique-solution grids (nonogram, Sudoku), exact undo and solver-checked levels.
- [roguelike](gamedev/skills/genres/roguelike/SKILL.md): Designs run-based roguelikes and roguelites in any engine: run structure, permadeath, meta-progression, seeded and daily runs, turn order and symmetric field of view.
- [rpg](gamedev/skills/genres/rpg/SKILL.md): Designs RPG progression and combat numbers in any engine: stats with a modifier stack, XP curves, damage formulas, items and equipment (slots, rarity, affixes) and quests.
- [survival-crafting](gamedev/skills/genres/survival-crafting/SKILL.md): Designs survival-crafting loops in any engine: gathering, recipes and tech trees, carry weight, spoilage, hunger and temperature, and base building.
- [tower-defense](gamedev/skills/genres/tower-defense/SKILL.md): Designs tower defense games in any engine: lane and maze pathing, wave pacing, targeting priorities, armoured and flying counters, and the gold economy, with a wave-curve checker.
- [visual-novel](gamedev/skills/genres/visual-novel/SKILL.md): Builds visual novels and choice-driven stories in Ren'Py or any engine: routes and endings, save-anywhere, backlog, skip-read-only and typewriter text.

## godot

- [godot-2d-movement](gamedev/skills/godot/godot-2d-movement/SKILL.md): Godot 4 CharacterBody2D movement in GDScript: platformer run and jump, top-down 8-direction motion, slopes and one-way platforms, with a headless landing test.
- [godot-3d-essentials](gamedev/skills/godot/godot-3d-essentials/SKILL.md): Godot 4 3D scene setup: Camera3D, lights, WorldEnvironment (sky, ambient, tonemap, fog), StandardMaterial3D, GridMap and local vs global transforms, with a headless scene check.
- [godot-animation](gamedev/skills/godot/godot-animation/SKILL.md): Godot 4 animation APIs: AnimationPlayer, AnimationTree state machines, AnimatedSprite2D and create_tween() Tweens, with a headless state test.
- [godot-audio](gamedev/skills/godot/godot-audio/SKILL.md): Godot 4 audio APIs: AudioStreamPlayer 2D and 3D, the bus layout, AudioServer volume and mute, polyphony, looping imports and playback position for beat sync.
- [godot-csharp](gamedev/skills/godot/godot-csharp/SKILL.md): C# and .NET in Godot 4: partial node classes, the PascalCase lifecycle, [Export] and [Signal], signals as C# events, the .csproj and calling GDScript.
- [godot-export](gamedev/skills/godot/godot-export/SKILL.md): Exports Godot 4 projects: templates, export_presets.cfg for desktop, Web and Android, command-line exports and web COOP/COEP headers.
- [godot-gdscript-headless-testing](gamedev/skills/godot/godot-gdscript-headless-testing/SKILL.md): Runs Godot 4 GDScript tests with godot --headless and a SceneTree runner that exits non-zero on failure, so CI can gate merges.
- [godot-gdscript](gamedev/skills/godot/godot-gdscript/SKILL.md): GDScript 2.0 for Godot 4: static typing, @export and @onready, await and coroutines, and porting 3.x code.
- [godot-multiplayer](gamedev/skills/godot/godot-multiplayer/SKILL.md): Godot 4 high-level multiplayer: ENet host and join, @rpc with rpc_id(), MultiplayerSpawner and MultiplayerSynchronizer, with a two-instance headless test.
- [godot-nodes-scenes](gamedev/skills/godot/godot-nodes-scenes/SKILL.md): Godot 4 scene-tree structure: reusable .tscn scenes, instantiate(), autoloads and a checker for broken res:// paths and uids.
- [godot-physics](gamedev/skills/godot/godot-physics/SKILL.md): Godot 4 physics API in 2D and 3D: body and Area types, collision_layer and mask bits, Area signals for hurtboxes, RayCast and space queries, and Jolt (3D default since 4.6).
- [godot-resources](gamedev/skills/godot/godot-resources/SKILL.md): Godot 4 data-driven design with custom Resources: class_name and @export fields, .tres files, shared references vs duplicate_deep(), uids and threaded loading.
- [godot-shaders](gamedev/skills/godot/godot-shaders/SKILL.md): Godot 4 Shading Language syntax and pipeline: canvas_item, spatial and particle shaders, built-ins, ShaderMaterial wiring, a headless compile check and 3.x porting.
- [godot-signals-groups](gamedev/skills/godot/godot-signals-groups/SKILL.md): Godot 4 signals and node groups: typed signals, connect() with Callables, one-shot and deferred connections, event-bus autoloads and call_group broadcasts.
- [godot-tilemap](gamedev/skills/godot/godot-tilemap/SKILL.md): Godot 4 tile maps with TileMapLayer and TileSet: atlas sources, data layers, terrain autotiling and set_cell or local_to_map at runtime.
- [godot-ui-control](gamedev/skills/godot/godot-ui-control/SKILL.md): Godot 4 Control-node API for menus and HUDs: anchors, Containers, Theme and StyleBox, focus neighbours and stretch settings, with a headless layout check.

## other-engines

- [bevy-ecs](gamedev/skills/other-engines/bevy-ecs/SKILL.md): Builds and debugs Bevy 0.20 games in Rust: components, Query and Commands systems, schedules, States, observers and headless tests.
- [defold-core](gamedev/skills/other-engines/defold-core/SKILL.md): Builds and debugs Defold 1.14 games in Lua: collections, game objects, input focus, msg.post messaging, factories, collection proxies and Bob builds.
- [love2d-core](gamedev/skills/other-engines/love2d-core/SKILL.md): Builds and debugs LÖVE (Love2D) 11.x games in Lua: main.lua callbacks, conf.lua, fixed steps, crisp pixel-art scaling, love.filesystem saves and a scripted run.
- [pygame-core](gamedev/skills/other-engines/pygame-core/SKILL.md): Builds and debugs 2D games in Python with pygame-ce (imported as pygame): the event-update-draw loop, delta time, Surfaces and Rects, Sprite groups and headless tests.
- [roblox-characters](gamedev/skills/other-engines/roblox-characters/SKILL.md): Roblox player characters: CharacterAdded lifecycle, Humanoid and HumanoidRootPart, R6, R15 and custom rigs, respawn and Tools.
- [roblox-datastores](gamedev/skills/other-engines/roblox-datastores/SKILL.md): Roblox DataStoreService persistence: load on join, save on leave and BindToClose, UpdateAsync vs SetAsync, session locking and OrderedDataStore leaderboards.
- [roblox-luau](gamedev/skills/other-engines/roblox-luau/SKILL.md): Writes and debugs Roblox Luau scripts, services and modules.
- [roblox-networking](gamedev/skills/other-engines/roblox-networking/SKILL.md): Roblox client-server networking and anti-exploit: RemoteEvent and RemoteFunction contracts, server authority, rate limits, hit validation and replication.
- [roblox-physics](gamedev/skills/other-engines/roblox-physics/SKILL.md): Handles Roblox physics, assemblies, constraints, collision groups, raycasts, shapecasts and network ownership.
- [roblox-simulator-economy](gamedev/skills/other-engines/roblox-simulator-economy/SKILL.md): Roblox simulator, tycoon and idle-game economies in Luau: upgrade cost curves, income per second, rebirth pacing, big-number formatting and paid-egg odds, with a Lune calculator.
- [roblox-studio-workflow](gamedev/skills/other-engines/roblox-studio-workflow/SKILL.md): Edits and tests a Roblox place or Rojo project.
- [roblox-ui](gamedev/skills/other-engines/roblox-ui/SKILL.md): Roblox UI with ScreenGui and PlayerGui: ResetOnSpawn, UDim2 scale and offset, UIListLayout flex, safe areas, StyleSheet, gamepad selection and touch controls.

## unity

- [unity-animation](gamedev/skills/unity/unity-animation/SKILL.md): Unity 6.7 and 6.3 LTS character animation with the Animator (Mecanim): states and transitions, blend trees, Avatar Mask layers, root motion and humanoid IK.
- [unity-build-pipeline](gamedev/skills/unity/unity-build-pipeline/SKILL.md): Builds and ships Unity 6.7 and 6.3 LTS players: Build Profiles, IL2CPP vs Mono, managed stripping with link.xml, scripted BuildPlayer, Addressables and CI or headless builds.
- [unity-build-size](gamedev/skills/unity/unity-build-size/SKILL.md): Finds and shrinks what makes a Unity 6.7 or 6.3 LTS build too big: Build Report reading, uncompressed textures, glTFast models, PCM audio and per-platform levers.
- [unity-csharp-scripting](gamedev/skills/unity/unity-csharp-scripting/SKILL.md): Writes and fixes Unity 6.7 and 6.3 LTS C# gameplay scripts.
- [unity-input-system](gamedev/skills/unity/unity-input-system/SKILL.md): Wires Unity 6.7 and 6.3 LTS player input with the Input System package: .inputactions assets, action maps, PlayerInput and control schemes.
- [unity-navmesh](gamedev/skills/unity/unity-navmesh/SKILL.md): Unity 6.7 and 6.3 LTS pathfinding with the AI Navigation package: NavMeshSurface baking, NavMeshAgent, NavMeshLink jumps and runtime rebakes.
- [unity-physics](gamedev/skills/unity/unity-physics/SKILL.md): Unity 6.7 and 6.3 LTS dynamic bodies in 3D and 2D.
- [unity-scriptableobjects](gamedev/skills/unity/unity-scriptableobjects/SKILL.md): Unity 6.7 and 6.3 LTS data and decoupling with ScriptableObjects: CreateAssetMenu config assets, shared runtime variables, event channels and .asset files made from code.
- [unity-tilemap-2d](gamedev/skills/unity/unity-tilemap-2d/SKILL.md): Unity 6.7 and 6.3 LTS 2D tilemaps.

## unreal

- [unreal-behavior-trees](gamedev/skills/unreal/unreal-behavior-trees/SKILL.md): Unreal Engine 5 NPC AI with Behavior Trees, Blackboards, EQS and StateTree: decorators with Observer Aborts, C++ BTTask nodes and running trees from an AIController.
- [unreal-blueprints](gamedev/skills/unreal/unreal-blueprints/SKILL.md): Unreal Engine 5 Blueprint visual scripting: Blueprint Classes vs the Level Blueprint, Event Graph, and Cast, Interfaces and Event Dispatchers.
- [unreal-cpp-gameplay](gamedev/skills/unreal/unreal-cpp-gameplay/SKILL.md): Unreal Engine 5 C++ gameplay code: UCLASS and UPROPERTY reflection, the Gameplay Framework, GC-safe pointers, Build.cs and command-line builds.
- [unreal-enhanced-input](gamedev/skills/unreal/unreal-enhanced-input/SKILL.md): Unreal Engine 5 player input with Enhanced Input: Input Actions (IA_), Mapping Contexts (IMC_), ETriggerEvent bindings and remappable keys.
- [unreal-niagara](gamedev/skills/unreal/unreal-niagara/SKILL.md): Unreal Engine 5 Niagara VFX: systems, emitters, User parameters, spawning from C++ or Blueprints, bounds and GPU vs CPU sim.
- [unreal-packaging](gamedev/skills/unreal/unreal-packaging/SKILL.md): Packages and ships Unreal Engine 5 projects: Shipping builds, cooking, pak/IoStore and RunUAT BuildCookRun with UAT and cook log reading.

## web-engines

- [phaser-arcade-physics](gamedev/skills/web-engines/phaser-arcade-physics/SKILL.md): Phaser 4 Arcade Physics movement and collision: bodies, velocity, gravity, colliders vs overlaps, groups and bullet pools.
- [phaser-core](gamedev/skills/web-engines/phaser-core/SKILL.md): Sets up and debugs Phaser 4 games (and pinned Phaser 3.90): Game config, Scene lifecycle, the loader, scene transitions and Phaser 3 to 4 migration.
- [pixijs-rendering](gamedev/skills/web-engines/pixijs-rendering/SKILL.md): Builds and debugs 2D browser game rendering with PixiJS v8: async init, Assets loading, the Container and Sprite scene graph, pointer dragging and v7-to-v8 migration.
- [threejs-gltf-loading](gamedev/skills/web-engines/threejs-gltf-loading/SKILL.md): Loads glTF/GLB models into three.js r187 and plays their animations: GLTFLoader, DRACO, Meshopt and KTX2 decoders, AnimationMixer cross-fades and SkeletonUtils clones.
- [threejs-materials-lighting](gamedev/skills/web-engines/threejs-materials-lighting/SKILL.md): Lights and shades three.js r187 scenes: standard, physical and unlit materials, lights, shadows, HDR environment lighting and tone mapping.
- [threejs-scene-setup](gamedev/skills/web-engines/threejs-scene-setup/SKILL.md): Sets up and debugs a plain three.js r187 game or 3D scene: import maps, Scene, PerspectiveCamera and WebGLRenderer, setAnimationLoop with Timer, resize, OrbitControls and WebGPURenderer.
- [web-game-playtest](gamedev/skills/web-engines/web-game-playtest/SKILL.md): Playtests a browser game through real inputs and verifies the result with screenshots, game state and browser errors.

## workflows

- [game-docs](gamedev/skills/workflows/game-docs/SKILL.md): Writes and maintains a game's design docs: a one-page GDD with a feature index and short feature notes, kept true to the code by a link and status checker.
- [game-jam](gamedev/skills/workflows/game-jam/SKILL.md): Plans and ships a game jam entry against a fixed deadline: reads the jam rules, scopes to the clock, keeps a cut list and checks the build before submitting.
- [game-loop](gamedev/skills/workflows/game-loop/SKILL.md): Builds a complete playable game from a short idea, or keeps playing and improving an existing game autonomously.
- [itch-publish](gamedev/skills/workflows/itch-publish/SKILL.md): Publishes and updates games on itch.io with the butler CLI: butler push to user/game:channel, channel platform tags, HTML5 builds, --userversion and CI uploads.
- [prototype-fast](gamedev/skills/workflows/prototype-fast/SKILL.md): Builds a quick throwaway prototype to answer one question, usually "is this mechanic fun?", or scopes a vertical slice for a pitch.
- [steam-publish](gamedev/skills/workflows/steam-publish/SKILL.md): Publishes or updates a game on Steam with Steamworks and SteamPipe: depots, app_build .vdf scripts, steamcmd uploads, beta branches, SetLive, store review and Coming Soon.

## blender

- [blender-image-to-3d](blender/skills/blender-image-to-3d/SKILL.md): Build a game-ready 3D asset in Blender from reference images (concept art, photos, turnarounds, sketches, screenshots) for any category, including characters, creatures, architecture, vehicles, props, weapons and envi...

# The Unreal route

Unreal Engine is free on Windows and macOS. It suits a full 3D game with a ready-made genre template; it does not run in the browser, so the web playtest and clip kit do not apply. The method stays the same: grey boxes, fun, then art.

Sources: [Unreal MCP docs](https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor) and [Epic's skills plugin for Claude Code](https://github.com/EpicGames/unreal-engine-skills-for-claude-code-plugin) (MIT).

The MCP server is built into the editor and works with any MCP client. Epic's companion skills are packaged as a **Claude Code plugin**; other agents use the MCP server directly, and can copy the plugin's three skill folders (`skills/unreal-mcp`, `skills/create-toolset`, `skills/unreal-skill`, plain `SKILL.md` folders) into their own skills folder. The plugin's SessionStart hook is Claude Code only.

## Setup

1. Install the **Epic Games Launcher**, then the newest **Unreal Engine 5**.
2. New project → **Games → First Person** → **Arena Shooter** variant. Guns and enemies already work.
3. In the editor, enable the **ModelContextProtocol** and **AllToolsets** plugins (Edit → Plugins), restart.
4. Start the server from the editor console: `ModelContextProtocol.StartServer` (HTTP, default `http://127.0.0.1:8000/mcp`; the feature is experimental), then generate the client config for your tool: `ModelContextProtocol.GenerateClientConfig <Client>`, where `<Client>` is `ClaudeCode`, `Cursor`, `VSCode`, `Gemini`, `Codex` or `All`. It will not overwrite an existing `.codex/config.toml`; for Codex, add the server there by hand if the file exists.
5. Claude Code only, opened in the project folder, add Epic's skills:
   ```
   /plugin install unreal-engine-skills-for-claude-code@claude-plugins-official
   ```
   If the official marketplace is missing: `/plugin marketplace add anthropics/claude-plugins-official`.
   Other agents: skip this step, or copy the three skill folders named above.
6. Check that your tool lists the `unreal-mcp` server (in Claude Code, `/mcp`), then ask: "List all actors in the current level".

## Working

- **Grey boxes**: "Build a street with two rooms and a light that turns on when I walk in." Keep it to engine primitives until it is fun.
- **Art**: Kenney and Quaternius packs (see `assets.md` for licenses), or Fab packs. Import, then ask: "make every model fit next to my player"; packs come in different scales.
- **Missing pieces**: Blender MCP (`blender-mcp.md`), exported as FBX or glTF.
- **Talking characters**: NVIDIA's [Audio2Face-3D plugin](https://github.com/NVIDIA/Audio2Face-3D#audio2face-3d-unreal-engine-5-plugin) (MIT, for UE 5.5 and 5.6) animates faces from audio inside the editor. Not tested by this skill; check that it supports the engine version first.
- **Title screen and menus**: every game gets the screens in `menus.md` (below).
- **Testing**: the MCP server exposes Unreal's automation testing toolset; write and run an automation test for each rule, the Unreal counterpart of the web playtest.

## Title screen and menus

Every game gets the screens in `menus.md`: title (Play, Continue, Settings, Credits, Quit), settings, pause and end. In Unreal:

- **Common UI** (Edit → Plugins → Common UI) for the stack and focus: a root widget with a `CommonActivatableWidgetStack`, each screen a `CommonActivatableWidget` with `CommonButtonBase` buttons. Pushing a screen focuses the screen, not a button, so nothing looks chosen until the player moves (`controls.md`, "Choices"); Back pops it. Keyboard, mouse and gamepad then work the same, with the platform's button icons. Epic's Lyra sample builds its front end this way.
- **A front-end level** for the title: the game's world or a composed set, with a Level Sequence or a slow `CineCameraActor` move behind the menu, and the title music started there. Play opens the first level.
- **Pause**: `SetGamePaused(true)` from an Enhanced Input action (Escape, Start), with the pause widget set to tick when paused. Unpause on Resume.
- **Settings**: graphics with `UGameUserSettings` (resolution, quality, frame rate), the rest in a `USaveGame` slot; volumes through Sound Classes and a Sound Mix (`SetSoundMixClassOverride`). Continue shows only when `DoesSaveGameExist` finds the slot.
- **The look**: a style asset per button state built from the palette in `design/look/look.md`, a display font for the logo, a hover and press sound per button (`feel.md`). Widgets anchored to the safe zone (`SafeZone` widget).

Ask through the MCP server, for example: "Add a title screen with Common UI: Play, Continue, Settings, Credits and Quit, the camera drifting slowly over the first level behind it". Then write automation tests that press each button and check the screen, as for every rule. The feel and look gates also apply: Niagara or Effekseer bursts and Sound Cues per event, and high-resolution screenshots of the target shots (`HighResShot`) for the look critic.

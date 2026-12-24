# The sound's contract

`src/audio/index.js` exports `createAudio()` → 
- `unlock()` in the first key, click or tap; nothing sounds before.
- `event(name, e)`: every name in `design/feel.md`; `e` has x, y, z and what the table says. Unknown names do nothing and are listed by `missing()`.
- `listen(x, z, yaw)`: once a frame, where Iria is and looks (yaw 0 = north = −z, left turns grow).
- `scene(name, o)`: `"title" "below" "home" "alive" "vesper" "duel" "end" "none"`; crossfades. `below`: { water 0-1.5, stroke, danger 0-1, embers }. Called every frame; cheap when nothing changed.
- `voice(who, text, lang)`: see below. `hush()`: dialogue closed.
- `muted` get/set. `HEARD`: the names it answers, exported, readable in Node.
- volumes from `src/settings.js` (`music`, `sfx`) and `tune.volume`, read live.
- `offline(events, seconds)` → an AudioBuffer rendered with OfflineAudioContext, for measuring.

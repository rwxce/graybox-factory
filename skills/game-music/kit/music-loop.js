// Plays a loop made by make-loop.mjs without a gap. Create the AudioContext inside the first tap or key press.
//   const music = await loadLoop(ctx, "./audio/race.json");
//   music.play(); music.volume(0.3); music.stop();
export async function loadLoop(ctx, url, destination = ctx.destination) {
  const get = async (u) => {
    const response = await fetch(u);
    if (!response.ok) throw new Error(`${u}: ${response.status}`);
    return response;
  };
  const infoUrl = new URL(url, document.baseURI);
  const info = await (await get(infoUrl)).json();
  const buffer = await ctx.decodeAudioData(await (await get(new URL(info.src, infoUrl))).arrayBuffer());
  const gain = new GainNode(ctx, { gain: 0 });
  gain.connect(destination);
  let source = null;
  let level = 0.6;
  const fadeTo = (value, seconds) => gain.gain.setTargetAtTime(value, ctx.currentTime, seconds / 4);
  return {
    info,
    buffer,
    play(fade = 0.4) {
      if (source) return;
      source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: info.loopStart, loopEnd: info.loopStart + info.loopSeconds });
      source.connect(gain);
      source.start(0, info.loopStart);
      fadeTo(level, fade);
    },
    volume(value, fade = 0.2) {
      level = value;
      if (source) fadeTo(value, fade);
    },
    stop(fade = 0.4) {
      if (!source) return;
      fadeTo(0, fade);
      source.stop(ctx.currentTime + fade * 2);
      source = null;
    },
  };
}

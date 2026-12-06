/** Square-wave blips. Not a voice, not speech, and not a recording. */

export function createChatter(opts: { baseHz: number; variance: number; gain: number; muted: () => boolean }) {
  let ctx: AudioContext | null = null;
  let timer = 0;
  function context() {
    if (ctx) return ctx;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    return ctx;
  }
  return {
    start() {
      const audio = context();
      if (!audio || opts.muted()) return;
      if (audio.state === "suspended") void audio.resume();
    },
    blip() {
      const audio = context();
      if (!audio || opts.muted() || audio.state !== "running") return;
      const now = audio.currentTime;
      if (now < timer) return;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "square";
      osc.frequency.value = opts.baseHz * (1 + (Math.random() * 2 - 1) * opts.variance);
      gain.gain.setValueAtTime(opts.gain, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.05);
      timer = now + 0.04;
    },
    stop() {
      timer = 0;
    },
  };
}

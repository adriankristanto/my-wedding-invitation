export type Cue =
  "ring" | "guest" | "connect" | "disconnect" | "pop" | "chime" | "story";
const lengths = {
  ring: 4,
  guest: 0.55,
  connect: 0.65,
  disconnect: 0.65,
  pop: 0.5,
  story: 0.8,
  chime: 1.2
};

export async function renderCue(id: Cue) {
  const ctx = new OfflineAudioContext(1, Math.ceil(44100 * lengths[id]), 44100);
  function tone(
    start: number,
    hz: number,
    length: number,
    volume: number,
    attack = 0.005,
    endPitch = hz,
    glide = 0.065
  ) {
    const osc = ctx.createOscillator(),
      env = ctx.createGain();
    osc.frequency.setValueAtTime(hz, start);
    osc.frequency.exponentialRampToValueAtTime(endPitch, start + glide);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(volume, start + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, start + length);
    osc.connect(env).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length);
  }
  function mallet(t: number, hz: number, gain: number) {
    tone(t, hz, 0.65, gain, 0.006);
    tone(t, hz * 4.01, 0.092, gain * 0.145, 0.002);
    tone(t, hz * 2, 0.19, gain * 0.08, 0.003);
  }
  if (id === "ring") {
    for (const t of [0, 2]) {
      [587.33, 739.99, 880, 659.25].forEach((f, i) =>
        mallet(t + [0, 0.21, 0.44, 0.82][i]!, f, [0.42, 0.32, 0.39, 0.3][i]!)
      );
      tone(t, 293.66, 1.1, 0.09, 0.014);
      tone(t + 0.82, 440, 0.84, 0.055, 0.014);
    }
  } else if (id === "story") {
    tone(0, 739.99, 0.46, 0.18);
    tone(0.1, 1108.73, 0.65, 0.14);
  } else if (id === "chime") {
    [587.33, 739.99, 880, 1174.66].forEach((hz, i) => {
      const t = [0, 0.089, 0.178, 0.32][i]!,
        gain = [0.23, 0.22, 0.26, 0.105][i]!;
      tone(t, hz, 0.82, gain);
      tone(t, 2.005 * hz, 0.45, gain * 0.25);
      tone(t, 3.99 * hz, 0.23, gain * 0.067);
      tone(t + 0.065, hz * 1.003, 0.76, gain * 0.15, 0.018);
    });
  } else if (id === "pop") {
    tone(0, 442, 0.18, 0.53, 0.01, 1035, 0.057);
    tone(0.003, 880, 0.08, 0.042, 0.003, 2050, 0.06);
  } else if (id === "connect" || id === "disconnect") {
    const up = id === "connect";
    (up ? [440, 659.25] : [659.25, 440]).forEach((hz, i) => {
      const t = i * 0.14;
      tone(t, hz, i ? 0.47 : 0.31, 0.32, 0.016);
      tone(t, hz * 2, 0.26, 0.035, 0.012);
    });
  } else if (id === "guest") {
    mallet(0, 392, 0.4);
    tone(0, 730, 0.052, 0.08, 0.002, 370, 0.022);
    tone(0, 923, 0.125, 0.065, 0.003);
  } else throw Error(id);
  return ctx.startRendering();
}

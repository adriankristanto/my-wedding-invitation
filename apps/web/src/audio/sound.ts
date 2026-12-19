import { useAudioStore } from "../stores/useAudioStore";
import { renderCue, type Cue } from "./synth";
import forever from "../assets/audio/forever.mp3";
import met from "../assets/audio/met.mp3";
import thread from "../assets/audio/thread.mp3";
import tileA from "../assets/audio/tile-a.mp3";
import tileB from "../assets/audio/tile-b.mp3";
import stoneA from "../assets/audio/stone-a.mp3";
import stoneB from "../assets/audio/stone-b.mp3";
import book from "../assets/audio/book.mp3";
import yes from "../assets/audio/yes.mp3";

const scores = { forever, met, thread };
const recordings = { tileA, tileB, stoneA, stoneB, book, yes };
type Track = keyof typeof scores;
type Effect = Cue | keyof typeof recordings;
const levels: Record<Effect, number> = {
  tileA: 0.23,
  tileB: 0.17,
  stoneA: 0.4,
  stoneB: 0.19,
  book: 1.6,
  yes: 0.55,
  ring: 0.32,
  connect: 0.42,
  disconnect: 0.42,
  pop: 0.18,
  guest: 0.27,
  story: 0.28,
  chime: 0.46
};

function ramp(param: AudioParam, value: number, now: number, seconds: number) {
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(value, now + seconds);
}

// Keep two reusable media elements so a new track can buffer while the old
// one plays. Safari can grant playback permission per element.
function createMusic(ctx: AudioContext, output: GainNode) {
  function channel() {
    const audio = new Audio();
    audio.loop = true;
    const gain = ctx.createGain();
    ctx.createMediaElementSource(audio).connect(gain).connect(output);
    return { audio, gain: gain.gain, track: undefined as Track | undefined };
  }
  const channels = [channel(), channel()] as const;
  type Channel = (typeof channels)[number];
  let current: Channel | undefined;
  let pending: Channel | undefined;
  let fadeTimer: number | undefined;

  function release(player: Channel) {
    if (!player.track) return;
    player.audio.pause();
    player.audio.removeAttribute("src");
    player.audio.load();
    player.track = undefined;
  }

  function cancelTransition() {
    window.clearTimeout(fadeTimer);
    pending = undefined;
    for (const player of channels) {
      if (player !== current) release(player);
    }
  }

  let revision = 0;
  async function select(track: Track) {
    if (pending?.track === track) return;
    if (
      !pending &&
      current?.track === track &&
      !current.audio.paused &&
      !current.audio.error
    )
      return;
    const token = ++revision;
    cancelTransition();
    const player =
      current?.track === track
        ? current
        : current === channels[0]
          ? channels[1]
          : channels[0];
    pending = player;
    try {
      if (player.track !== track || player.audio.error) {
        player.track = track;
        player.audio.src = scores[track];
        player.gain.cancelScheduledValues(ctx.currentTime);
        player.gain.value = 0;
      }
      await player.audio.play();
      if (token !== revision) return;
      const old = current;
      current = player;
      const now = ctx.currentTime;
      ramp(player.gain, 1, now, old && old !== player ? 1.6 : 0.5);
      if (old && old !== player) {
        ramp(old.gain, 0, now, 1.6);
        fadeTimer = window.setTimeout(() => release(old), 1600);
      }
    } catch (error) {
      if (token !== revision) return;
      if (player !== current) release(player);
      // Some browsers only allow the element started by the opening tap.
      // Reuse it without a crossfade if the second one is blocked.
      if (
        current &&
        player !== current &&
        error instanceof DOMException &&
        error.name === "NotAllowedError"
      ) {
        const fallback = current;
        fallback.track = track;
        fallback.audio.src = scores[track];
        pending = fallback;
        await fallback.audio.play().catch(() => {});
      }
    } finally {
      if (token === revision) pending = undefined;
    }
  }

  function pause() {
    revision++;
    cancelTransition();
    current?.audio.pause();
  }

  return {
    select,
    pause,
    destroy() {
      pause();
      if (current) release(current);
    }
  };
}

function createMixer(ctx: AudioContext) {
  const master = ctx.createGain(),
    music = ctx.createGain();
  music.connect(master).connect(ctx.destination);
  const effects = new Map<Effect, Promise<AudioBuffer>>();
  const active = new Set<AudioBufferSourceNode>();
  const streams = createMusic(ctx, music);
  let ring: AudioBufferSourceNode | undefined;
  let revision = 0;
  let alternate = false;

  async function decode(url: string) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Audio unavailable");
    return ctx.decodeAudioData(await response.arrayBuffer());
  }
  function prepare(id: Effect) {
    const existing = effects.get(id);
    if (existing) return existing;
    const buffer =
      id in recordings
        ? decode(recordings[id as keyof typeof recordings])
        : renderCue(id as Cue);
    effects.set(id, buffer);
    void buffer.catch(() => effects.delete(id));
    return buffer;
  }

  function stopEffects() {
    revision++;
    for (const source of active) source.stop();
    active.clear();
    ring = undefined;
  }
  async function play(id: Effect, loop = false) {
    if (master.gain.value === 0 || document.hidden) return;
    const token = revision;
    const started = performance.now();
    try {
      const buffer = await prepare(id);
      if (
        token !== revision ||
        (!loop && performance.now() - started > 500) ||
        (loop && ring)
      )
        return;
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = loop;
      gain.gain.value = levels[id];
      source.connect(gain).connect(master);
      source.onended = () => active.delete(source);
      source.start();
      active.add(source);
      if (loop) ring = source;
    } catch {
      /* Optional effects fail silently. */
    }
  }
  return {
    play,
    stopEffects,
    step(chapter: number) {
      const outdoors = chapter === 3 || chapter === 4;
      alternate = !alternate;
      void play(
        outdoors
          ? alternate
            ? "stoneA"
            : "stoneB"
          : alternate
            ? "tileA"
            : "tileB"
      );
    },
    sync(track: Track, duck: boolean, ringing: boolean) {
      const silent = document.hidden || useAudioStore.getState().isMuted;
      master.gain.value = silent ? 0 : 1;
      if (silent) {
        streams.pause();
        stopEffects();
        void ctx.suspend().catch(() => {});
        return;
      }
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
      void streams.select(track);
      ramp(music.gain, duck ? 0.09 : 0.28, ctx.currentTime, 0.3);
      if (ringing && !ring) void play("ring", true);
    },
    preload() {
      for (const id of Object.keys(levels) as Effect[]) void prepare(id);
    },
    destroy() {
      streams.destroy();
      stopEffects();
      void ctx.close().catch(() => {});
    }
  };
}

let mixer: ReturnType<typeof createMixer> | undefined;
let track: Track = "forever",
  duck = false,
  ringing = false;
function sync() {
  mixer?.sync(track, duck, ringing);
}
export function unlock() {
  if (document.hidden || useAudioStore.getState().isMuted) return;
  if (!mixer) {
    try {
      mixer = createMixer(new AudioContext());
    } catch {
      return;
    }
    if (track !== "forever") mixer.preload();
  }
  sync();
}

export function mountSound() {
  const events = ["pointerdown", "touchend", "keydown", "click"];
  for (const type of events) window.addEventListener(type, unlock, true);
  document.addEventListener("visibilitychange", sync);
  const unsubscribe = useAudioStore.subscribe((state) =>
    state.isMuted ? sync() : unlock()
  );
  return () => {
    unsubscribe();
    for (const type of events) window.removeEventListener(type, unlock, true);
    document.removeEventListener("visibilitychange", sync);
    mixer?.destroy();
    mixer = undefined;
  };
}

export function soundtrack(next: Track) {
  if (next === "forever") mixer?.stopEffects();
  track = next;
  if (next !== "forever") mixer?.preload();
  sync();
}
export function dialogue(open: boolean) {
  duck = open;
  sync();
}
export function incomingCall(active: boolean) {
  ringing = active;
  if (!active) mixer?.stopEffects();
  sync();
}
export function cue(id: Effect) {
  void mixer?.play(id);
}
export function footstep(chapter: number) {
  mixer?.step(chapter);
}

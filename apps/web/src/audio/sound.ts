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
  chime: 0.46
};

function ramp(param: AudioParam, value: number, now: number, seconds: number) {
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(value, now + seconds);
}

function createMixer(ctx: AudioContext) {
  const master = ctx.createGain(),
    music = ctx.createGain();
  music.connect(master).connect(ctx.destination);
  const effects = new Map<Effect, Promise<AudioBuffer>>();
  const active = new Set<AudioBufferSourceNode>();
  let playing:
    { track: Track; source: AudioBufferSourceNode; gain: GainNode } | undefined;
  let pending: AbortController | undefined;
  let requested: Track | undefined;
  let ring: AudioBufferSourceNode | undefined;
  let revision = 0;
  let alternate = false;

  // Warm just the compressed finale during the night market.
  let nextSong: Promise<ArrayBuffer | undefined> | undefined;
  async function load(url: string, signal?: AbortSignal) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error("Audio unavailable");
    return response.arrayBuffer();
  }
  async function decode(url: string, signal?: AbortSignal) {
    const cached = url === thread ? await nextSong : undefined;
    if (url === thread) nextSong = undefined;
    return ctx.decodeAudioData(cached ?? (await load(url, signal)));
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

  // Keep only the current song and its incoming replacement in memory.
  async function select(track: Track) {
    if (requested === track) return;
    requested = track;
    pending?.abort();
    if (playing?.track === track) return;
    const controller = new AbortController();
    pending = controller;
    try {
      const buffer = await decode(scores[track], controller.signal);
      if (controller.signal.aborted) return;
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain).connect(music);
      const now = ctx.currentTime;
      gain.gain.value = 0;
      source.start();
      ramp(gain.gain, 1, now, playing ? 1.6 : 0.5);
      if (playing) {
        ramp(playing.gain.gain, 0, now, 1.6);
        playing.source.stop(now + 1.6);
      }
      playing = { track, source, gain };
    } catch {
      // Audio must never block the invitation. Retry on the next user gesture.
      if (!controller.signal.aborted) requested = undefined;
    }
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
    warmFinale() {
      if (requested !== "thread" && !useAudioStore.getState().isMuted)
        nextSong ??= load(thread).catch(() => undefined);
    },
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
        stopEffects();
        void ctx.suspend().catch(() => {});
        return;
      }
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
      void select(track);
      ramp(music.gain, duck ? 0.09 : 0.28, ctx.currentTime, 0.3);
      if (ringing && !ring) void play("ring", true);
    },
    preload() {
      for (const id of Object.keys(levels) as Effect[]) void prepare(id);
    },
    destroy() {
      pending?.abort();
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

export function warmFinale() {
  mixer?.warmFinale();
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

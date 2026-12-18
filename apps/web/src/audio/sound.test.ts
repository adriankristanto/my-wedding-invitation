import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAudioStore } from "../stores/useAudioStore";
import { cue, incomingCall, mountSound, soundtrack } from "./sound";

vi.mock("./synth", () => ({ renderCue: async (id: string) => ({ id }) }));
class Source {
  buffer?: { id: string };
  loop = false;
  connect = (node: unknown) => node;
  start = vi.fn();
  stop = vi.fn();
}
const sources: Source[] = [];
const suspended = vi.fn(async () => {});
const close = vi.fn(async () => {});
const players: Player[] = [];
class Player {
  src = "";
  loop = false;
  paused = true;
  constructor() {
    players.push(this);
  }
  play = vi.fn(async () => {
    this.paused = false;
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
  removeAttribute() {
    this.src = "";
  }
  load = vi.fn();
}

class Context {
  createMediaElementSource() {
    return { connect: (node: unknown) => node };
  }

  currentTime = 0;
  state = "running";
  suspend = suspended;
  close = close;
  createGain() {
    return {
      gain: {
        value: 1,
        setValueAtTime: vi.fn(),
        cancelScheduledValues: vi.fn(),
        linearRampToValueAtTime: vi.fn()
      },
      connect: (node: unknown) => node
    };
  }
  createBufferSource() {
    const source = new Source();
    sources.push(source);
    return source;
  }
  async decodeAudioData(id: string) {
    return { id };
  }
}
function gesture() {
  window.dispatchEvent(new Event("pointerdown"));
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
let dispose: () => void;
beforeEach(() => {
  sources.length = 0;
  players.length = 0;
  vi.stubGlobal("Audio", Player);
  vi.clearAllMocks();
  useAudioStore.getState().reset();
  vi.stubGlobal("AudioContext", Context);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({ ok: true, arrayBuffer: async () => url }))
  );
  dispose = mountSound();
});
afterEach(() => {
  dispose();
  vi.useRealTimers();
  incomingCall(false);
  soundtrack("forever");
  useAudioStore.getState().reset();
});
it("streams once after activation and releases the old song after the crossfade", async () => {
  vi.useFakeTimers();
  expect(players).toHaveLength(0);
  gesture();
  gesture();
  await vi.advanceTimersByTimeAsync(0);
  expect(fetch).not.toHaveBeenCalled();
  const first = players[0]!;
  expect(first.play).toHaveBeenCalledOnce();
  expect(first.src).toContain("forever");
  expect(first.loop).toBe(true);
  soundtrack("met");
  await vi.advanceTimersByTimeAsync(0);
  expect(players[1]?.src).toContain("met");
  expect(first.paused).toBe(false);
  await vi.advanceTimersByTimeAsync(1600);
  expect(first.paused).toBe(true);
  expect(first.src).toBe("");
});

it("discards a pending game song when leaving the game", async () => {
  gesture();
  await flush();
  soundtrack("met");
  soundtrack("forever");
  await flush();
  expect(players[0]?.paused).toBe(false);
  expect(players[1]?.paused).toBe(true);
  expect(players[1]?.src).toBe("");
});

it("reuses the original player when autoplay blocks the second element", async () => {
  gesture();
  await flush();
  players[1]!.play.mockRejectedValueOnce(
    new DOMException("blocked", "NotAllowedError")
  );
  soundtrack("met");
  await flush();
  expect(players[0]?.src).toContain("met");
  expect(players[0]?.play).toHaveBeenCalledTimes(2);
  expect(players[1]?.src).toBe("");
});

it("pauses and resumes the same music when hidden and restored", async () => {
  gesture();
  await flush();
  const hidden = vi.spyOn(document, "hidden", "get");
  try {
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(players[0]?.paused).toBe(true);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    await flush();
    expect(players[0]?.paused).toBe(false);
    expect(players[0]?.load).not.toHaveBeenCalled();
  } finally {
    hidden.mockRestore();
  }
});

it("silences a ringing call when muted and never resumes it after answering", async () => {
  gesture();
  await flush();
  incomingCall(true);
  gesture();
  await flush();
  expect(sources).toHaveLength(1);
  expect(sources[0]?.buffer?.id).toBe("ring");
  useAudioStore.getState().toggleMute();
  expect(sources[0]?.stop).toHaveBeenCalledOnce();
  expect(players[0]?.paused).toBe(true);
  expect(suspended).toHaveBeenCalledOnce();
  incomingCall(false);
  cue("pop");
  useAudioStore.getState().toggleMute();
  await flush();
  expect(sources).toHaveLength(1);
});
it("keeps effects usable after a music request fails", async () => {
  gesture();
  await flush();
  players[1]!.play.mockRejectedValueOnce(new Error("offline"));
  soundtrack("met");
  cue("guest");
  await flush();
  expect(players[0]?.paused).toBe(false);
  expect(sources.map((s) => s.buffer?.id)).toEqual(["guest"]);
});

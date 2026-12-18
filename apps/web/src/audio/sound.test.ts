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
class Context {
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
  incomingCall(false);
  soundtrack("forever");
  useAudioStore.getState().reset();
});
it("starts once after interaction and crossfades on a score change", async () => {
  expect(fetch).not.toHaveBeenCalled();
  gesture();
  gesture();
  await flush();
  expect(sources).toHaveLength(1);
  expect(sources[0]?.loop).toBe(true);
  soundtrack("met");
  await flush();
  expect(sources[1]?.buffer?.id).toContain("met");
  expect(sources[0]?.stop).toHaveBeenCalledWith(1.6);
});
it("discards a pending game song when leaving the game", async () => {
  gesture();
  await flush();
  soundtrack("met");
  soundtrack("forever");
  await flush();
  expect(sources).toHaveLength(1);
  expect(sources[0]?.stop).not.toHaveBeenCalled();
});
it("silences a ringing call when muted and never resumes it after answering", async () => {
  gesture();
  await flush();
  incomingCall(true);
  gesture();
  await flush();
  expect(sources).toHaveLength(2);
  expect(sources[1]?.buffer?.id).toBe("ring");
  useAudioStore.getState().toggleMute();
  expect(sources[1]?.stop).toHaveBeenCalledOnce();
  expect(suspended).toHaveBeenCalledOnce();
  incomingCall(false);
  cue("pop");
  useAudioStore.getState().toggleMute();
  await flush();
  expect(sources).toHaveLength(2);
});
it("keeps effects usable after a music request fails", async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
  gesture();
  cue("guest");
  await flush();
  expect(sources.map((s) => s.buffer?.id)).toEqual(["guest"]);
});

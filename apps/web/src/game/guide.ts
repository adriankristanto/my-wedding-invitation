import { experienceKeys } from "../experience";
import type { Encounter } from "./story";

export type GuideStep =
  | "move"
  | "thread"
  | "camera"
  | "collectible"
  | "npc"
  | "memories"
  | "partner"
  | "interact";
export type GuideState = { active: boolean; step: GuideStep | null };
export type GuideAction =
  "skip" | "replay" | "memories" | "covered" | "uncovered";

function firstVisit(key: string) {
  try {
    return localStorage.getItem(key) !== "done";
  } catch {
    return true;
  }
}

type Context = {
  moved: boolean;
  collectible: "camera" | "collectible" | "offscreen" | null;
  guest: boolean | "offscreen";
  proposal: "partner" | "interact" | null;
};

// Leave room for the chapter banner, hint text, floating marker and controls.
// Measure the resting position so the prompt's bobbing won't switch hints.
export function proposalHint(
  promptY: number | undefined,
  viewportHeight: number,
  canInteract: boolean
): Context["proposal"] {
  if (
    promptY !== undefined &&
    promptY >= 116 &&
    promptY <= viewportHeight - 144
  )
    return "partner";
  return canInteract ? "interact" : null;
}

// Interact and the tutorial must agree on which guest or item is marked.
// Keep unavailable encounters distinct from ones outside the visible area.
export function guideTargets(
  encounters: Iterable<Encounter>,
  nearby: Encounter | null,
  x: number,
  y: number,
  visible: (candidate: Encounter) => boolean
) {
  const targets: Partial<
    Record<"collectible" | "npc", Encounter | "offscreen">
  > = {};
  const distance = (e: Encounter) => Math.hypot(e.x - x, e.y - y);
  for (const candidate of encounters) {
    const kind = candidate.target.kind;
    if (kind !== "collectible" && kind !== "npc") continue;
    targets[kind] ??= "offscreen";
    if (nearby?.target.kind === kind && nearby !== candidate) continue;
    if (!visible(candidate)) continue;
    const current = targets[kind];
    if (current === "offscreen" || distance(candidate) < distance(current))
      targets[kind] = candidate;
  }
  return targets;
}

const duration = { thread: 3600, collectible: 6500, npc: 5500, memories: 5000 };
type Lesson = keyof typeof duration;

// Advance on actual movement and interactions. Later tips are optional and
// time out so the player can simply keep walking past a discovery.
export class Guide {
  private readonly key = experienceKeys.getState().walkthrough;
  private active = firstVisit(this.key);
  private showing?: Lesson;
  private readonly elapsed = new Map<Lesson, number>();
  private idle = 0;
  private covered = false;
  private readonly tried = new Set<"move" | Lesson>();
  private last?: GuideState;

  action(action: GuideAction | "collectible" | "npc" | "proposal") {
    this.idle = 0;
    if (action === "covered" || action === "uncovered") {
      this.covered = action === "covered";
    } else if (action === "replay") {
      this.active = true;
      this.showing = undefined;
      this.elapsed.clear();
      this.tried.clear();
    } else if (action === "skip" || action === "proposal") {
      this.finish();
    } else this.tried.add(action);
  }

  private finish() {
    this.active = false;
    this.idle = 0;
    try {
      localStorage.setItem(this.key, "done");
    } catch {
      /* Session only. */
    }
  }

  private show(lesson: Lesson, step: GuideStep = lesson) {
    this.showing = lesson;
    return step;
  }

  private tutorial(delta: number, context: Context): GuideStep | null {
    if (!this.tried.has("move")) return "move";

    // Count only time the lesson was shown. An offscreen target can come
    // back into view, and another lesson may be available in the meantime.
    if (this.showing) {
      const elapsed = (this.elapsed.get(this.showing) ?? 0) + delta;
      this.elapsed.set(this.showing, elapsed);
      if (elapsed >= duration[this.showing]) this.tried.add(this.showing);
    }
    this.showing = undefined;
    if (!this.tried.has("thread")) return this.show("thread");
    // No remaining collectibles or guests in this game. These lessons
    // can be skipped permanently, unlike temporarily hidden targets.
    if (context.collectible === null) this.tried.add("collectible");
    if (context.guest === false) this.tried.add("npc");
    const item = this.tried.has("collectible") ? null : context.collectible;
    const guest = !this.tried.has("npc") && context.guest;
    if (item && item !== "offscreen") return this.show("collectible", item);
    if (guest === true) return this.show("npc");
    if (item || guest) return null;
    if (!this.tried.has("memories")) return this.show("memories");
    this.finish();
    return null;
  }

  update(delta: number, context: Context): GuideState {
    if (this.active && context.moved) this.tried.add("move");
    let step: GuideStep | null = null;
    if (!this.covered) {
      if (this.active) step = this.tutorial(delta, context);
      if (step || context.moved) this.idle = 0;
      else {
        this.idle += delta;
        // Use the same hint slot while waiting for an offscreen lesson or
        // after the tutorial ends. Movement immediately clears both hints.
        if (this.idle >= 5000 && this.idle < 13000) {
          if (context.proposal) step = context.proposal;
          else step = this.idle < 9000 ? "move" : "thread";
        }
      }
    }
    const active = this.active;
    if (!this.last || this.last.active !== active || this.last.step !== step)
      this.last = { active, step };
    return this.last;
  }
}

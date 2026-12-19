export type GuideStep =
  "move" | "thread" | "camera" | "collectible" | "npc" | "memories" | "partner";
export type GuideState = { active: boolean; step: GuideStep | null };
export type GuideAction =
  "skip" | "replay" | "memories" | "covered" | "uncovered";

const key = "wedding.walkthrough.v1";
function firstVisit() {
  try {
    return localStorage.getItem(key) !== "done";
  } catch {
    return true;
  }
}

type Context = {
  moved: boolean;
  collectible: "camera" | "collectible" | null;
  guest: boolean;
  partner: boolean;
};

const steps = ["move", "thread", "collectible", "npc", "memories"] as const;

// Advance on actual movement and interactions. Later tips are optional and
// time out so the player can simply keep walking past a discovery.
export class Guide {
  private index = firstVisit() ? 0 : steps.length;
  private elapsed = 0;
  private idle = 0;
  private covered = false;
  private readonly tried = new Set<string>();
  private last?: GuideState;

  action(action: GuideAction | "collectible" | "npc" | "proposal") {
    this.idle = 0;
    if (action === "covered" || action === "uncovered") {
      this.covered = action === "covered";
    } else if (action === "replay") {
      this.index = 0;
      this.elapsed = 0;
      this.tried.clear();
    } else if (action === "skip" || action === "proposal") {
      this.finish();
    } else this.tried.add(action);
  }

  private finish() {
    this.index = steps.length;
    this.idle = 0;
    try {
      localStorage.setItem(key, "done");
    } catch {
      /* Session only. */
    }
  }

  private tutorial(delta: number, context: Context): GuideStep | null {
    this.elapsed += delta;
    while (this.index < steps.length) {
      const step = steps[this.index]!;
      if (!this.tried.has(step)) {
        if (step === "move") return step;
        if (step === "thread" && this.elapsed < 3600) return step;
        if (
          step === "collectible" &&
          context.collectible &&
          this.elapsed < 6500
        )
          return context.collectible;
        if (step === "npc" && context.guest && this.elapsed < 5500) return step;
        if (step === "memories" && this.elapsed < 5000) return step;
      }
      this.index++;
      this.elapsed = 0;
    }
    this.finish();
    return null;
  }

  update(delta: number, context: Context): GuideState {
    if (context.moved && this.index === 0) this.tried.add("move");
    let step: GuideStep | null = null;
    if (!this.covered) {
      if (this.index < steps.length) step = this.tutorial(delta, context);
      else {
        this.idle = context.moved ? 0 : this.idle + delta;
        if (this.idle >= 9000 && this.idle < 13000)
          step = context.partner ? "partner" : "thread";
      }
    }
    const active = this.index < steps.length;
    if (!this.last || this.last.active !== active || this.last.step !== step)
      this.last = { active, step };
    return this.last;
  }
}

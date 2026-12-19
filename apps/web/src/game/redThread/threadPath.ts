import { partner } from "../story";
import {
  getZoneTopY,
  WORLD_WIDTH,
  getPlayerWorldFootprint,
  type ZoneId
} from "../worldConfig";

export type Point = { x: number; y: number };
// Both front-facing portraits are 300 units tall, anchored at the feet.
// Aim just to the viewer's right of centre on the upper chest.
export const destination = { x: partner.x + 12, y: partner.y - 167 };
const center = WORLD_WIDTH / 2;

// Point from the player's feet towards the partner's feet, keeping the
// stationary cue above the player's head even when aiming down or sideways.
const shoes = getPlayerWorldFootprint(0, 0);
export function directionCue(origin: Point, chapter: ZoneId) {
  const dx = chapter === 5 ? partner.x - origin.x : 0;
  const dy =
    chapter === 5 ? partner.y - (origin.y + shoes.y + shoes.height) : -1;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const x = origin.x;
  const y = origin.y - 157;
  return [
    x + ux * 17,
    y + uy * 17,
    x - ux * 11 + uy * 13,
    y - uy * 11 - ux * 13,
    x - ux * 11 - uy * 13,
    y - uy * 11 + ux * 13
  ] as const;
}

const patterns = ["heart", "heartbeat", "loops", "pair", "wedding"] as const;
type Motif = (typeof patterns)[number];

// Keep the same bends for a whole playthrough. The doorway sections stay straight.
export function createRoute(random = Math.random) {
  // Shuffle the five motifs across the five chapters, one of each per walk.
  const remaining = [...patterns];
  return ([1, 2, 3, 4, 5] as const)
    .flatMap((zone) => {
      const top = getZoneTopY(zone);
      // Give walkers a clear view ahead in the first two rooms.
      const motifOffset = zone <= 2 ? 560 : 960;
      const [pattern] = remaining.splice(
        Math.floor(random() * remaining.length),
        1
      );
      return [1460, 960, 560, 0].map((offset, index, offsets) => {
        const straight = zone <= 2 && offset === 0;
        const sign = random() < 0.5 ? -1 : 1;
        const style = random();
        return {
          y: top + offset,
          bend: straight ? 0 : sign * (65 + random() * 45),
          motif: offset === motifOffset ? pattern : undefined,
          // The logo stays at the same crossing even when a pulse starts
          // partway through its section.
          logoY:
            offset === motifOffset && pattern === "wedding"
              ? top + (offset + offsets[index - 1]!) / 2
              : undefined,
          loop: !straight && offset !== motifOffset && style < 0.22,
          reverse: style < 0.65
        };
      });
    })
    .filter((anchor) => anchor.y > destination.y + 200);
}

// Sample each cubic once. Accumulated distance keeps the pulse speed even
// through tight turns and through the crossing of a loop.
function sampler(start: Point) {
  const samples = [{ ...start, distance: 0 }];
  let last = samples[0]!;
  function cubic(a: Point, b: Point, end: Point) {
    const from = last;
    for (let i = 1; i <= 32; i++) {
      const t = i / 32,
        u = 1 - t;
      const x =
        u ** 3 * from.x +
        3 * u * u * t * a.x +
        3 * u * t * t * b.x +
        t ** 3 * end.x;
      const y =
        u ** 3 * from.y +
        3 * u * u * t * a.y +
        3 * u * t * t * b.y +
        t ** 3 * end.y;
      last = {
        x,
        y,
        distance: last.distance + Math.hypot(x - last.x, y - last.y)
      };
      samples.push(last);
    }
  }
  return {
    cubic,
    get last() {
      return last;
    },
    path: () => ({ samples, length: last.distance })
  };
}

type Curve = ReturnType<typeof sampler>;
export type ThreadPath = ReturnType<Curve["path"]>;
type Local = (x: number, y: number) => Point;

function loop({ cubic }: Curve, local: Local) {
  cubic(local(60, -85), local(118, 20), local(66, 31));
  cubic(local(42, 36), local(18, 25.5), local(0, 0));
}

// Begin and end at the same crossing, entering the upper lobe and
// leaving the lower one. The small inward dip makes a sideways heart.
function heart({ cubic }: Curve, local: Local) {
  cubic(local(36, -51), local(116, -64), local(72, 0));
  cubic(local(116, 64), local(36, 51), local(0, 0));
}

// Keep the logo upright and scale both axes together so the loops fit the pulse.
function wedding(curve: Curve, mid: number, endY: number) {
  const { cubic, last } = curve;
  const local: Local = (x, y) => ({ x: center + x * 0.65, y: mid + y * 0.65 });
  const enter = { x: last.x, y: last.y - 65 };
  const exit = { x: center, y: endY + 65 };
  const end = { x: center, y: endY };
  cubic(enter, local(-11, 46), local(7, 10));
  const from = curve.last.distance;
  cubic(local(25, -26), local(42, -40), local(67, -40));
  cubic(local(92, -40), local(111, -24), local(111, -3));
  cubic(local(111, 21), local(91, 38), local(64, 38));
  cubic(local(37, 38), local(22, 24), local(2, 6));
  cubic(local(-18, -12), local(-35, -24), local(-61, -24));
  cubic(local(-87, -24), local(-105, -13), local(-105, 4));
  cubic(local(-105, 21), local(-87, 32), local(-63, 32));
  cubic(local(-39, 32), local(-15, 22), local(-12, -14));
  const to = curve.last.distance;
  cubic(local(-9, -50), exit, end);
  return { from, to };
}

function flourish(
  curve: Curve,
  motif: Exclude<Motif, "wedding">,
  endY: number,
  sign: number
) {
  const { last, cubic } = curve;
  const mid = (last.y + endY) / 2;
  const p: Local = (x, y) => ({ x: center + sign * x, y: mid + y });
  const enter = { x: last.x, y: last.y - 65 };
  const exit = { x: center, y: endY + 65 };
  const end = { x: center, y: endY };
  switch (motif) {
    case "heartbeat":
      cubic(enter, p(44, 60), p(44, 46));
      cubic(p(44, 30), p(-91, 44), p(-91, 22));
      cubic(p(-91, 0), p(99, 6), p(99, -20));
      cubic(p(99, -43), p(-28, -27), p(-28, -45));
      cubic(p(-28, -57), exit, end);
      break;
    case "heart":
      cubic(enter, p(-36, 51), p(0, 0));
      heart(curve, p);
      cubic(p(-36, -51), exit, end);
      break;
    case "loops":
    case "pair": {
      const draw = motif === "pair" ? heart : loop;
      const lower: Local = (x, y) => p(x * 0.72, 70 + y * 0.72);
      const upper: Local = (x, y) => p(-x * 0.72, -70 + y * 0.72);
      cubic(enter, lower(-36, 51), lower(0, 0));
      draw(curve, lower);
      cubic(lower(-36, -51), upper(-36, 51), upper(0, 0));
      draw(curve, upper);
      cubic(upper(-36, -51), exit, end);
      break;
    }
  }
}

// Both ends of every section approach the aisle vertically. The middle
// handles share a tangent so changing the bend direction never makes a corner.
export function tracePath(start: Point, route: ReturnType<typeof createRoute>) {
  const curve = sampler(start);
  const { cubic } = curve;
  function join(end: Point) {
    const last = curve.last;
    const middle = (last.y + end.y) / 2;
    cubic({ x: last.x, y: middle }, { x: end.x, y: middle }, end);
  }
  let joined = false;
  let logo: ReturnType<typeof wedding> | undefined;
  for (const { y, bend, loop, reverse, motif, logoY } of route) {
    const last = curve.last;
    const height = last.y - y;
    if (height < 140) continue;
    if (motif === "wedding") {
      if (logoY !== undefined && last.y - logoY >= 140) {
        logo = wedding(curve, logoY, y);
      } else {
        join({ x: center, y });
      }
    } else if (!joined && (Math.abs(start.x - center) > 30 || height < 320)) {
      join({ x: center, y });
    } else if (motif) {
      flourish(curve, motif, y, Math.sign(bend));
    } else if (loop) {
      const mid = (last.y + y) / 2;
      const crossing = { x: center, y: mid };
      cubic(
        { x: last.x, y: last.y - 70 },
        { x: center - bend, y: mid + 105 },
        crossing
      );
      cubic(
        { x: center + bend, y: mid - 105 },
        { x: center + bend, y: mid + 105 },
        crossing
      );
      cubic(
        { x: center - bend, y: mid - 105 },
        { x: center, y: y + 70 },
        { x: center, y }
      );
    } else if (!bend) {
      join({ x: center, y });
    } else {
      const mid = {
        x: center + (reverse ? 0 : bend * 0.64),
        y: y + height * 0.5
      };
      const tangent = reverse ? bend * 0.76 : 0;
      cubic(
        { x: last.x, y: last.y - height * 0.21 },
        { x: mid.x + tangent, y: mid.y + height * 0.17 },
        mid
      );
      cubic(
        { x: mid.x - tangent, y: mid.y - height * 0.17 },
        { x: center, y: y + height * 0.21 },
        { x: center, y }
      );
    }
    joined = true;
  }
  join(destination);
  return { ...curve.path(), logo };
}

// A direct strand works from either side, including above the partner.
export function meetingPath(start: Point) {
  const length = Math.hypot(destination.x - start.x, destination.y - start.y);
  return {
    samples: [
      { ...start, distance: 0 },
      { ...destination, distance: length }
    ],
    length
  };
}

export function pointAt(
  { samples, length }: ThreadPath,
  distance: number
): Point {
  if (distance <= 0) return samples[0]!;
  if (distance >= length) return destination;
  let lo = 0,
    hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid]!.distance < distance) lo = mid;
    else hi = mid;
  }
  const a = samples[lo]!,
    b = samples[hi]!;
  const t = (distance - a.distance) / (b.distance - a.distance);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

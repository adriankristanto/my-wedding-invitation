import {
  PLAYER_HITBOX_HEIGHT,
  PLAYER_HITBOX_WIDTH,
  WORLD_PLAYABLE_BOTTOM,
  WORLD_WIDTH,
  type WorldRect
} from "./worldConfig";
import type { MoveVector as Point } from "./types";

// All coordinates refer to the bottom centre of the player's shoes.
const step = 20;
const half = PLAYER_HITBOX_WIDTH / 2;
// Include both playable edges. A grid anchored at x=0 misses the narrow
// passage between the Chapter 3 museum table and the right edge.
const span = WORLD_WIDTH - 2 * half;
const cols = Math.ceil(span / step) + 1;
const stepX = span / (cols - 1);
const clearance = 5;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function expand(rect: WorldRect, margin: number) {
  return {
    left: rect.x - half - margin,
    right: rect.x + rect.width + half + margin,
    top: rect.y - margin,
    bottom: rect.y + rect.height + PLAYER_HITBOX_HEIGHT + margin
  };
}

// Clip the segment against each inflated obstacle before taking a shortcut.
// Contact with an edge is fine, including when starting against a wall.
export function clearSegment(
  a: Point,
  b: Point,
  obstacles: readonly WorldRect[],
  margin = 0
) {
  return !obstacles.some((rect) => {
    const { left, right, top, bottom } = expand(rect, margin);
    if (
      Math.max(a.x, b.x) <= left ||
      Math.min(a.x, b.x) >= right ||
      Math.max(a.y, b.y) <= top ||
      Math.min(a.y, b.y) >= bottom
    )
      return false;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    if (!dx || !dy) return true;
    const x1 = (left - a.x) / dx,
      x2 = (right - a.x) / dx;
    const y1 = (top - a.y) / dy,
      y2 = (bottom - a.y) / dy;
    return (
      Math.max(Math.min(x1, x2), Math.min(y1, y2)) <
      Math.min(Math.max(x1, x2), Math.max(y1, y2))
    );
  });
}

// Search only around the visible journey. A blocked tap resolves to the
// closest reachable tile. No navigation grid is kept between taps.
export function walkPath(
  start: Point,
  tap: Point,
  obstacles: readonly WorldRect[],
  top: number,
  inReach?: (point: Point) => boolean
): Point[] {
  const minY = top + PLAYER_HITBOX_HEIGHT;
  const goal = {
    x: Math.max(half, Math.min(WORLD_WIDTH - half, tap.x)),
    y: Math.max(minY, Math.min(WORLD_PLAYABLE_BOTTOM, tap.y))
  };
  if (inReach?.(start)) return [start];
  if (!inReach && clearSegment(start, goal, obstacles, clearance))
    return [goal];
  const y0 =
    Math.ceil(Math.max(minY, Math.min(start.y, goal.y) - 640) / step) * step;
  const rows =
    Math.floor(
      (Math.min(WORLD_PLAYABLE_BOTTOM, Math.max(start.y, goal.y) + 640) - y0) /
        step
    ) + 1;
  const blocked = new Uint8Array(cols * rows);
  for (const rect of obstacles) {
    const { left, right, top, bottom } = expand(rect, clearance);
    for (
      let row = Math.max(0, Math.ceil((top - y0) / step));
      row < rows && y0 + row * step <= bottom;
      row++
    ) {
      blocked.fill(
        1,
        row * cols + Math.max(0, Math.ceil((left - half) / stepX)),
        row * cols + Math.min(cols, Math.floor((right - half) / stepX) + 1)
      );
    }
  }
  const point = (index: number) => ({
    x: half + (index % cols) * stepX,
    y: y0 + Math.floor(index / cols) * step
  });
  const costs = new Float64Array(blocked.length).fill(Infinity);
  const parent = new Int32Array(blocked.length).fill(-1);
  const open = new Set<number>();
  const scores = new Float64Array(blocked.length);
  let best = -1,
    closest = Infinity;
  function visit(index: number, cost: number, from: number) {
    const p = point(index);
    if (blocked[index] || cost >= costs[index]!) return;
    const gap = distance(p, goal);
    if (gap < closest) {
      best = index;
      closest = gap;
    }
    parent[index] = from;
    costs[index] = cost;
    scores[index] = cost + Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);
    open.add(index);
  }
  // Seed from nearby clear nodes so joystick users can start off-grid.
  const center =
    Math.round((start.y - y0) / step) * cols +
    Math.round((start.x - half) / stepX);
  for (let row = -2; row <= 2; row++)
    for (let col = -2; col <= 2; col++) {
      const index = center + row * cols + col;
      if (index < 0 || index >= blocked.length || blocked[index]) continue;
      const p = point(index);
      if (distance(p, start) < step * 3 && clearSegment(start, p, obstacles))
        visit(index, distance(p, start), -1);
    }
  // Manual movement can squeeze into a gap narrower than the grid's safety
  // margin. Back out along either axis to the nearest reachable clear node.
  let exit: Point | undefined;
  if (!open.size) {
    let nearest = -1;
    let gap = Infinity;
    for (let i = 0; i < blocked.length; i++) {
      if (blocked[i]) continue;
      const p = point(i);
      const d = Math.abs(start.x - p.x) + Math.abs(start.y - p.y);
      if (d >= gap) continue;
      const turn = [
        { x: start.x, y: p.y },
        { x: p.x, y: start.y }
      ].find(
        (corner) =>
          clearSegment(start, corner, obstacles) &&
          clearSegment(corner, p, obstacles)
      );
      if (turn) {
        nearest = i;
        gap = d;
        exit = turn;
      }
    }
    if (nearest >= 0) visit(nearest, gap, -1);
  }
  let arrival = -1;
  while (open.size && (inReach || closest > step * 0.72)) {
    let current = -1;
    for (const index of open)
      if (current < 0 || scores[index]! < scores[current]!) current = index;
    if (inReach?.(point(current))) {
      arrival = current;
      break;
    }
    open.delete(current);
    const col = current % cols;
    if (col > 0) visit(current - 1, costs[current]! + stepX, current);
    if (col + 1 < cols) visit(current + 1, costs[current]! + stepX, current);
    if (current >= cols) visit(current - cols, costs[current]! + step, current);
    if (current + cols < blocked.length)
      visit(current + cols, costs[current]! + step, current);
  }
  if (inReach) best = arrival;
  if (best < 0) return [];
  const path: Point[] = [];
  // Only leave the grid for a final short step we can retrace on the next tap.
  if (
    !inReach &&
    closest <= step * 2 &&
    clearSegment(point(best), goal, obstacles, clearance)
  )
    path.push(goal);
  for (let i = best; i >= 0; i = parent[i]!) path.push(point(i));
  if (exit) path.push(exit);
  // Straighten grid steps into natural diagonals, leaving room to turn.
  const route: Point[] = [];
  let from = start;
  while (path.length) {
    let end = path.findIndex((p) =>
      clearSegment(from, p, obstacles, clearance)
    );
    if (end < 0) end = path.length - 1;
    from = path[end]!;
    route.push(from);
    path.length = end;
  }
  return route;
}

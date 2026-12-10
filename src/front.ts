import { IDS } from "./keys";
import { yearToX } from "./layout";
import type { Node, World } from "./types";
import { arkIds, floodYear } from "./eras";

/** Years between Adam and Eve, then between the people piled on Adam's year. */
const EVE_GAP = 26;
const NEXT_GAP = 11;

export type Stage = {
  heads: Map<string, number>;
  hidden: Set<string>;
  labels: Set<string>;
  reveal: Map<string, number>;
};

const empty = (): Stage => ({
  heads: new Map(),
  hidden: new Set(),
  labels: new Set(),
  reveal: new Map(),
});

let lastStage: Stage = empty();
const smooth = new Map<string, number>();
let smoothAt = 0;

let cachedWorld: World | null = null;
let cachedOrder: string[] = [];
let cachedReveal = new Map<string, number>();
let cachedFlood = 0;
let cachedArk = new Set<string>();

export function currentStage(): Stage {
  return lastStage;
}

function openingCast(world: World, born0: number): { order: string[]; reveal: Map<string, number> } {
  const cluster = new Set<string>();
  for (const [id, node] of world.nodes) {
    if (node.born <= born0 + 4) cluster.add(id);
  }
  const kids = new Map<string, string[]>();
  for (const person of world.byId.values()) {
    const parent = person.father || person.mother;
    if (!parent) continue;
    const list = kids.get(parent);
    if (list) list.push(person.id);
    else kids.set(parent, [person.id]);
  }

  const order: string[] = [];
  const seen = new Set<string>();
  const queue: string[] = [IDS.adam, IDS.eve];
  while (queue.length) {
    const id = queue.shift();
    if (!id || seen.has(id) || !cluster.has(id) || !world.nodes.has(id)) continue;
    seen.add(id);
    order.push(id);
    const person = world.byId.get(id);
    for (const spouse of person?.spouses ?? []) if (cluster.has(spouse)) queue.push(spouse);
    for (const child of kids.get(id) ?? []) if (cluster.has(child)) queue.push(child);
  }
  const rest = [...cluster].filter((id) => !seen.has(id));
  rest.sort((a, b) => (world.byId.get(a)?.name ?? a).localeCompare(world.byId.get(b)?.name ?? b));
  order.push(...rest);

  const reveal = new Map<string, number>();
  order.forEach((id, index) => {
    if (index === 0) reveal.set(id, born0);
    else if (index === 1) reveal.set(id, born0 + EVE_GAP);
    else reveal.set(id, born0 + EVE_GAP + (index - 1) * NEXT_GAP);
  });
  return { order, reveal };
}

function prepare(world: World) {
  if (cachedWorld === world) return;
  cachedWorld = world;
  const adam = world.nodes.get(IDS.adam);
  const born0 = adam?.born ?? world.yearStart;
  const cast = openingCast(world, born0);
  cachedOrder = cast.order;
  cachedReveal = cast.reveal;
  cachedFlood = floodYear(world);
  cachedArk = arkIds(world);
  smooth.clear();
  smoothAt = 0;
}

function glide(id: string, target: number, from: number | undefined, glideK: number, snap: boolean): number {
  const prev = smooth.get(id);
  if (prev == null || snap || Math.abs(prev - target) > 900) {
    const start = from ?? target;
    smooth.set(id, start);
    if (from == null || snap) return target;
  }
  const current = smooth.get(id) ?? target;
  const next = current + (target - current) * glideK;
  smooth.set(id, next);
  return next;
}

/**
 * Playback: people who would share one vertical line are set in a row
 * that travels with the year. Adam is leftmost, Eve is the next dot, then
 * everyone else in family order. Explore: the same row is anchored at
 * Adam's birth so the left end of the chart reads Adam, then Eve.
 */
export function layoutStage(
  world: World,
  playYear: number,
  zoom: number,
  width: number,
  time: number,
  explore: boolean,
): Stage {
  prepare(world);
  const stage = empty();
  const adam = world.nodes.get(IDS.adam);
  if (!adam || width < 40 || zoom < 0.004) {
    lastStage = stage;
    return stage;
  }
  const origin = world.yearOrigin;
  const born0 = adam.born;
  const flood = cachedFlood;
  const revealOf = cachedReveal;
  const openingEnd = born0 + EVE_GAP + cachedOrder.length * NEXT_GAP + 40;

  if (explore) {
    const adamX = yearToX(born0, origin);
    const ids = cachedOrder.filter((id) => world.nodes.has(id));
    placeRow(stage, world, ids, adamX, adamX + 220 * Math.max(1, ids.length), zoom, time, true, "start");
    lastStage = stage;
    return stage;
  }

  if (playYear > flood + 12) {
    for (const id of smooth.keys()) smooth.delete(id);
    lastStage = stage;
    return stage;
  }

  const picked: { id: string; reveal: number }[] = [];
  for (const node of world.nodes.values()) {
    const staggered = revealOf.get(node.id);
    const reveal = staggered ?? node.born;
    if (playYear + 0.05 < reveal) {
      if (staggered != null && node.id !== IDS.adam) stage.hidden.add(node.id);
      continue;
    }
    if (!inRow(node, playYear, reveal, staggered != null, openingEnd, flood, adam.died)) continue;
    picked.push({ id: node.id, reveal });
  }
  picked.sort((a, b) => a.reveal - b.reveal || a.id.localeCompare(b.id));

  const maxCount = Math.max(6, Math.floor((width * 0.9) / 62));
  let row = picked;
  if (row.length > maxCount) {
    const pin = new Set<string>([IDS.adam, IDS.eve]);
    const tail = row.filter((item) => !pin.has(item.id)).slice(-(maxCount - 2));
    const tailIds = new Set(tail.map((item) => item.id));
    row = row.filter((item) => pin.has(item.id) || tailIds.has(item.id));
  }

  const playX = yearToX(playYear, origin);
  const view = width / zoom;
  const right = playX + view * 0.36;
  const leftLimit = playX - view * 0.4;
  placeRow(
    stage,
    world,
    row.map((item) => item.id),
    leftLimit,
    right,
    zoom,
    time,
    false,
    "end",
  );
  for (const item of row) stage.reveal.set(item.id, item.reveal);
  lastStage = stage;
  return stage;
}

function inRow(
  node: Node,
  playYear: number,
  reveal: number,
  staggered: boolean,
  openingEnd: number,
  flood: number,
  adamDied: number,
): boolean {
  if (node.id === IDS.adam || node.id === IDS.eve) return playYear <= adamDied;
  if (staggered) return playYear < openingEnd;
  if (cachedArk.has(node.id) && playYear >= node.born && playYear <= flood + 30) return true;
  if (node.aged && node.born <= playYear && playYear <= node.died && node.born < flood) return true;
  if (playYear - reveal <= 40 && node.born < flood) return true;
  return false;
}

function placeRow(
  stage: Stage,
  world: World,
  ids: string[],
  leftLimit: number,
  right: number,
  zoom: number,
  time: number,
  snap: boolean,
  align: "start" | "end",
) {
  const present = ids.filter((id) => world.nodes.has(id));
  if (!present.length) return;
  const dt = smoothAt === 0 ? 1 / 60 : Math.min(0.05, Math.max(0, (time - smoothAt) / 1000));
  smoothAt = time;
  const glideK = snap ? 1 : 1 - Math.exp(-dt * 6.5);
  const ideal = align === "start" ? Math.min(112 / zoom, 220) : 112 / zoom;
  const span = Math.max(ideal, right - leftLimit);
  const gap = present.length === 1 ? 0 : Math.min(ideal, span / (present.length - 1));
  const used = gap * Math.max(0, present.length - 1);
  const start =
    present.length === 1
      ? align === "start"
        ? leftLimit
        : (leftLimit + right) / 2
      : align === "start"
        ? leftLimit
        : right - used;
  const keep = new Set(present);
  for (const id of smooth.keys()) if (!keep.has(id)) smooth.delete(id);

  present.forEach((id, index) => {
    const target = start + index * gap;
    const from = index > 0 ? smooth.get(present[index - 1]) : undefined;
    const x = glide(id, target, from, glideK, snap);
    stage.heads.set(id, x);
    if (align === "end" || gap * zoom >= 58) stage.labels.add(id);
  });
}

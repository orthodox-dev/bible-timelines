import { DISCIPLE_IDS, IDS } from "./keys";
import type { Edge, Node, Person } from "./types";

export const GAP_X = 172;
export const GAP_Y = 32;
export const YEAR_PX = 8;
export const LANE = 24;

export function yearToX(year: number, origin: number): number {
  return (year - origin) * YEAR_PX;
}

export function lifeOf(person: Person | undefined, hint?: number): { born: number; died: number; aged: boolean } {
  if (!person) return { born: hint ?? 0, died: hint ?? 0, aged: false };
  const birth = person.birthYear;
  const death = person.deathYear;
  if (birth != null && death != null && death > birth) return { born: birth, died: death, aged: true };
  if (birth != null) return { born: birth, died: birth, aged: false };
  if (death != null) return { born: death, died: death, aged: false };
  if (hint != null) return { born: hint, died: hint, aged: false };
  const era = person.eraYear ?? 0;
  return { born: era, died: era, aged: false };
}

function overlapsLife(a0: number, a1: number, b0: number, b1: number): boolean {
  const ae = a1 <= a0 ? a0 + 0.4 : a1;
  const be = b1 <= b0 ? b0 + 0.4 : b1;
  return a0 < be && b0 < ae;
}

export function assignLives(
  nodes: Map<string, Node>,
  byId: Map<string, Person>,
  spine: string[],
  hints?: Map<string, number>,
): { origin: number; start: number; end: number } {
  const lives = new Map<string, { born: number; died: number; aged: boolean }>();
  let start = Infinity;
  let end = -Infinity;
  for (const [id] of nodes) {
    const life = lifeOf(byId.get(id), hints?.get(id));
    lives.set(id, life);
    start = Math.min(start, life.born);
    end = Math.max(end, life.died);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    start = -4003;
    end = 96;
  }

  const lanes = new Map<number, { born: number; died: number }[]>();
  const laneOf = new Map<string, number>();
  const free = (lane: number, born: number, died: number) => {
    const list = lanes.get(lane);
    if (!list) return true;
    return list.every((item) => !overlapsLife(item.born, item.died, born, died));
  };
  const claim = (lane: number, born: number, died: number) => {
    const list = lanes.get(lane);
    if (list) list.push({ born, died });
    else lanes.set(lane, [{ born, died }]);
  };
  const pick = (prefer: number, born: number, died: number) => {
    if (free(prefer, born, died)) return prefer;
    for (let step = 1; step < 6000; step += 1) {
      if (free(prefer + step, born, died)) return prefer + step;
      if (free(prefer - step, born, died)) return prefer - step;
    }
    return prefer;
  };

  const spineSet = new Set(spine);
  const seen = new Set<string>();
  const order: string[] = [];
  for (const id of spine) {
    if (nodes.has(id) && !seen.has(id)) {
      order.push(id);
      seen.add(id);
    }
  }
  const rest = [...nodes.keys()].filter((id) => !seen.has(id));
  rest.sort((a, b) => (lives.get(a)?.born ?? 0) - (lives.get(b)?.born ?? 0) || a.localeCompare(b));
  order.push(...rest);

  for (const id of order) {
    const life = lives.get(id) ?? { born: start, died: start, aged: false };
    const person = byId.get(id);
    const parentId = person?.father || person?.mother;
    const parentLane = parentId ? laneOf.get(parentId) : undefined;
    const prefer = id === IDS.eve ? 1 : spineSet.has(id) ? 0 : parentLane ?? 0;
    const lane = pick(prefer, life.born, life.died);
    laneOf.set(id, lane);
    claim(lane, life.born, life.died);
    const node = nodes.get(id);
    if (!node) continue;
    node.born = life.born;
    node.died = life.died;
    node.aged = life.aged;
    node.x = yearToX(life.born, start);
    node.x1 = yearToX(life.died, start);
    node.y = lane * LANE;
  }

  return { origin: start, start, end };
}

function acquire(taken: Set<number>, preferred: number): number {
  const base = Math.round(preferred / GAP_Y);
  if (!taken.has(base)) {
    taken.add(base);
    return base * GAP_Y;
  }
  for (let step = 1; step < 6000; step += 1) {
    if (!taken.has(base + step)) {
      taken.add(base + step);
      return (base + step) * GAP_Y;
    }
    if (!taken.has(base - step)) {
      taken.add(base - step);
      return (base - step) * GAP_Y;
    }
  }
  return preferred;
}

export function placeNodes(
  people: Person[],
  genOf: Map<string, number>,
  roleOf: (id: string) => Node["role"],
  onMary: Set<string>,
  onJoseph: Set<string>,
  spine: string[],
  children: Map<string, string[]>,
): Map<string, Node> {
  const byId = new Map(people.map((person) => [person.id, person]));
  const spineSet = new Set(spine);
  const gospel = new Set<string>([...onMary, ...onJoseph]);
  const nodes = new Map<string, Node>();
  const columns = new Map<number, string[]>();

  for (const person of people) {
    const gen = genOf.get(person.id) ?? 0;
    const list = columns.get(gen);
    if (list) list.push(person.id);
    else columns.set(gen, [person.id]);
  }

  const discipleOrder = new Map(
    [...DISCIPLE_IDS].map((id) => [id, DISCIPLE_IDS.size]),
  );
  ["peter_2745", "andrew_264", "james_717", "john_1677", "philip_2344", "bartholomew_405", "thomas_2851", "matthew_1971", "james_718", "lebbaeus_1815", "simon_2746", "judas_1760"].forEach(
    (id, index) => discipleOrder.set(id, index),
  );

  const gens = [...columns.keys()].sort((a, b) => a - b);
  for (const gen of gens) {
    const ids = columns.get(gen) ?? [];
    const taken = new Set<number>();
    const spineHere = ids.find((id) => spineSet.has(id));
    if (spineHere) {
      taken.add(0);
      nodes.set(spineHere, blank(spineHere, gen, 0, roleOf, onMary, onJoseph, spineSet, children, byId));
    }

    const rest = ids.filter((id) => id !== spineHere);
    rest.sort((a, b) => {
      const rank = rankOf(a, byId, spineSet, gospel, children) - rankOf(b, byId, spineSet, gospel, children);
      if (rank) return rank;
      return fanOrder(a, discipleOrder) - fanOrder(b, discipleOrder) || a.localeCompare(b);
    });

    for (const id of rest) {
      const person = byId.get(id);
      const preferred = preferredY(person, nodes, byId);
      const y = acquire(taken, preferred);
      nodes.set(id, blank(id, gen, y, roleOf, onMary, onJoseph, spineSet, children, byId));
    }
  }

  const adam = nodes.get(IDS.adam);
  const eve = nodes.get(IDS.eve);
  if (adam && eve) {
    eve.x = adam.x + 86;
    eve.y = adam.y;
  }

  return nodes;
}

function blank(
  id: string,
  gen: number,
  y: number,
  roleOf: (id: string) => Node["role"],
  onMary: Set<string>,
  onJoseph: Set<string>,
  spineSet: Set<string>,
  children: Map<string, string[]>,
  byId: Map<string, Person>,
): Node {
  const person = byId.get(id);
  const linked = Boolean(
    person?.father || person?.mother || person?.legalFather || (children.get(id)?.length ?? 0) > 0,
  );
  return {
    id,
    x: gen * GAP_X,
    x1: gen * GAP_X,
    y,
    gen,
    born: 0,
    died: 0,
    aged: false,
    role: roleOf(id),
    onMary: onMary.has(id),
    onJoseph: onJoseph.has(id),
    onSpine: spineSet.has(id),
    linked,
    rooted: false,
  };
}

function rankOf(
  id: string,
  byId: Map<string, Person>,
  spineSet: Set<string>,
  gospel: Set<string>,
  children: Map<string, string[]>,
): number {
  if (id === IDS.adam) return 0;
  if (id === IDS.eve) return 1;
  const person = byId.get(id);
  if (!person) return 9;
  if (
    id === IDS.baptist ||
    id === IDS.matthias ||
    DISCIPLE_IDS.has(id) ||
    id === IDS.mary ||
    id === IDS.jesus
  ) {
    return 1;
  }
  if (person.spouses.some((spouse) => gospel.has(spouse) || spineSet.has(spouse))) return 2;
  const parent = person.father || person.mother;
  if (parent && spineSet.has(parent)) return 3;
  if (parent && gospel.has(parent)) return 4;
  if (parent || (children.get(id)?.length ?? 0) > 0) return 5;
  return 6;
}

function fanOrder(id: string, discipleOrder: Map<string, number>): number {
  if (id === IDS.baptist) return -2;
  if (id === IDS.mary) return -1;
  if (discipleOrder.has(id) && DISCIPLE_IDS.has(id)) return discipleOrder.get(id) ?? 20;
  if (id === IDS.matthias) return 40;
  return 100;
}

function preferredY(
  person: Person | undefined,
  nodes: Map<string, Node>,
  byId: Map<string, Person>,
): number {
  if (!person) return 0;
  if (person.id === IDS.adam || person.id === IDS.eve) return 0;
  if (
    person.id === IDS.baptist ||
    person.id === IDS.matthias ||
    person.id === IDS.mary ||
    DISCIPLE_IDS.has(person.id)
  ) {
    return 0;
  }
  for (const spouseId of person.spouses) {
    const spouse = nodes.get(spouseId);
    if (spouse) return spouse.y;
  }
  const parentId = person.father || person.mother;
  if (parentId) {
    const parent = nodes.get(parentId);
    if (parent) return parent.y;
    const parentPerson = byId.get(parentId);
    const knownSpouse = parentPerson?.spouses.find((id) => nodes.has(id));
    if (knownSpouse) return nodes.get(knownSpouse)?.y ?? 0;
  }
  return 0;
}

export function buildEdges(people: Person[], kin: { a: string; b: string }[]): Edge[] {
  const edges: Edge[] = [];
  const marriages = new Set<string>();
  for (const person of people) {
    if (person.father && person.id !== IDS.jesus) {
      edges.push({ from: person.father, to: person.id, kind: "father" });
    }
    if (person.mother) edges.push({ from: person.mother, to: person.id, kind: "mother" });
    if (person.legalFather) edges.push({ from: person.legalFather, to: person.id, kind: "legal" });
    for (const spouse of person.spouses) {
      const key = [person.id, spouse].sort().join("|");
      if (marriages.has(key)) continue;
      marriages.add(key);
      edges.push({ from: person.id, to: spouse, kind: "marriage" });
    }
  }
  for (const link of kin) edges.push({ from: link.a, to: link.b, kind: "kin" });
  return edges;
}

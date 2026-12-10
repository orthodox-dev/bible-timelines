import { DISCIPLE_IDS, IDS } from "./keys";
import { assignLives, buildEdges, placeNodes } from "./layout";
import { buildTimeline } from "./timeline";
import type { BibleFile, LineMode, Person, Role, World } from "./types";

function spineHints(spine: string[], byId: Map<string, Person>): Map<string, number> {
  const dated: { index: number; year: number }[] = [];
  spine.forEach((id, index) => {
    const year = byId.get(id)?.birthYear;
    if (year != null) dated.push({ index, year });
  });
  const hints = new Map<string, number>();
  for (let index = 0; index < spine.length; index += 1) {
    const person = byId.get(spine[index]);
    if (!person || person.birthYear != null || person.deathYear != null) continue;
    const previous = [...dated].reverse().find((mark) => mark.index < index);
    const next = dated.find((mark) => mark.index > index);
    if (!previous || !next || next.index === previous.index) continue;
    const t = (index - previous.index) / (next.index - previous.index);
    hints.set(spine[index], previous.year + t * (next.year - previous.year));
  }
  return hints;
}

function birthParent(person: Person): string | undefined {
  if (person.id === IDS.jesus) return person.mother;
  return person.father || person.mother;
}

function walk(start: string, next: (id: string) => string | undefined): string[] {
  const path: string[] = [];
  const seen = new Set<string>();
  let current: string | undefined = start;
  while (current && !seen.has(current)) {
    seen.add(current);
    path.push(current);
    current = next(current);
  }
  return path.reverse();
}

function interpolate(year: number, anchors: { year: number; gen: number }[]): number {
  if (!anchors.length) return 0;
  if (year <= anchors[0].year) return anchors[0].gen;
  const last = anchors[anchors.length - 1];
  if (year >= last.year) {
    const extra = Math.round((year - last.year) / 28);
    return last.gen + Math.max(0, Math.min(extra, 6));
  }
  for (let index = 1; index < anchors.length; index += 1) {
    const right = anchors[index];
    const left = anchors[index - 1];
    if (year > right.year || right.year === left.year) continue;
    const t = (year - left.year) / (right.year - left.year);
    return Math.round(left.gen + t * (right.gen - left.gen));
  }
  return last.gen;
}

function leadRank(id: string): number {
  if (id === IDS.adam) return 0;
  if (id === IDS.eve) return 1;
  return 2;
}

export function buildWorld(file: BibleFile, followId: string, line: LineMode): World {
  const people = [...file.people].sort((a, b) => leadRank(a.id) - leadRank(b.id));
  const byId = new Map(people.map((person) => [person.id, person]));
  const target = byId.get(followId) ? followId : IDS.jesus;
  const gen = new Map<string, number>();
  gen.set(IDS.adam, 0);
  gen.set(IDS.eve, 0);
  const visiting = new Set<string>();
  const unrooted = new Set<string>();

  const generation = (id: string): number | undefined => {
    if (gen.has(id)) return gen.get(id);
    if (unrooted.has(id) || visiting.has(id)) return undefined;
    visiting.add(id);
    const person = byId.get(id);
    const parent = person ? birthParent(person) : undefined;
    const parentGen = parent && byId.has(parent) ? generation(parent) : undefined;
    visiting.delete(id);
    if (parentGen == null) {
      unrooted.add(id);
      return undefined;
    }
    const value = parentGen + 1;
    gen.set(id, value);
    return value;
  };

  for (const person of people) generation(person.id);

  const marySpine = new Set(walk(IDS.mary, (id) => birthParent(byId.get(id) as Person)));
  marySpine.add(IDS.jesus);
  marySpine.add(IDS.adam);
  const anchors = people
    .filter((person) => person.birthYear != null && marySpine.has(person.id) && gen.has(person.id))
    .map((person) => ({ year: person.birthYear as number, gen: gen.get(person.id) as number }))
    .sort((a, b) => a.year - b.year || a.gen - b.gen);
  const compactAnchors: { year: number; gen: number }[] = [];
  for (const anchor of anchors) {
    const previous = compactAnchors[compactAnchors.length - 1];
    if (previous && anchor.gen < previous.gen) continue;
    if (previous && previous.year === anchor.year) previous.gen = anchor.gen;
    else compactAnchors.push({ ...anchor });
  }

  for (const person of people) {
    if (gen.has(person.id)) continue;
    const year = person.birthYear ?? person.eraYear ?? 0;
    gen.set(person.id, Math.max(0, interpolate(year, compactAnchors)));
  }

  for (let pass = 0; pass < 40; pass += 1) {
    let changed = false;
    for (const person of people) {
      if (!unrooted.has(person.id)) continue;
      const parentId = birthParent(person);
      if (!parentId || !gen.has(parentId)) continue;
      const desired = (gen.get(parentId) as number) + 1;
      if (gen.get(person.id) !== desired) {
        gen.set(person.id, desired);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const jesusGen = gen.get(IDS.jesus) ?? 0;
  const pinned = new Set<string>([...DISCIPLE_IDS, IDS.baptist, IDS.matthias]);
  for (const id of pinned) {
    if (byId.has(id)) gen.set(id, jesusGen);
  }
  for (const id of pinned) {
    const person = byId.get(id);
    const parentId = person ? birthParent(person) : undefined;
    if (!parentId) continue;
    const parent = byId.get(parentId);
    if (!parent || parent.father || parent.mother) continue;
    const parentGen = gen.get(parentId) ?? jesusGen;
    if (parentGen >= jesusGen) gen.set(parentId, Math.max(0, jesusGen - 1));
  }

  for (let pass = 0; pass < 40; pass += 1) {
    let changed = false;
    for (const person of people) {
      if (pinned.has(person.id)) continue;
      const parentId = birthParent(person);
      if (!parentId || !gen.has(parentId)) continue;
      const parentGen = gen.get(parentId) as number;
      if ((gen.get(person.id) as number) <= parentGen) {
        gen.set(person.id, parentGen + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const maryLine = new Set(walk(IDS.mary, (id) => birthParent(byId.get(id) as Person)));
  maryLine.add(IDS.jesus);
  const josephLine = new Set(walk(IDS.joseph, (id) => birthParent(byId.get(id) as Person)));

  const spine = walk(target, (id) => {
    const person = byId.get(id);
    if (!person) return undefined;
    if (id === IDS.jesus && line === "joseph") return person.legalFather;
    if (id === IDS.jesus) return person.mother;
    return birthParent(person);
  });

  const rootMemo = new Map<string, boolean>();
  const reachesAdam = (id: string): boolean => {
    const seen: string[] = [];
    const guard = new Set<string>();
    let current: string | undefined = id;
    while (current && !guard.has(current)) {
      const cached = rootMemo.get(current);
      if (cached != null) {
        for (const step of seen) rootMemo.set(step, cached);
        return cached;
      }
      guard.add(current);
      seen.push(current);
      if (current === IDS.adam) {
        for (const step of seen) rootMemo.set(step, true);
        return true;
      }
      const person = byId.get(current);
      current = person ? birthParent(person) : undefined;
    }
    for (const step of seen) rootMemo.set(step, false);
    return false;
  };

  const roleOf = (id: string): Role => {
    if (id === IDS.jesus) return "jesus";
    if (id === IDS.mary) return "mary";
    if (id === IDS.baptist) return "baptist";
    if (DISCIPLE_IDS.has(id)) return "disciple";
    if (id === IDS.matthias) return "matthias";
    const kind = byId.get(id)?.kind;
    if (kind === "angel") return "angel";
    if (kind === "spirit") return "spirit";
    if (maryLine.has(id) || josephLine.has(id)) return "line";
    return "person";
  };

  const children = new Map<string, string[]>();
  for (const person of people) {
    const parentId = birthParent(person);
    if (!parentId) continue;
    const list = children.get(parentId);
    if (list) list.push(person.id);
    else children.set(parentId, [person.id]);
  }

  const nodes = placeNodes(people, gen, roleOf, maryLine, josephLine, spine, children);
  for (const [id, node] of nodes) node.rooted = id === IDS.eve || reachesAdam(id);
  const span = assignLives(nodes, byId, spine, spineHints(spine, byId));

  const timeline = buildTimeline(nodes, byId);
  return {
    byId,
    nodes,
    edges: buildEdges(people, file.kin),
    spine,
    followId: target,
    endGen: span.end,
    spanGen: span.end,
    eraGen: file.chronology?.nativityYear ?? -5,
    nativityYear: file.chronology?.nativityYear ?? -5,
    flightYear: file.chronology?.flightYear ?? -3,
    herodDeathYear: file.chronology?.herodDeathYear ?? -2.75,
    returnYear: file.chronology?.returnYear ?? -2.4,
    yearOrigin: span.origin,
    yearStart: span.start,
    yearEnd: span.end,
    timeline,
    line,
  };
}

export function lineageToAdam(byId: Map<string, Person>, start: string): string[] {
  const path: string[] = [];
  const seen = new Set<string>();
  let current: string | undefined = start;
  while (current && !seen.has(current)) {
    seen.add(current);
    path.push(current);
    if (current === IDS.adam) break;
    const person = byId.get(current);
    if (!person) break;
    if (current === IDS.jesus) current = person.mother;
    else current = person.father || person.mother || person.legalFather;
  }
  return path;
}

export function personOnSpine(world: World, year: number): string | null {
  let current: string | null = null;
  let born = -Infinity;
  for (const id of world.spine) {
    const node = world.nodes.get(id);
    if (!node || node.born > year + 0.2) continue;
    if (node.born >= born) {
      current = id;
      born = node.born;
    }
  }
  return current;
}

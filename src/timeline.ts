import type { Node, Person, YearMark } from "./types";

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function buildTimeline(nodes: Map<string, Node>, byId: Map<string, Person>): YearMark[] {
  const births = new Map<number, number[]>();
  const spineYear = new Map<number, number>();
  for (const [id, node] of nodes) {
    const year = byId.get(id)?.birthYear;
    if (year == null) continue;
    const list = births.get(node.gen);
    if (list) list.push(year);
    else births.set(node.gen, [year]);
    if (node.onSpine) spineYear.set(node.gen, year);
  }

  const marks: YearMark[] = [];
  for (const gen of [...births.keys()].sort((a, b) => a - b)) {
    const year = spineYear.get(gen) ?? median(births.get(gen) ?? []);
    const previous = marks[marks.length - 1];
    if (previous && (gen <= previous.gen || year <= previous.year)) continue;
    marks.push({ gen, year });
  }

  const last = marks[marks.length - 1];
  if (!last) return marks;

  const later = new Map<number, number[]>();
  for (const [id, node] of nodes) {
    if (node.gen <= last.gen) continue;
    const year = byId.get(id)?.eraYear;
    if (year == null || year < 1) continue;
    const list = later.get(node.gen);
    if (list) list.push(year);
    else later.set(node.gen, [year]);
  }
  for (const gen of [...later.keys()].sort((a, b) => a - b)) {
    const list = later.get(gen) ?? [];
    if (list.length < 3) continue;
    const year = median(list);
    const previous = marks[marks.length - 1];
    if (gen > previous.gen && year > previous.year) marks.push({ gen, year });
  }
  return marks;
}

export function yearAtGen(marks: YearMark[], gen: number): number {
  if (!marks.length) return 1;
  if (marks.length === 1 || gen <= marks[0].gen) {
    if (marks.length < 2) return marks[0].year;
    const slope = (marks[1].year - marks[0].year) / (marks[1].gen - marks[0].gen);
    return marks[0].year + (gen - marks[0].gen) * slope;
  }
  for (let index = 1; index < marks.length; index += 1) {
    const right = marks[index];
    const left = marks[index - 1];
    if (gen <= right.gen) {
      const t = (gen - left.gen) / (right.gen - left.gen);
      return left.year + t * (right.year - left.year);
    }
  }
  const end = marks.length - 1;
  const slope = (marks[end].year - marks[end - 1].year) / (marks[end].gen - marks[end - 1].gen);
  return marks[end].year + (gen - marks[end].gen) * slope;
}

export function genAtYear(marks: YearMark[], year: number): number {
  if (!marks.length) return 0;
  if (marks.length === 1 || year <= marks[0].year) {
    if (marks.length < 2) return marks[0].gen;
    const slope = (marks[1].gen - marks[0].gen) / (marks[1].year - marks[0].year);
    return marks[0].gen + (year - marks[0].year) * slope;
  }
  for (let index = 1; index < marks.length; index += 1) {
    const right = marks[index];
    const left = marks[index - 1];
    if (year <= right.year) {
      const t = (year - left.year) / (right.year - left.year);
      return left.gen + t * (right.gen - left.gen);
    }
  }
  const end = marks.length - 1;
  const slope = (marks[end].gen - marks[end - 1].gen) / (marks[end].year - marks[end - 1].year);
  return marks[end].gen + (year - marks[end].year) * slope;
}

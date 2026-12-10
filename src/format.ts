import type { KinLink, Person, SourceKind } from "./types";

export function sourceLabel(source?: SourceKind): string {
  if (source === "church-tradition") return "Church tradition";
  if (source === "church-history") return "Church history";
  return "Biblical text";
}

export function formatYear(year: number): string {
  if (year <= 0) return `${1 - year} BC`;
  return `${year} AD`;
}

export function formatMoment(year: number): string {
  if (year >= -0.05 && year < 1) return "1 BC | 1 AD";
  return formatYear(Math.round(year));
}

export function relatives(person: Person, byId: Map<string, Person>): string[] {
  const lines: string[] = [];
  const nameOf = (id?: string) => (id ? byId.get(id)?.name : undefined);
  const father = nameOf(person.father);
  const mother = nameOf(person.mother);
  const guardian = nameOf(person.legalFather);
  if (father) lines.push(`Father: ${father}`);
  if (mother) lines.push(`Mother: ${mother}`);
  if (guardian) lines.push(`Guardian: ${guardian}`);
  if (person.spouses.length) {
    const names = person.spouses.map((id) => nameOf(id)).filter(Boolean);
    if (names.length) lines.push(`Married to ${names.join(", ")}`);
  }
  return lines;
}

export function connectedPeople(
  person: Person,
  byId: Map<string, Person>,
  kin: KinLink[],
): { id: string; label: string; name: string }[] {
  const out: { id: string; label: string; name: string }[] = [];
  const push = (id: string | undefined, label: string) => {
    if (!id || out.some((item) => item.id === id)) return;
    const other = byId.get(id);
    if (!other) return;
    out.push({ id, label, name: other.name.split(" · ")[0] });
  };
  push(person.father, "Father");
  push(person.mother, "Mother");
  push(person.legalFather, "Guardian");
  for (const id of person.spouses) push(id, "Married");
  for (const link of kin) {
    if (link.a === person.id) push(link.b, link.label);
    else if (link.b === person.id) push(link.a, link.label);
  }
  let children = 0;
  for (const other of byId.values()) {
    if (children >= 8) break;
    if (other.father === person.id || other.mother === person.id) {
      push(other.id, "Child");
      children += 1;
    } else if (other.legalFather === person.id) {
      push(other.id, "Ward");
      children += 1;
    }
  }
  return out;
}

import type { World } from "./types";

const NOAH = "noah_2210";
const MOSES = "moses_2108";

export type EraEvent = {
  id: string;
  year: number;
  title: string;
  detail: string;
  /** Background after this year, until the next event. */
  color: string;
  major?: boolean;
};

export function floodYear(world: World): number {
  const noah = world.byId.get(NOAH);
  if (noah?.birthYear != null) return noah.birthYear + 600;
  return -2347;
}

/** Noah's house: Noah, his children, and their wives when the data records them. */
export function arkIds(world: World): Set<string> {
  const ids = new Set<string>([NOAH]);
  const noah = world.byId.get(NOAH);
  for (const id of noah?.spouses ?? []) ids.add(id);
  for (const person of world.byId.values()) {
    if (person.father !== NOAH && person.mother !== NOAH) continue;
    ids.add(person.id);
    for (const spouse of person.spouses) ids.add(spouse);
  }
  return ids;
}

export function endedAt(born: number, died: number, id: string, flood: number, ark: Set<string>): number {
  if (ark.has(id) || died <= flood || born >= flood) return died;
  return flood;
}

/**
 * Bands run left to right. Temple years are the historical markers
 * (Solomon's house, 586 BC, 516 BC, 70 AD), not a person's birth year.
 * The Promised Land uses Moses's death year from the data.
 */
export function eraEvents(world: World): EraEvent[] {
  const moses = world.byId.get(MOSES);
  const land = moses?.deathYear ?? -1450;
  return [
    {
      id: "flood",
      year: floodYear(world),
      title: "The Flood",
      detail: "Noah, Shem, Ham, and Japheth",
      color: "#0e3242",
      major: true,
    },
    {
      id: "land",
      year: land,
      title: "The Promised Land",
      detail: "Israel crosses after Moses",
      color: "#1a2a16",
    },
    {
      id: "temple",
      year: -966,
      title: "The Temple",
      detail: "Solomon builds the house",
      color: "#3a2812",
    },
    {
      id: "exile",
      year: -585,
      title: "Temple destroyed",
      detail: "Jerusalem falls",
      color: "#1a2230",
    },
    {
      id: "second",
      year: -515,
      title: "Temple rebuilt",
      detail: "The second house",
      color: "#3a2c16",
    },
    {
      id: "fall",
      year: 70,
      title: "Temple destroyed",
      detail: "Jerusalem, 70 AD",
      color: "#101820",
    },
  ];
}

export const CREATION_COLOR = "#1c140e";

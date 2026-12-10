export type Gender = "m" | "f" | "u";
export type Canon = "protestant" | "deuterocanon" | "tradition";
export type SourceKind = "scripture" | "church-history" | "church-tradition";
export type Kind = "human" | "angel" | "spirit";
export type LineMode = "mary" | "joseph";

export type Passage = { ref: string; text: string };

export type Person = {
  id: string;
  name: string;
  gender: Gender;
  spouses: string[];
  verseCount: number;
  refs: string[];
  passages?: Passage[];
  canon: Canon;
  source?: SourceKind;
  dateSource?: SourceKind;
  father?: string;
  mother?: string;
  legalFather?: string;
  birthYear?: number;
  deathYear?: number;
  eraYear?: number;
  primaryRef?: string;
  primaryText?: string;
  note?: string;
  kind?: Kind;
};

export type KinLink = {
  a: string;
  b: string;
  ref: string;
  label: string;
};

export type Chronology = {
  nativityYear: number;
  flightYear: number;
  herodDeathYear: number;
  returnYear: number;
};

export type BibleFile = {
  people: Person[];
  kin: KinLink[];
  chronology?: Chronology;
  counts: { total: number; protestant: number; deuterocanon: number; tradition?: number };
};

export type Role =
  | "jesus"
  | "mary"
  | "baptist"
  | "disciple"
  | "matthias"
  | "line"
  | "angel"
  | "spirit"
  | "person";

export type EdgeKind = "father" | "mother" | "legal" | "marriage" | "kin";

export type Edge = {
  from: string;
  to: string;
  kind: EdgeKind;
};

export type Node = {
  id: string;
  x: number;
  x1: number;
  y: number;
  gen: number;
  born: number;
  died: number;
  aged: boolean;
  role: Role;
  onMary: boolean;
  onJoseph: boolean;
  onSpine: boolean;
  linked: boolean;
  rooted: boolean;
};

export type YearMark = { gen: number; year: number };

export type World = {
  byId: Map<string, Person>;
  nodes: Map<string, Node>;
  edges: Edge[];
  spine: string[];
  followId: string;
  endGen: number;
  spanGen: number;
  eraGen: number;
  nativityYear: number;
  flightYear: number;
  herodDeathYear: number;
  returnYear: number;
  yearOrigin: number;
  yearStart: number;
  yearEnd: number;
  timeline: YearMark[];
  line: LineMode;
};

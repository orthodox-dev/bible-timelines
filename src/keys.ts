export const IDS = {
  adam: "adam_78",
  eve: "eve_1231",
  jesus: "jesus_905",
  mary: "mary_1938",
  joseph: "joseph_1715",
  baptist: "john_1676",
  elizabeth: "elisabeth_1152",
  matthias: "matthias_1972",
} as const;

export const DISCIPLES: { id: string; label: string }[] = [
  { id: "peter_2745", label: "Peter" },
  { id: "andrew_264", label: "Andrew" },
  { id: "james_717", label: "James" },
  { id: "john_1677", label: "John" },
  { id: "philip_2344", label: "Philip" },
  { id: "bartholomew_405", label: "Bartholomew" },
  { id: "thomas_2851", label: "Thomas" },
  { id: "matthew_1971", label: "Matthew" },
  { id: "james_718", label: "James of Alphaeus" },
  { id: "lebbaeus_1815", label: "Thaddaeus" },
  { id: "simon_2746", label: "Simon" },
  { id: "judas_1760", label: "Judas" },
];

export const DISCIPLE_IDS = new Set(DISCIPLES.map((person) => person.id));

export const SHORT_LABEL: Record<string, string> = {
  [IDS.jesus]: "Jesus",
  [IDS.eve]: "Eve",
  [IDS.mary]: "Mary",
  [IDS.baptist]: "John",
  [IDS.matthias]: "Matthias",
  ...Object.fromEntries(DISCIPLES.map((person) => [person.id, person.label.split(" ")[0]])),
};

export const SUBTITLE: Record<string, string> = {
  [IDS.mary]: "Mother of God",
  [IDS.baptist]: "the Baptist",
  james_718: "of Alphaeus",
  judas_1760: "Iscariot",
  [IDS.matthias]: "in Judas's place",
};

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deuterocanonPeople } from "./deuterocanon.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const raw = (name) => JSON.parse(readFileSync(resolve(root, "data/raw", name), "utf8"));

const SKIP = new Set(["god_1324", "holy_spirit_7400"]);
const ANGELS = new Set(["gabriel_1261", "michael_2068"]);
const SPIRITS = new Set(["satan_2476", "apollyon_2"]);

const FEATURED = {
  adam_78: {
    primaryRef: "Genesis 2:7",
    primaryText:
      "And the LORD God formed man of the dust of the ground, and breathed into his nostrils the breath of life; and man became a living soul.",
    note: "Luke 3:38 calls Adam the son of God. God is not drawn as a person in this human tree.",
  },
  eve_1231: {
    primaryRef: "Genesis 2:22",
    primaryText:
      "And the rib, which the LORD God had taken from man, made he a woman, and brought her unto the man.",
  },
  mary_1938: {
    primaryRef: "Luke 1:43",
    primaryText: "And whence is this to me, that the mother of my Lord should come to me?",
    note: "Mother of God, the Theotokos. This tree follows the traditional Coptic reading: Luke 3 is the line through Mary, and Matthew 1 is Joseph's line. Luke 3:23 names Joseph, then Heli. The Gospels do not write out a family tree for Mary herself.",
  },
  jesus_905: {
    primaryRef: "Luke 2:11",
    primaryText:
      "For unto you is born this day in the city of David a Saviour, which is Christ the Lord.",
    note: "Born of Mary. Joseph is Mary's husband and Jesus's guardian (Matthew 1:16, 18-25), not a father who begat him. Luke 3:23 says he was the son of Joseph, as was supposed.",
  },
  joseph_1715: {
    primaryRef: "Matthew 1:16",
    primaryText:
      "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.",
    note: "Husband of Mary and guardian of Jesus.",
  },
  john_1676: {
    primaryRef: "John 1:23",
    primaryText:
      "He said, I am the voice of one crying in the wilderness, Make straight the way of the Lord, as said the prophet Esaias.",
  },
  elisabeth_1152: {
    primaryRef: "Luke 1:36",
    primaryText:
      "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren.",
    note: "Kinswoman of Mary. The King James Version says cousin. Luke 1:36 is the verse.",
  },
  peter_2745: {
    primaryRef: "Matthew 16:16",
    primaryText: "And Simon Peter answered and said, Thou art the Christ, the Son of the living God.",
  },
  andrew_264: {
    primaryRef: "John 1:40",
    primaryText: "One of the two which heard John speak, and followed him, was Andrew, Simon Peter's brother.",
  },
  james_717: {
    primaryRef: "Matthew 4:21",
    primaryText:
      "And going on from thence, he saw other two brethren, James the son of Zebedee, and John his brother, in a ship with Zebedee their father, mending their nets; and he called them.",
  },
  john_1677: {
    primaryRef: "John 19:26",
    primaryText:
      "When Jesus therefore saw his mother, and the disciple standing by, whom he loved, he saith unto his mother, Woman, behold thy son!",
  },
  philip_2344: {
    primaryRef: "John 1:45",
    primaryText:
      "Philip findeth Nathanael, and saith unto him, We have found him, of whom Moses in the law, and the prophets, did write, Jesus of Nazareth, the son of Joseph.",
  },
  bartholomew_405: {
    primaryRef: "Matthew 10:3",
    primaryText:
      "Philip, and Bartholomew; Thomas, and Matthew the publican; James the son of Alphaeus, and Lebbaeus, whose surname was Thaddaeus.",
    note: "The Coptic Church remembers Bartholomew as Nathanael, whom Philip brought to Jesus (John 1:45). The two names are kept separate here because the Gospels do not say they are the same man.",
  },
  thomas_2851: {
    primaryRef: "John 20:28",
    primaryText: "And Thomas answered and said unto him, My Lord and my God.",
  },
  matthew_1971: {
    primaryRef: "Matthew 9:9",
    primaryText:
      "And as Jesus passed forth from thence, he saw a man, named Matthew, sitting at the receipt of custom: and he saith unto him, Follow me. And he arose, and followed him.",
  },
  james_718: {
    primaryRef: "Matthew 10:3",
    primaryText:
      "Philip, and Bartholomew; Thomas, and Matthew the publican; James the son of Alphaeus, and Lebbaeus, whose surname was Thaddaeus.",
  },
  lebbaeus_1815: {
    primaryRef: "Matthew 10:3",
    primaryText:
      "Philip, and Bartholomew; Thomas, and Matthew the publican; James the son of Alphaeus, and Lebbaeus, whose surname was Thaddaeus.",
  },
  simon_2746: {
    primaryRef: "Luke 6:15",
    primaryText: "Matthew and Thomas, James the son of Alphaeus, and Simon called Zelotes.",
    note: "Matthew 10:4 calls him the Canaanite. Luke 6:15 calls him Zelotes, the zealot.",
  },
  judas_1760: {
    primaryRef: "Matthew 10:4",
    primaryText: "Simon the Canaanite, and Judas Iscariot, who also betrayed him.",
  },
  matthias_1972: {
    primaryRef: "Acts 1:26",
    primaryText:
      "And they gave forth their lots; and the lot fell upon Matthias; and he was numbered with the eleven apostles.",
    note: "Chosen after the ascension to take the place Judas left. He is not one of the Twelve named by Jesus in Matthew 10.",
  },
};

const BROTHER_NOTE =
  "The Gospels call him a brother of Jesus (Mark 6:3). The Coptic Church teaches that Mary remained a virgin, and understands these brothers as kinsmen, not as sons born of her. He is drawn beside Jesus, not as a child of the Theotokos.";

function formatRef(osis, books) {
  const parts = String(osis).split(".");
  const book = books.get(parts[0]) || parts[0];
  if (parts.length < 2) return book;
  if (parts.length === 2) return `${book} ${parts[1]}`;
  return `${book} ${parts[1]}:${parts.slice(2).join(":")}`;
}

function clip(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= 240) return clean;
  return `${clean.slice(0, 237).replace(/\s+\S*$/, "")}…`;
}

console.log("Reading Theographic tables…");
const booksJson = raw("books.json");
const peopleJson = raw("people.json");
const versesJson = raw("verses.json");

const books = new Map(booksJson.map((book) => [book.fields.osisName, book.fields.bookName]));
const verses = new Map();
for (const verse of versesJson) {
  const fields = verse.fields;
  if (!fields?.osisRef) continue;
  verses.set(verse.id, {
    ref: formatRef(fields.osisRef, books),
    text: fields.verseText || "",
    sort: fields.verseID || fields.osisRef,
  });
}
console.log(`Verses indexed: ${verses.size}`);

const compact = [];
for (const record of peopleJson) {
  const fields = record.fields;
  const lookup = fields.personLookup || fields.slug;
  if (!lookup || SKIP.has(lookup)) continue;
  const linked = (fields.verses || [])
    .map((id) => verses.get(id))
    .filter(Boolean)
    .sort((a, b) => String(a.sort).localeCompare(String(b.sort)));
  const refs = [];
  for (const verse of linked) {
    if (!refs.includes(verse.ref)) refs.push(verse.ref);
    if (refs.length === 36) break;
  }
  const passages = [];
  for (const verse of linked) {
    if (passages.some((item) => item.ref === verse.ref)) continue;
    passages.push({ ref: verse.ref, text: clip(verse.text) });
    if (passages.length === 12) break;
  }
  const first = linked[0];
  const birth = fields.birthYear != null && fields.birthYear !== "" ? Number(fields.birthYear) : undefined;
  const death = fields.deathYear != null && fields.deathYear !== "" ? Number(fields.deathYear) : undefined;
  compact.push({
    id: lookup,
    airtable: record.id,
    name: fields.displayTitle || fields.name || lookup,
    gender: fields.gender === "Female" ? "f" : fields.gender === "Male" ? "m" : "u",
    father: fields.father?.[0] || undefined,
    mother: fields.mother?.[0] || undefined,
    spouses: fields.partners || [],
    birthYear: Number.isFinite(birth) ? birth : undefined,
    deathYear: Number.isFinite(death) ? death : undefined,
    eraYear: Number.isFinite(fields.minYear) ? fields.minYear : undefined,
    verseCount: fields.verseCount || linked.length,
    refs,
    passages,
    primaryRef: first?.ref,
    primaryText: first ? clip(first.text) : undefined,
    canon: "protestant",
    kind: ANGELS.has(lookup) ? "angel" : SPIRITS.has(lookup) ? "spirit" : "human",
  });
}

const byAirtable = new Map(compact.map((person) => [person.airtable, person]));
function resolveId(airtableId) {
  return airtableId ? byAirtable.get(airtableId)?.id : undefined;
}

for (const person of compact) {
  person.father = resolveId(person.father);
  person.mother = resolveId(person.mother);
  person.spouses = [...new Set((person.spouses || []).map(resolveId).filter((id) => id && id !== person.id))];
  delete person.airtable;
}

const byId = new Map(compact.map((person) => [person.id, person]));
const mary = byId.get("mary_1938");
const jesus = byId.get("jesus_905");
const joseph = byId.get("joseph_1715");
if (!mary || !jesus || !joseph) throw new Error("Missing Mary, Jesus, or Joseph in the source data.");

jesus.legalFather = jesus.father === "joseph_1715" ? "joseph_1715" : joseph.id;
jesus.father = undefined;

const kin = [
  {
    a: "mary_1938",
    b: "elisabeth_1152",
    ref: "Luke 1:36",
    label: "kinswoman",
  },
];

for (const person of compact) {
  if (person.mother === "mary_1938" && person.id !== "jesus_905") {
    person.father = undefined;
    person.mother = undefined;
    person.note = BROTHER_NOTE;
    kin.push({ a: "jesus_905", b: person.id, ref: "Mark 6:3", label: "called brother" });
  }
}

const elizabeth = byId.get("elisabeth_1152");
const baptist = byId.get("john_1676");
if (baptist && elizabeth && baptist.mother === "elisabeth_1152") {
  const zacharias = baptist.father;
  if (zacharias && elizabeth && !elizabeth.spouses.includes(zacharias)) {
    elizabeth.spouses.push(zacharias);
    byId.get(zacharias)?.spouses.push(elizabeth.id);
  }
}

for (const extra of deuterocanonPeople()) {
  if (byId.has(extra.id)) throw new Error(`Duplicate id ${extra.id}`);
  compact.push(extra);
  byId.set(extra.id, extra);
}

for (const person of compact) {
  const featured = FEATURED[person.id];
  if (!featured) continue;
  if (featured.primaryRef) person.primaryRef = featured.primaryRef;
  if (featured.primaryText) person.primaryText = featured.primaryText;
  if (featured.note) person.note = featured.note;
  if (featured.primaryRef && !person.refs.includes(featured.primaryRef)) {
    person.refs = [featured.primaryRef, ...person.refs].slice(0, 36);
  }
}

// Herod's death is the historical bound for the Nativity (Josephus; eclipse of 13 March 4 BC).
// Coptic Synaxarium keeps the feast on 29 Kiahk and counts it as year 5501 of the world.
// That world-year is not Dionysius's year 1, and there is no year 0 on this scale.
const jesusDated = byId.get("jesus_905");
const baptistDated = byId.get("john_1676");
const herodDated = byId.get("herod_1504");
if (jesusDated) {
  jesusDated.birthYear = -5;
  jesusDated.deathYear = 30;
  jesusDated.dateSource = "church-history";
  jesusDated.note = `${jesusDated.note ? `${jesusDated.note} ` : ""}Matthew 2 places the birth while Herod the Great is still alive, and the killing of boys two years old and under. The date most scholars use for Herod's death is 4 BC, after the lunar eclipse of 13 March 4 BC and before Passover. This birth is placed in 6 BC, about two years before that death. The Coptic Synaxarium keeps the Nativity on 29 Kiahk (7 January) and calls it the year 5501 of the world. That count is the Church's age of the world, not year 1 and not a year 0. The line then runs to the death year 30 AD. Luke 3:23 says he was about thirty when he began to teach.`;
}
if (baptistDated) {
  baptistDated.birthYear = -6;
  baptistDated.dateSource = "church-history";
  baptistDated.note = `${baptistDated.note ? `${baptistDated.note} ` : ""}Luke 1:36 places him about six months before Jesus. On this year scale he is set in 7 BC, the year before the Nativity.`;
}
if (herodDated) {
  herodDated.birthYear = -71;
  herodDated.deathYear = -2.75;
  herodDated.dateSource = "church-history";
  herodDated.note = "Named in Matthew 2 and Luke 1. Josephus says he died after a lunar eclipse and before Passover, at about seventy. The eclipse of 13 March 4 BC is the one most scholars use, so this line runs from about 72 BC to 4 BC. A minority of historians argue for 1 BC. The flight into Egypt is before this death; the return is after it.";
}

const anna = {
  id: "anna_synax",
  name: "Anna (mother of Mary)",
  gender: "f",
  spouses: ["joachim_synax"],
  verseCount: 0,
  refs: [],
  passages: [],
  canon: "tradition",
  source: "church-tradition",
  eraYear: -22,
  note: "Church tradition, not a biblical text. The Coptic Synaxarium (Hator 11) remembers Anna, also called Hannah, as the mother of the Theotokos, wife of Joachim, and daughter of Matthan. The Gospels do not name her or give her a year. She is placed in the generation before Mary. Luke 3:23 names Heli on the list read as Mary's line; Heli is kept there, and Anna is not substituted for him.",
};
const joachim = {
  id: "joachim_synax",
  name: "Joachim (father of Mary)",
  gender: "m",
  spouses: ["anna_synax"],
  verseCount: 0,
  refs: [],
  passages: [],
  canon: "tradition",
  source: "church-tradition",
  eraYear: -22,
  note: "Church tradition, not a biblical text. The Coptic Synaxarium remembers Joachim (Yonakhir) as the father of the Theotokos: the annunciation of her birth on Mesra 7, and his departure on Baramoudah 7, when Mary was three. He is of the tribe of Judah. The Gospels do not name him. He is not merged with Heli.",
};
if (!byId.has(anna.id)) {
  compact.push(anna);
  byId.set(anna.id, anna);
}
if (!byId.has(joachim.id)) {
  compact.push(joachim);
  byId.set(joachim.id, joachim);
}
if (mary && !mary.mother) mary.mother = "anna_synax";
kin.push(
  { a: "joachim_synax", b: "mary_1938", ref: "Synaxarium, Baramoudah 7", label: "father in church tradition" },
  { a: "anna_synax", b: "mary_1938", ref: "Synaxarium, Hator 11", label: "mother in church tradition" },
);

const nameCount = new Map();
for (const person of compact) nameCount.set(person.name, (nameCount.get(person.name) || 0) + 1);
for (const person of compact) {
  if ((nameCount.get(person.name) || 0) > 1 && person.primaryRef) {
    person.name = `${person.name} · ${person.primaryRef}`;
  }
}

for (const person of compact) {
  if (person.father && !byId.has(person.father)) person.father = undefined;
  if (person.mother && !byId.has(person.mother)) person.mother = undefined;
  if (person.legalFather && !byId.has(person.legalFather)) person.legalFather = undefined;
  person.spouses = (person.spouses || []).filter((id) => byId.has(id));
}

const required = [
  "adam_78",
  "eve_1231",
  "jesus_905",
  "mary_1938",
  "joseph_1715",
  "john_1676",
  "james_717",
  "peter_2745",
  "andrew_264",
  "john_1677",
  "philip_2344",
  "bartholomew_405",
  "thomas_2851",
  "matthew_1971",
  "james_718",
  "lebbaeus_1815",
  "simon_2746",
  "judas_1760",
  "matthias_1972",
  "dc_tobit",
  "dc_judith",
  "dc_judas_macc",
  "dc_raphael",
  "anna_synax",
  "joachim_synax",
];
for (const id of required) {
  if (!byId.has(id)) throw new Error(`Missing required person ${id}`);
}
if (jesus.father) throw new Error("Jesus still has a begetting father.");
if (jesus.mother !== "mary_1938") throw new Error("Jesus is not linked to Mary.");
if (jesus.legalFather !== "joseph_1715") throw new Error("Joseph is not the legal father.");
if (byId.get("adam_78").father || byId.get("eve_1231").father) {
  throw new Error("Adam or Eve still has a father link.");
}

compact.sort((a, b) => {
  const rank = (id) => (id === "adam_78" ? 0 : id === "eve_1231" ? 1 : 2);
  return rank(a.id) - rank(b.id);
});

const output = compact.map((person) => {
  const row = {
    id: person.id,
    name: person.name,
    gender: person.gender,
    spouses: person.spouses || [],
    verseCount: person.verseCount || person.refs?.length || 0,
    refs: person.refs || [],
    canon: person.canon || "protestant",
    source: person.source || (person.canon === "tradition" ? "church-tradition" : "scripture"),
  };
  if (person.dateSource) row.dateSource = person.dateSource;
  if (person.passages?.length) row.passages = person.passages;
  if (person.father) row.father = person.father;
  if (person.mother) row.mother = person.mother;
  if (person.legalFather) row.legalFather = person.legalFather;
  if (Number.isFinite(person.birthYear)) row.birthYear = person.birthYear;
  if (Number.isFinite(person.deathYear)) row.deathYear = person.deathYear;
  if (Number.isFinite(person.eraYear)) row.eraYear = person.eraYear;
  if (person.primaryRef) row.primaryRef = person.primaryRef;
  if (person.primaryText) row.primaryText = person.primaryText;
  if (person.note) row.note = person.note;
  if (person.kind && person.kind !== "human") row.kind = person.kind;
  return row;
});

const payload = {
  people: output,
  kin,
  chronology: {
    nativityYear: -5,
    flightYear: -3,
    herodDeathYear: -2.75,
    returnYear: -2.4,
  },
  counts: {
    total: output.length,
    protestant: output.filter((person) => person.canon === "protestant").length,
    deuterocanon: output.filter((person) => person.canon === "deuterocanon").length,
    tradition: output.filter((person) => person.canon === "tradition").length,
  },
};

const outPath = resolve(root, "src/data/bible.json");
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload));
const bytes = Buffer.byteLength(JSON.stringify(payload));
console.log(
  `Wrote ${output.length} people (${payload.counts.protestant} Protestant canon, ${payload.counts.deuterocanon} deuterocanon) to src/data/bible.json (${(bytes / 1024 / 1024).toFixed(2)} MB)`,
);

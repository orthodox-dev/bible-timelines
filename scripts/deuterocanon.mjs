/**
 * Named people in the books the Coptic Church keeps beyond the Protestant canon.
 * English names follow the King James Apocrypha (public domain). The Coptic
 * Church reads these books from the Septuagint, so some spellings differ.
 * eraYear is only for placing people who have no parent link. It is not a birth date.
 */

function person(entry) {
  return {
    gender: "m",
    spouses: [],
    refs: entry.refs,
    canon: "deuterocanon",
    kind: "human",
    ...entry,
  };
}

function chain(names, childId, rootEra, step, verse) {
  const people = [];
  let child = childId;
  names.forEach((name, index) => {
    const id = `dc_chain_${verse.replace(/\s+/g, "")}_${index}`;
    const fatherId = index < names.length - 1 ? `dc_chain_${verse.replace(/\s+/g, "")}_${index + 1}` : undefined;
    people.push(
      person({
        id,
        name: `${name} (${verse})`,
        father: fatherId,
        eraYear: rootEra + (names.length - 1 - index) * step,
        refs: [verse],
        note: `Named in the family list at ${verse}.`,
      }),
    );
    if (index === 0) people[0].childLink = child;
  });
  return { people, fatherOfChild: people[0].id };
}

export function deuterocanonPeople() {
  const people = [];

  const tobitAncestors = ["Tobiel", "Ananiel", "Aduel", "Gabael", "Asael"];
  const tobitChain = chain(tobitAncestors, "dc_tobit", -820, 30, "Tobit 1:1");
  people.push(...tobitChain.people);
  people.push(
    person({
      id: "dc_tobit",
      name: "Tobit",
      father: tobitChain.fatherOfChild,
      spouses: ["dc_anna"],
      eraYear: -680,
      refs: ["Tobit 1:1", "Tobit 1:3", "Tobit 1:9"],
      primaryRef: "Tobit 1:1",
      primaryText:
        "The book of the words of Tobit, son of Tobiel, the son of Ananiel, the son of Aduel, the son of Gabael, of the seed of Asael, of the tribe of Nephthali.",
      note: "The longer Greek text of Tobit 1:1, which the Coptic Church reads, also names Raphael and Raguel in this list. Those two are not the archangel, and not Sarah's father.",
    }),
  );
  people.push(
    person({
      id: "dc_debora",
      name: "Debora",
      gender: "f",
      eraYear: -730,
      refs: ["Tobit 1:8"],
      note: "Tobit's grandmother. Tobit 1:8 calls her his father's mother.",
    }),
  );
  const tobiel = people.find((p) => p.name.startsWith("Tobiel"));
  if (tobiel) tobiel.mother = "dc_debora";

  people.push(
    person({
      id: "dc_anna",
      name: "Anna (wife of Tobit)",
      gender: "f",
      spouses: ["dc_tobit"],
      eraYear: -675,
      refs: ["Tobit 1:9", "Tobit 1:20"],
      primaryRef: "Tobit 1:9",
      primaryText:
        "Furthermore, when I was come to the age of a man, I married Anna of mine own kindred, and of her I begat Tobias.",
    }),
    person({
      id: "dc_tobias",
      name: "Tobias",
      father: "dc_tobit",
      mother: "dc_anna",
      spouses: ["dc_sara"],
      refs: ["Tobit 1:9", "Tobit 6:1", "Tobit 7:5"],
      note: "Son of Tobit and Anna. He marries Sara, the daughter of Raguel.",
    }),
    person({
      id: "dc_gabael_rages",
      name: "Gabael of Rages",
      father: "dc_gabrias",
      eraYear: -700,
      refs: ["Tobit 1:14", "Tobit 4:20"],
      note: "Kinsman at Rages in Media, with whom Tobit left ten talents. Not the Gabael in Tobit's own family list.",
    }),
    person({
      id: "dc_gabrias",
      name: "Gabrias",
      eraYear: -730,
      refs: ["Tobit 1:14", "Tobit 4:20"],
      note: "Father of Gabael of Rages.",
    }),
    person({
      id: "dc_anael",
      name: "Anael",
      father: "dc_tobit" && tobitChain.fatherOfChild,
      eraYear: -700,
      refs: ["Tobit 1:21"],
      note: "Tobit's brother, father of Achiacharus.",
    }),
    person({
      id: "dc_achiacharus",
      name: "Achiacharus",
      father: "dc_anael",
      refs: ["Tobit 1:21", "Tobit 1:22", "Tobit 11:18"],
      note: "Nephew of Tobit, cupbearer and steward under Sarchedonus.",
    }),
    person({
      id: "dc_nasbas",
      name: "Nasbas",
      eraYear: -660,
      refs: ["Tobit 11:18"],
      note: "Called Achiacharus's brother's son.",
    }),
    person({
      id: "dc_raphael",
      name: "Raphael",
      kind: "angel",
      eraYear: -680,
      refs: ["Tobit 3:17", "Tobit 5:4", "Tobit 12:15"],
      primaryRef: "Tobit 5:4",
      primaryText: "Therefore when he went to seek a man, he found Raphael that was an angel.",
      note: "The archangel sent to heal Tobit and to guide Tobias. He is not a human ancestor.",
    }),
    person({
      id: "dc_raguel",
      name: "Raguel",
      spouses: ["dc_edna"],
      eraYear: -700,
      refs: ["Tobit 3:7", "Tobit 7:2", "Tobit 6:10"],
      note: "Father of Sara, kinsman of Tobit. Not the Raguel named in the longer Greek list of Tobit's ancestors.",
    }),
    person({
      id: "dc_edna",
      name: "Edna",
      gender: "f",
      spouses: ["dc_raguel"],
      eraYear: -695,
      refs: ["Tobit 7:2"],
      note: "Wife of Raguel and mother of Sara.",
    }),
    person({
      id: "dc_sara",
      name: "Sara",
      gender: "f",
      father: "dc_raguel",
      mother: "dc_edna",
      spouses: ["dc_tobias"],
      refs: ["Tobit 3:7", "Tobit 3:8", "Tobit 6:10"],
      note: "Daughter of Raguel. Tobit 3:8 names the evil spirit Asmodeus, who killed the men she had married. He is not given a place in this family tree.",
    }),
  );

  const anael = people.find((p) => p.id === "dc_anael");
  if (anael) anael.father = tobitChain.fatherOfChild;

  const judithAncestors = [
    "Merari",
    "Ox",
    "Joseph",
    "Oziel",
    "Elcia",
    "Ananias",
    "Gedeon",
    "Raphaim",
    "Acitho",
    "Eliu",
    "Eliab",
    "Nathanael",
    "Samael",
    "Salasadi",
    "Israel",
  ];
  const judithChain = chain(judithAncestors, "dc_judith", -980, 28, "Judith 8:1");
  people.push(...judithChain.people);
  people.push(
    person({
      id: "dc_judith",
      name: "Judith",
      gender: "f",
      father: judithChain.fatherOfChild,
      spouses: ["dc_manasses"],
      refs: ["Judith 8:1", "Judith 8:2", "Judith 13:8"],
      primaryRef: "Judith 8:1",
      primaryText:
        "Now at that time Judith heard thereof, which was the daughter of Merari, the son of Ox, the son of Joseph, the son of Oziel, the son of Elcia, the son of Ananias, the son of Gedeon, the son of Raphaim, the son of Acitho, the son of Eliu, the son of Eliab, the son of Nathanael, the son of Samael, the son of Salasadi, the son of Israel.",
    }),
    person({
      id: "dc_manasses",
      name: "Manasses (husband of Judith)",
      spouses: ["dc_judith"],
      eraYear: -560,
      refs: ["Judith 8:2"],
      primaryRef: "Judith 8:2",
      primaryText:
        "And Manasses was her husband, of her tribe and kindred, who died in the barley harvest.",
      note: "Judith's husband. Not Manasseh king of Judah.",
    }),
    person({
      id: "dc_micha",
      name: "Micha (father of Ozias)",
      eraYear: -590,
      refs: ["Judith 6:15"],
      note: "Father of Ozias of Bethulia. Not the prophet Micah.",
    }),
    person({
      id: "dc_ozias",
      name: "Ozias",
      father: "dc_micha",
      refs: ["Judith 6:15", "Judith 8:10"],
      note: "A ruler of Bethulia, of the tribe of Simeon.",
    }),
    person({
      id: "dc_gothoniel",
      name: "Gothoniel",
      eraYear: -590,
      refs: ["Judith 6:15"],
    }),
    person({
      id: "dc_chabris",
      name: "Chabris",
      father: "dc_gothoniel",
      refs: ["Judith 6:15"],
    }),
    person({
      id: "dc_melchiel",
      name: "Melchiel",
      eraYear: -590,
      refs: ["Judith 6:15"],
    }),
    person({
      id: "dc_charmis",
      name: "Charmis",
      father: "dc_melchiel",
      refs: ["Judith 6:15"],
    }),
    person({
      id: "dc_achior",
      name: "Achior",
      eraYear: -550,
      refs: ["Judith 5:5", "Judith 6:10", "Judith 14:10"],
      note: "Captain of the Ammonites. He is brought to Bethulia and later joins Israel.",
    }),
    person({
      id: "dc_holofernes",
      name: "Holofernes",
      eraYear: -550,
      refs: ["Judith 2:4", "Judith 13:8"],
      note: "Chief captain of Nabuchodonosor. Nebuchadnezzar is already on the tree under that name. Judith's book calls him king of the Assyrians.",
    }),
    person({
      id: "dc_bagoas",
      name: "Bagoas",
      eraYear: -550,
      refs: ["Judith 12:11", "Judith 14:14"],
      note: "The eunuch in charge of Holofernes's household.",
    }),
    person({
      id: "dc_joacim",
      name: "Joacim (high priest)",
      eraYear: -560,
      refs: ["Judith 4:6", "Judith 4:8"],
      note: "High priest in Jerusalem in the book of Judith. Not Joacim the husband of Susanna.",
    }),
  );

  people.push(
    person({
      id: "dc_susanna",
      name: "Susanna",
      gender: "f",
      father: "dc_chelcias",
      spouses: ["dc_joacim_susanna"],
      eraYear: -560,
      refs: ["Susanna 1:2", "Susanna 1:3"],
      note: "Susanna is Daniel 13 in the Coptic Bible. Her husband is Joacim, and her father is Chelcias.",
    }),
    person({
      id: "dc_chelcias",
      name: "Chelcias",
      eraYear: -590,
      refs: ["Susanna 1:2"],
      note: "Father of Susanna. Daniel 13 in the Coptic Bible.",
    }),
    person({
      id: "dc_joacim_susanna",
      name: "Joacim (husband of Susanna)",
      spouses: ["dc_susanna"],
      eraYear: -560,
      refs: ["Susanna 1:1"],
      note: "A man in Babylon who married Susanna. Daniel 13 in the Coptic Bible. Not the high priest in Judith.",
    }),
    person({
      id: "dc_astyages",
      name: "Astyages",
      eraYear: -560,
      refs: ["Bel and the Dragon 1:1"],
      note: "Named at the opening of Bel and the Dragon, which is Daniel 14 in the Coptic Bible. Cyrus, Daniel, and Habakkuk in that story are already on the tree.",
    }),
  );

  people.push(
    person({
      id: "dc_sirach_father",
      name: "Sirach",
      eraYear: -220,
      refs: ["Sirach 50:27"],
      note: "Father of Jesus son of Sirach. The Coptic Church calls this book The Wisdom of Joshua the son of Sirach. The King James title is Ecclesiasticus.",
    }),
    person({
      id: "dc_jesus_sirach",
      name: "Jesus son of Sirach",
      father: "dc_sirach_father",
      refs: ["Sirach 50:27"],
      note: "Writer of Sirach. Not Jesus Christ. The Coptic Church calls him Joshua son of Sirach.",
    }),
    person({
      id: "dc_onias_sirach",
      name: "Onias (father of Simon)",
      eraYear: -250,
      refs: ["Sirach 50:1"],
      note: "Father of the high priest Simon praised in Sirach 50.",
    }),
    person({
      id: "dc_simon_onias",
      name: "Simon (son of Onias)",
      father: "dc_onias_sirach",
      refs: ["Sirach 50:1"],
      note: "High priest praised in Sirach 50. Not Simon Thassi.",
    }),
  );

  people.push(
    person({
      id: "dc_philip_macedon",
      name: "Philip of Macedon",
      eraYear: -380,
      refs: ["1 Maccabees 1:1"],
    }),
    person({
      id: "dc_alexander",
      name: "Alexander (son of Philip)",
      father: "dc_philip_macedon",
      refs: ["1 Maccabees 1:1", "1 Maccabees 1:7"],
      primaryRef: "1 Maccabees 1:1",
      primaryText:
        "And it happened, after that Alexander son of Philip, the Macedonian, who came out of the land of Chettiim, had smitten Darius king of the Persians and Medes, that he reigned in his stead, the first over Greece.",
    }),
    person({
      id: "dc_darius",
      name: "Darius (king of the Persians)",
      eraYear: -330,
      refs: ["1 Maccabees 1:1"],
      note: "The king defeated by Alexander in 1 Maccabees 1:1. Not the Darius named in Ezra.",
    }),
    person({
      id: "dc_antiochus_iii",
      name: "Antiochus (father of Epiphanes)",
      eraYear: -240,
      refs: ["1 Maccabees 1:10"],
      note: "Called Antiochus the king, father of Antiochus Epiphanes.",
    }),
    person({
      id: "dc_antiochus_epiphanes",
      name: "Antiochus Epiphanes",
      father: "dc_antiochus_iii",
      refs: ["1 Maccabees 1:10", "1 Maccabees 1:20"],
      note: "Son of Antiochus the king. He had been a hostage at Rome.",
    }),
    person({
      id: "dc_antiochus_eupator",
      name: "Antiochus Eupator",
      father: "dc_antiochus_epiphanes",
      refs: ["1 Maccabees 6:17"],
      note: "Young son of Antiochus Epiphanes, set up as king by Lysias.",
    }),
    person({
      id: "dc_simeon_matt",
      name: "Simeon (grandfather of Mattathias)",
      eraYear: -250,
      refs: ["1 Maccabees 2:1"],
    }),
    person({
      id: "dc_john_matt",
      name: "John (father of Mattathias)",
      father: "dc_simeon_matt",
      refs: ["1 Maccabees 2:1"],
    }),
    person({
      id: "dc_mattathias",
      name: "Mattathias",
      father: "dc_john_matt",
      refs: ["1 Maccabees 2:1", "1 Maccabees 2:27"],
      primaryRef: "1 Maccabees 2:1",
      primaryText:
        "In those days arose Mattathias the son of John, the son of Simeon, a priest of the sons of Joarib, from Jerusalem, and dwelt in Modin.",
    }),
    person({
      id: "dc_joannan",
      name: "Joannan (Caddis)",
      father: "dc_mattathias",
      refs: ["1 Maccabees 2:2"],
      note: "Eldest son of Mattathias, also called Caddis.",
    }),
    person({
      id: "dc_simon_thassi",
      name: "Simon (Thassi)",
      father: "dc_mattathias",
      refs: ["1 Maccabees 2:3", "1 Maccabees 13:1"],
    }),
    person({
      id: "dc_judas_macc",
      name: "Judas Maccabeus",
      father: "dc_mattathias",
      refs: ["1 Maccabees 2:4", "1 Maccabees 3:1"],
      primaryRef: "1 Maccabees 2:4",
      primaryText: "Judas, who was called Maccabeus.",
    }),
    person({
      id: "dc_eleazar_avaran",
      name: "Eleazar (Avaran)",
      father: "dc_mattathias",
      refs: ["1 Maccabees 2:5"],
      note: "Son of Mattathias. Not Eleazar the scribe in 2 Maccabees 6.",
    }),
    person({
      id: "dc_jonathan",
      name: "Jonathan (Apphus)",
      father: "dc_mattathias",
      refs: ["1 Maccabees 2:5", "1 Maccabees 9:28"],
    }),
    person({
      id: "dc_john_simon",
      name: "John (son of Simon)",
      father: "dc_simon_thassi",
      refs: ["1 Maccabees 13:53", "1 Maccabees 16:1"],
      note: "Son of Simon Thassi. Later history calls him Hyrcanus. The book itself calls him John.",
    }),
    person({
      id: "dc_judas_simon",
      name: "Judas (son of Simon)",
      father: "dc_simon_thassi",
      refs: ["1 Maccabees 16:2", "1 Maccabees 16:14"],
      note: "Son of Simon, killed with his father at Jericho. Not Judas Maccabeus.",
    }),
    person({
      id: "dc_mattathias_simon",
      name: "Mattathias (son of Simon)",
      father: "dc_simon_thassi",
      refs: ["1 Maccabees 16:14"],
      note: "Son of Simon, killed with his father. Not Mattathias the priest of Modin.",
    }),
    person({
      id: "dc_apollonius",
      name: "Apollonius",
      eraYear: -170,
      refs: ["1 Maccabees 3:10"],
      note: "Gathered an army out of Samaria against Israel. A later Apollonius governs Coelosyria (1 Maccabees 10:69); both are under this name.",
    }),
    person({
      id: "dc_seron",
      name: "Seron",
      eraYear: -166,
      refs: ["1 Maccabees 3:13"],
      note: "A prince of the army of Syria.",
    }),
    person({
      id: "dc_lysias",
      name: "Lysias",
      eraYear: -165,
      refs: ["1 Maccabees 3:32", "1 Maccabees 6:17"],
      note: "Left by Antiochus to oversee the kingdom and to raise Antiochus Eupator.",
    }),
    person({
      id: "dc_dorymenes",
      name: "Dorymenes",
      eraYear: -200,
      refs: ["1 Maccabees 3:38"],
    }),
    person({
      id: "dc_ptolemee",
      name: "Ptolemee (son of Dorymenes)",
      father: "dc_dorymenes",
      refs: ["1 Maccabees 3:38"],
    }),
    person({
      id: "dc_nicanor",
      name: "Nicanor",
      eraYear: -165,
      refs: ["1 Maccabees 3:38", "1 Maccabees 7:26"],
    }),
    person({
      id: "dc_gorgias",
      name: "Gorgias",
      eraYear: -165,
      refs: ["1 Maccabees 3:38", "1 Maccabees 4:1"],
    }),
    person({
      id: "dc_timotheus",
      name: "Timotheus",
      eraYear: -163,
      refs: ["1 Maccabees 5:34"],
    }),
    person({
      id: "dc_philip_regent",
      name: "Philip (friend of Antiochus)",
      eraYear: -164,
      refs: ["1 Maccabees 6:14"],
      note: "One of Antiochus's friends, appointed to raise his son. Not Philip of Macedon.",
    }),
    person({
      id: "dc_seleucus",
      name: "Seleucus",
      eraYear: -180,
      refs: ["1 Maccabees 7:1", "2 Maccabees 3:3"],
      note: "Father of Demetrius. 2 Maccabees 3 also names king Seleucus.",
    }),
    person({
      id: "dc_demetrius",
      name: "Demetrius (son of Seleucus)",
      father: "dc_seleucus",
      refs: ["1 Maccabees 7:1", "1 Maccabees 7:4"],
    }),
    person({
      id: "dc_demetrius_ii",
      name: "Demetrius (son of Demetrius)",
      father: "dc_demetrius",
      refs: ["1 Maccabees 10:67"],
    }),
    person({
      id: "dc_alcimus",
      name: "Alcimus",
      eraYear: -162,
      refs: ["1 Maccabees 7:5", "1 Maccabees 7:9"],
      note: "Made high priest by Demetrius.",
    }),
    person({
      id: "dc_bacchides",
      name: "Bacchides",
      eraYear: -161,
      refs: ["1 Maccabees 7:8"],
    }),
    person({
      id: "dc_alexander_balas",
      name: "Alexander (son of Antiochus)",
      father: "dc_antiochus_epiphanes",
      spouses: ["dc_cleopatra"],
      refs: ["1 Maccabees 10:1"],
      note: "Claims to be the son of Antiochus Epiphanes. Not Alexander son of Philip.",
    }),
    person({
      id: "dc_ptolemee_egypt",
      name: "Ptolemee (king of Egypt)",
      eraYear: -170,
      refs: ["1 Maccabees 10:51", "1 Maccabees 10:57"],
      note: "Comes out of Egypt with his daughter Cleopatra.",
    }),
    person({
      id: "dc_cleopatra",
      name: "Cleopatra",
      gender: "f",
      father: "dc_ptolemee_egypt",
      spouses: ["dc_alexander_balas"],
      refs: ["1 Maccabees 10:57"],
      note: "Daughter of Ptolemee, given in marriage to Alexander.",
    }),
    person({
      id: "dc_tryphon",
      name: "Tryphon",
      eraYear: -140,
      refs: ["1 Maccabees 11:39", "1 Maccabees 12:39", "1 Maccabees 13:31"],
    }),
    person({
      id: "dc_simalcue",
      name: "Simalcue",
      eraYear: -150,
      refs: ["1 Maccabees 11:39"],
      note: "The Arabian who brought up the young Antiochus, son of Alexander.",
    }),
    person({
      id: "dc_antiochus_vi",
      name: "Antiochus (son of Alexander)",
      father: "dc_alexander_balas",
      eraYear: -145,
      refs: ["1 Maccabees 11:39", "1 Maccabees 11:54", "1 Maccabees 13:31"],
      note: "The young son of Alexander, crowned by Tryphon and later killed by him.",
    }),
    person({
      id: "dc_onias_letter",
      name: "Onias (high priest)",
      eraYear: -180,
      refs: ["1 Maccabees 12:7", "2 Maccabees 3:1"],
      note: "High priest in 2 Maccabees 3. A letter in 1 Maccabees 12 also names Onias.",
    }),
    person({
      id: "dc_areus",
      name: "Areus",
      eraYear: -250,
      refs: ["1 Maccabees 12:20"],
      note: "King of the Lacedemonians, in the letter to Onias.",
    }),
    person({
      id: "dc_accos",
      name: "Accos",
      eraYear: -200,
      refs: ["1 Maccabees 8:17"],
    }),
    person({
      id: "dc_john_accos",
      name: "John (son of Accos)",
      father: "dc_accos",
      refs: ["1 Maccabees 8:17"],
    }),
    person({
      id: "dc_eupolemus",
      name: "Eupolemus",
      father: "dc_john_accos",
      refs: ["1 Maccabees 8:17"],
      note: "Sent by Judas to Rome.",
    }),
    person({
      id: "dc_jason_envoy",
      name: "Jason (son of Eleazar)",
      eraYear: -160,
      refs: ["1 Maccabees 8:17"],
      note: "Sent with Eupolemus to Rome. Not Jason the high priest in 2 Maccabees 4.",
    }),
    person({
      id: "dc_jambri",
      name: "Jambri",
      eraYear: -160,
      refs: ["1 Maccabees 9:36"],
      note: "The children of Jambri seized John, brother of Jonathan.",
    }),
    person({
      id: "dc_cendebeus",
      name: "Cendebeus",
      eraYear: -140,
      refs: ["1 Maccabees 15:38", "1 Maccabees 16:1"],
    }),
    person({
      id: "dc_abubus",
      name: "Abubus",
      eraYear: -180,
      refs: ["1 Maccabees 16:11"],
    }),
    person({
      id: "dc_ptolemeus_abubus",
      name: "Ptolemeus (son of Abubus)",
      father: "dc_abubus",
      refs: ["1 Maccabees 16:11", "1 Maccabees 16:16"],
      note: "Captain in the plain of Jericho. He killed Simon and two of Simon's sons.",
    }),
  );

  people.push(
    person({
      id: "dc_heliodorus",
      name: "Heliodorus",
      eraYear: -180,
      refs: ["2 Maccabees 3:7"],
      note: "Sent by the king to seize the temple treasury.",
    }),
    person({
      id: "dc_jason_priest",
      name: "Jason (high priest)",
      eraYear: -175,
      refs: ["2 Maccabees 4:7"],
      note: "Took the high priesthood. Not the Jason sent to Rome.",
    }),
    person({
      id: "dc_menelaus",
      name: "Menelaus",
      eraYear: -172,
      refs: ["2 Maccabees 4:23"],
      note: "Followed Jason as high priest.",
    }),
    person({
      id: "dc_eleazar_scribe",
      name: "Eleazar the scribe",
      eraYear: -167,
      refs: ["2 Maccabees 6:18"],
      note: "An aged scribe martyred under Antiochus. Not Eleazar Avaran. The Coptic Church remembers him with the Maccabean martyrs.",
    }),
    person({
      id: "dc_maccabean_mother",
      name: "Mother of the seven brothers",
      gender: "f",
      eraYear: -167,
      refs: ["2 Maccabees 7:1", "2 Maccabees 7:20"],
      note: "2 Maccabees 7 does not record her name, or the names of her seven sons. The Coptic Church commemorates her with them among the Holy Maccabean Martyrs.",
    }),
    person({
      id: "dc_razis",
      name: "Razis",
      eraYear: -160,
      refs: ["2 Maccabees 14:37"],
      note: "An elder of Jerusalem.",
    }),
  );

  return people.map(({ childLink: _childLink, ...rest }) => rest);
}

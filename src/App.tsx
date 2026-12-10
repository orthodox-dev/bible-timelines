import { useEffect, useMemo, useRef, useState } from "react";
import rawBible from "./data/bible.json";
import { connectedPeople, relatives, formatMoment, formatYear, sourceLabel } from "./format";
import { DISCIPLES, IDS } from "./keys";
import { buildWorld, lineageToAdam } from "./model";
import { TreeCanvas, type CameraCommand } from "./TreeCanvas";
import type { BibleFile, LineMode, Person } from "./types";

const bible = rawBible as BibleFile;

export function App() {
  const [followId, setFollowId] = useState<string>(IDS.jesus);
  const [line, setLine] = useState<LineMode>("mary");
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [pauseEach, setPauseEach] = useState(false);
  const [dwell, setDwell] = useState(0.9);
  const [playGen, setPlayGen] = useState(-4003);
  const [arrivedId, setArrivedId] = useState<string | null>(IDS.adam);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [queryOpen, setQueryOpen] = useState(false);
  const [activeResult, setActiveResult] = useState(0);
  const [command, setCommand] = useState<CameraCommand>({ id: 0, type: "fit-all" });
  const [cardOpen, setCardOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);

  const exploreRef = useRef(true);
  const emphasisRef = useRef<readonly string[] | null>(null);
  const playingRef = useRef(false);
  const speedRef = useRef(speed);
  const pauseRef = useRef(pauseEach);
  const dwellRef = useRef(dwell);
  const playGenRef = useRef(-4003);
  const holdRef = useRef(0);
  playingRef.current = playing;
  exploreRef.current = !playing;
  speedRef.current = speed;
  pauseRef.current = pauseEach;
  dwellRef.current = dwell;

  const world = useMemo(() => buildWorld(bible, followId, line), [followId, line]);
  const followKey = `${world.followId}:${line}`;
  const seenKey = useRef(followKey);
  if (seenKey.current !== followKey) {
    seenKey.current = followKey;
    playGenRef.current = world.yearStart;
    holdRef.current = 0;
    if (playGen !== world.yearStart) setPlayGen(world.yearStart);
    if (arrivedId !== world.spine[0]) setArrivedId(world.spine[0] ?? null);
    if (selectedId) setSelectedId(null);
  }

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return bible.people
      .filter((person) => person.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (event.key === " ") {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const send = (type: CameraCommand["type"]) => setCommand((current) => ({ id: current.id + 1, type }));

  function chooseFollow(id: string) {
    setFollowId(id);
    setPlaying(false);
    setSelectedId(null);
    setCardOpen(false);
    setPeopleOpen(false);
    send("fit-all");
  }

  function study(id: string, options?: { card?: boolean; anchor?: "center" | "high" }) {
    setSelectedId(id);
    setCardOpen(Boolean(options?.card));
    setQuery("");
    setQueryOpen(false);
    setPlaying(false);
    setCommand((current) => ({
      id: current.id + 1,
      type: "focus-person",
      personId: id,
      anchor: options?.anchor ?? "center",
    }));
  }

  function togglePlay() {
    if (playing) {
      setPlaying(false);
      send("fit-all");
      return;
    }
    playGenRef.current = world.yearStart;
    setPlayGen(world.yearStart);
    holdRef.current = 0;
    setSelectedId(null);
    setCardOpen(false);
    setPlaying(true);
    send("follow");
  }

  function step(direction: number) {
    const years = world.spine
      .map((id) => world.nodes.get(id)?.born ?? 0)
      .sort((a, b) => a - b);
    const current = playGenRef.current;
    const target =
      direction > 0
        ? years.find((year) => year > current + 0.4)
        : [...years].reverse().find((year) => year < current - 0.4);
    if (target == null) return;
    playGenRef.current = target;
    holdRef.current = 0;
    setPlayGen(target);
    setPlaying(true);
    setSelectedId(null);
    send("follow");
  }

  const cardPerson = biblePerson(selectedId ?? arrivedId) ?? biblePerson(world.followId);
  const target = biblePerson(world.followId);
  const traveling = !selectedId && arrivedId == null;
  const targetNode = world.nodes.get(world.followId);
  const alongYears = !selectedId && targetNode != null && playGen > targetNode.died + 1;
  const playYear = formatMoment(playGen);
  const openedYear = formatYear(Math.round(world.yearStart));
  const closedYear = formatYear(Math.round(world.yearEnd));
  const shownNode = cardPerson ? world.nodes.get(cardPerson.id) : undefined;
  let lifeNote: string | undefined;
  const lineage = useMemo(
    () => (selectedId ? lineageToAdam(world.byId, selectedId) : null),
    [selectedId, world],
  );
  emphasisRef.current = playing ? null : lineage;
  const lineageNote = !lineage
    ? ""
    : lineage[lineage.length - 1] === IDS.adam
      ? `The bright line runs back to Adam, ${lineage.length} people.`
      : `The bright line stops at ${world.byId.get(lineage[lineage.length - 1] ?? "")?.name.split(" · ")[0] ?? "the last recorded parent"}. No further parent is recorded.`;

  if (shownNode?.aged && selectedId && !playing) {
    lifeNote = `Lived ${Math.round(shownNode.died - shownNode.born)} years`;
  } else if (shownNode?.aged && !alongYears && !traveling) {
    const span = Math.round(shownNode.died - shownNode.born);
    if (playGen >= shownNode.born && playGen <= shownNode.died) {
      lifeNote = `Age ${Math.max(0, Math.round(playGen - shownNode.born))} of ${span}`;
    } else if (playGen > shownNode.died) {
      lifeNote = `Lived ${span} years`;
    }
  }

  const compactCard = !cardOpen;

  return (
    <div className={playing ? "app playing focus" : "app explore"}>
      <header className="top">
        <div>
          <p className="kicker">Coptic Orthodox Bible</p>
          <h1>From Adam</h1>
          <p className="lede">Every named person, opening toward the one you follow.</p>
        </div>
        <div className="search">
          <input
            value={query}
            placeholder="Find a person"
            aria-label="Find a person"
            onChange={(event) => {
              setQuery(event.target.value);
              setQueryOpen(true);
              setActiveResult(0);
            }}
            onFocus={() => setQueryOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveResult((index) => Math.min(index + 1, results.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveResult((index) => Math.max(index - 1, 0));
              } else if (event.key === "Enter" && results[activeResult]) {
                study(results[activeResult].id, { card: true, anchor: "high" });
              } else if (event.key === "Escape") setQueryOpen(false);
            }}
          />
          {queryOpen && results.length > 0 && (
            <ul className="search-list">
              {results.map((person, index) => (
                <li key={person.id}>
                  <button
                    className={index === activeResult ? "active" : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => study(person.id, { card: true, anchor: "high" })}
                  >
                    {person.name}
                    <small>
                      {person.primaryRef || person.refs[0] || "No verse indexed"}
                      {person.canon === "deuterocanon" ? " · Deuterocanon" : ""}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="controls">
          <button className="play" onClick={togglePlay} aria-pressed={playing}>
            {playing ? "Stop" : "Play"}
          </button>
          <div className="playback">
          <button onClick={() => step(-1)} aria-label="Previous person">Prev</button>
          <button onClick={() => step(1)} aria-label="Next person">Next</button>
          <label className="control-slider">
            Speed
            <input
              type="range"
              min={0.25}
              max={8}
              step={0.25}
              value={speed}
              aria-label="Playback speed"
              onChange={(event) => setSpeed(Math.round(Number(event.target.value) * 100) / 100)}
            />
            <span>{formatSpeed(speed)}</span>
          </label>
          <div className="control-slider">
            <button
              aria-pressed={pauseEach}
              onClick={() => {
                setPauseEach((on) => {
                  if (on) holdRef.current = 0;
                  return !on;
                });
              }}
            >
              Pause each
            </button>
            {pauseEach && (
              <>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={dwell}
                  aria-label="Seconds to pause on each person"
                  onChange={(event) => setDwell(Math.round(Number(event.target.value) * 10) / 10)}
                />
                <span>{dwell.toFixed(1)}s</span>
              </>
            )}
          </div>
          </div>
          <button onClick={() => send("fit-line")}>Fit line</button>
          <button onClick={() => send("fit-all")}>Everyone</button>
          <button aria-pressed={peopleOpen} onClick={() => setPeopleOpen((open) => !open)}>People</button>
        </div>
      </header>

      <div className={peopleOpen ? "chips open" : "chips"}>
        <div className="line-toggle" role="group" aria-label="Which line of Jesus to follow">
          <button aria-pressed={line === "mary"} onClick={() => setLine("mary")}>Through Mary</button>
          <button aria-pressed={line === "joseph"} onClick={() => setLine("joseph")}>Through Joseph</button>
        </div>
          <button className="jesus" aria-pressed={followId === IDS.jesus} onClick={() => chooseFollow(IDS.jesus)}>Jesus</button>
        <button className="mary" aria-pressed={followId === IDS.mary} onClick={() => chooseFollow(IDS.mary)}>Mary</button>
        <button className="baptist" aria-pressed={followId === IDS.baptist} onClick={() => chooseFollow(IDS.baptist)}>
          John the Baptist
        </button>
        {DISCIPLES.map((person) => (
          <button
            key={person.id}
            className="disciple"
            aria-pressed={followId === person.id}
            onClick={() => chooseFollow(person.id)}
          >
            {person.label}
          </button>
        ))}
      </div>

      <div className="stage">
        <TreeCanvas
          world={world}
          playingRef={playingRef}
          speedRef={speedRef}
          pauseRef={pauseRef}
          dwellRef={dwellRef}
          playGenRef={playGenRef}
          holdRef={holdRef}
          command={command}
          exploreRef={exploreRef}
          emphasisRef={emphasisRef}
          onFrame={(gen, personId) => {
            setPlayGen(gen);
            setArrivedId(personId);
          }}
          onPick={(id) => study(id)}
          onPlayingDone={() => {
            setPlaying(false);
            send("fit-all");
          }}
        />
        {(playing || selectedId) && <PersonCard
          key={selectedId ?? arrivedId ?? "travel"}
          person={cardPerson}
          traveling={traveling}
          alongYears={alongYears}
          targetName={target?.name ?? "this person"}
          selected={Boolean(selectedId)}
          compact={compactCard}
          node={shownNode}
          when={playing ? playYear : undefined}
          lifeNote={lifeNote}
          byId={world.byId}
          onToggle={() => setCardOpen((open) => !open)}
          lineageNote={lineageNote}
          links={cardPerson ? connectedPeople(cardPerson, world.byId, bible.kin) : []}
          onStudy={(id) => study(id, { card: true, anchor: "high" })}
          onFollow={() => cardPerson && setFollowId(cardPerson.id)}
          onResume={() => {
            setSelectedId(null);
            setCardOpen(false);
          }}
        />
        }
        <div className="legend" aria-hidden="true">
          <span><i className="swatch gold" /> Line of Jesus</span>
          <span><i className="swatch round blue" /> Mary, Mother of God</span>
          <span><i className="swatch amber" /> John the Baptist</span>
          <span><i className="swatch crimson" /> The Twelve</span>
          <span><i className="swatch rose" /> Matthias</span>
          <span><i className="swatch stone" /> Everyone else</span>
        </div>
      </div>

      <div className="scrubber">
        <span className="scrub-end"><strong>{openedYear}</strong><small>Adam</small></span>
        <div className="scrub-track">
          <span className="scrub-year">{playYear}</span>
          <input
            type="range"
            min={world.yearStart}
            max={Math.max(world.yearEnd, world.yearStart + 1)}
            step={0.5}
            value={Math.min(Math.max(playGen, world.yearStart), world.yearEnd)}
            aria-label="Move along the years"
            aria-valuetext={playYear}
            onChange={(event) => {
              const value = Number(event.target.value);
              playGenRef.current = value;
              holdRef.current = 0;
              setPlayGen(value);
              setPlaying(false);
              setSelectedId(null);
            }}
          />
        </div>
        <span className="scrub-end end"><strong>{closedYear}</strong><small>New Testament</small></span>
      </div>

      <details className="about-wrap">
        <summary>About this tree</summary>
        <p>
          Gold is the line of Jesus. Play starts on Luke’s list, the traditional Coptic reading of the line through Mary, Mother of God.
          Matthew’s list is Joseph’s. Mary is blue, John the Baptist is amber, and the Twelve from Matthew 10 are crimson.
          Matthias, chosen in Acts 1, is rose. Drag to look around, and scroll to zoom. The line stays in the center while families fan out above and below.
        </p>
        <p>
          {bible.counts.protestant.toLocaleString()} people come from the Protestant canon in Theographic Bible Metadata by Robert Rouse (CC BY-SA 4.0).
          God and the Holy Spirit are not drawn in the human line. Luke 3:38, which calls Adam the son of God, is on Adam’s card.
          {bible.counts.deuterocanon} more names come from the books the Coptic Church reads beyond that canon: Tobit, Judith, Susanna, Bel and the Dragon, Sirach, and the principal names in 1 and 2 Maccabees.
          Wisdom, Baruch, Psalm 151, the Prayer of Manasseh, and the Greek chapters of Esther mostly name people already here.
          English spellings for those books follow the King James Apocrypha. The Coptic Church reads them from the Septuagint, so a few names differ.
        </p>
        <p>
          The map opens with everyone visible. Play is a separate telling of the line you chose, from Adam forward. Search or a click highlights that life and the parent line back toward Adam, and does not start the telling.
          Jesus is placed in 6 BC, about two years before Herod the Great’s death in 4 BC, the date most scholars take from Josephus and the eclipse of 13 March 4 BC. Matthew 2 puts the birth, the flight into Egypt, and the killing of the infants while Herod is alive, and the return after he dies. The Coptic Synaxarium keeps the Nativity on 29 Kiahk and counts it as the year 5501 of the world. That is the Church’s age of the world, not year 1 and not a year 0. The thin mark between 1 BC and 1 AD is only the calendar change.
          Joachim and Anna are marked church tradition. Everyone named in the biblical text is marked that way, including the deuterocanon the Coptic Church reads. A year taken from Josephus or from placing the Nativity before Herod is marked church history.
          The Gospels call James, Joses, Simon, and Jude the brothers of Jesus. They are drawn as his kin, not as children of Mary.
        </p>
      </details>
    </div>
  );
}

function formatSpeed(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded}×`;
}

function biblePerson(id: string | null): Person | undefined {
  if (!id) return undefined;
  return bible.people.find((person) => person.id === id);
}

function PersonCard({
  person,
  traveling,
  alongYears,
  targetName,
  selected,
  compact,
  node,
  when,
  lifeNote,
  byId,
  lineageNote,
  links,
  onToggle,
  onStudy,
  onFollow,
  onResume,
}: {
  person?: Person;
  traveling: boolean;
  alongYears?: boolean;
  targetName: string;
  selected: boolean;
  compact?: boolean;
  node?: { gen: number; role: string; onMary: boolean; onJoseph: boolean; rooted: boolean };
  when?: string;
  lifeNote?: string;
  byId: Map<string, Person>;
  lineageNote?: string;
  links?: { id: string; label: string; name: string }[];
  onToggle: () => void;
  onStudy: (id: string) => void;
  onFollow: () => void;
  onResume: () => void;
}) {
  const summary = alongYears
    ? `After ${targetName}`
    : !person || traveling
      ? targetName
      : person.id === IDS.mary
        ? "Mary"
        : person.id === IDS.jesus
          ? "Jesus"
          : person.name.split(" · ")[0];

  if (compact) {
    return (
      <button className="card-dock" onClick={onToggle} aria-expanded={false}>
        <span>{summary}</span>
        {when && <small>{when}</small>}
        {lifeNote && <small>{lifeNote}</small>}
      </button>
    );
  }

  if (alongYears) {
    return (
      <article className="card">
        <p className="card-kicker">After {targetName}</p>
        <button className="card-hide" onClick={onToggle}>Hide</button>
        <h2>{when}</h2>
        <p className="note">
          The years run on past {targetName}, through the people of the early church, from 1 AD to the end of the apostolic age.
        </p>
      </article>
    );
  }

  if (!person || traveling) {
    return (
      <article className="card">
        <p className="card-kicker">On the way{when ? ` · ${when}` : ""}</p>
        <button className="card-hide" onClick={onToggle}>Hide</button>
        <h2>{targetName}</h2>
        <p className="note">
          The recorded family of {targetName} begins later. The tree is opening from Adam through the generations before them.
        </p>
      </article>
    );
  }

  const otherRefs = person.refs.filter((ref) => ref !== person.primaryRef);
  const title = person.id === IDS.mary ? "Mary" : person.id === IDS.jesus ? "Jesus" : person.name.split(" · ")[0];

  const passages = person.passages?.length
    ? person.passages
    : person.primaryText
      ? [{ ref: person.primaryRef ?? "", text: person.primaryText }]
      : [];

  return (
    <article className={selected ? "card study" : "card"}>
      <p className="card-kicker">
        {selected ? "Study" : "Now"}
        {when && !selected ? ` · ${when}` : ""}
        {person.canon === "deuterocanon" ? " · Deuterocanon" : ""}
        {person.kind === "angel" ? " · Angel" : ""}
      </p>
      <button className="card-hide" onClick={onToggle}>Hide</button>
      <h2>{title}</h2>
      {person.id === IDS.mary && <p className="subtitle">Mother of God</p>}
      {person.id !== IDS.mary && person.name !== title && <p className="subtitle">{person.name}</p>}
      <div className="tags">
        {node?.onMary && node.onJoseph && <span className="tag gold">On both Gospel lines</span>}
        {node?.onMary && !node.onJoseph && <span className="tag gold">Luke’s line, through Mary</span>}
        {node?.onJoseph && !node.onMary && <span className="tag gold">Matthew’s line, through Joseph</span>}
        {node?.role === "mary" && <span className="tag blue">Theotokos</span>}
        {node?.role === "baptist" && <span className="tag amber">John the Baptist</span>}
        {node?.role === "disciple" && <span className="tag crimson">One of the Twelve</span>}
        {node?.role === "matthias" && <span className="tag rose">Chosen in Acts 1</span>}
        {node?.role === "jesus" && <span className="tag gold">Jesus Christ</span>}
        {node && <span className="tag">{generationLabel(person.id, node)}</span>}
        {lifeNote && <span className="tag gold">{lifeNote}</span>}
        {person.birthYear != null && <span className="tag">Born c. {formatYear(Math.round(person.birthYear))}</span>}
        {person.deathYear != null && <span className="tag">Died c. {formatYear(Math.round(person.deathYear))}</span>}
        <span className={`tag source ${person.source ?? "scripture"}`}>{sourceLabel(person.source)}</span>
        {person.dateSource && person.dateSource !== person.source && (
          <span className={`tag source ${person.dateSource}`}>Years: {sourceLabel(person.dateSource)}</span>
        )}
      </div>
      {lineageNote && <p className="note">{lineageNote}</p>}
      <ul className="relations">
        {relatives(person, byId).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {passages.map((passage) => (
        <blockquote className="quote" key={passage.ref || passage.text}>
          {passage.text}
          {passage.ref && <footer>{passage.ref}</footer>}
        </blockquote>
      ))}
      {otherRefs.length > 0 && (
        <div className="refs">
          {otherRefs.map((ref) => (
            <span key={ref}>{ref}</span>
          ))}
        </div>
      )}
      {links && links.length > 0 && (
        <div className="links">
          {links.map((link) => (
            <button key={`${link.label}-${link.id}`} onClick={() => onStudy(link.id)}>
              <small>{link.label}</small>
              {link.name}
            </button>
          ))}
        </div>
      )}
      {person.verseCount > person.refs.length && (
        <p className="more">Named in {person.verseCount.toLocaleString()} verses</p>
      )}
      {person.note && <p className="note">{person.note}</p>}
      <div className="card-actions">
        <button onClick={onFollow}>Use for playback</button>
        {selected && (
          <button className="ghost" onClick={onResume}>
            Clear
          </button>
        )}
      </div>
    </article>
  );
}

function generationLabel(id: string, node: { gen: number; rooted: boolean }) {
  if (id === IDS.adam || id === IDS.eve) return "At the beginning";
  if (!node.rooted) return "No recorded line to Adam";
  if (node.gen === 1) return "1 generation from Adam";
  return `${node.gen} generations from Adam`;
}

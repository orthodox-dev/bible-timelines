import { CREATION_COLOR, arkIds, endedAt, eraEvents, floodYear } from "./eras";
import { formatMoment, formatYear } from "./format";
import { currentStage, layoutStage, type Stage } from "./front";
import { IDS, SHORT_LABEL, SUBTITLE } from "./keys";
import { YEAR_PX, yearToX } from "./layout";
import type { Edge, Node, World } from "./types";

export type Camera = { x: number; y: number; zoom: number };

type Paint = { fill: string; stroke: string; text: string; glow: string };

const ROLE_PAINT: Record<Node["role"], Paint> = {
  jesus: { fill: "#fff8e4", stroke: "#f3d48a", text: "#ffe7a8", glow: "rgba(243,212,138,0.85)" },
  mary: { fill: "#e7f0ff", stroke: "#8eb6ff", text: "#d5e6ff", glow: "rgba(142,182,255,0.8)" },
  baptist: { fill: "#ffe2ad", stroke: "#f0a202", text: "#ffd48a", glow: "rgba(240,162,2,0.75)" },
  disciple: { fill: "#ffd8dc", stroke: "#e25b62", text: "#ffc4c8", glow: "rgba(226,91,98,0.7)" },
  matthias: { fill: "#f8d7e8", stroke: "#d47a9b", text: "#f3c6dc", glow: "rgba(212,122,155,0.65)" },
  line: { fill: "#f4e2b4", stroke: "#e0b45e", text: "#f0ddaa", glow: "rgba(224,180,94,0.45)" },
  angel: { fill: "#e7fff8", stroke: "#7dcec0", text: "#c8f6ec", glow: "rgba(125,206,192,0.45)" },
  spirit: { fill: "#2c2636", stroke: "#b294c4", text: "#d9c6e6", glow: "rgba(178,148,196,0.35)" },
  person: { fill: "#ddd4c4", stroke: "#9a9184", text: "#e6dccb", glow: "transparent" },
};

function radiusOf(node: Node): number {
  if (node.id === IDS.eve) return 12;
  switch (node.role) {
    case "jesus":
      return 18;
    case "mary":
      return 13;
    case "baptist":
      return 12;
    case "disciple":
      return 11;
    case "matthias":
      return 10;
    case "line":
      return node.onSpine ? 11 : 7;
    case "angel":
    case "spirit":
      return 8;
    default:
      return node.linked ? 5.4 : 3.5;
  }
}

function importance(node: Node): number {
  if (node.id === IDS.eve) return 94;
  switch (node.role) {
    case "jesus":
      return 100;
    case "mary":
      return 96;
    case "baptist":
      return 92;
    case "disciple":
      return 88;
    case "matthias":
      return 84;
    case "line":
      return node.onSpine ? 76 : 58;
    case "angel":
      return 46;
    case "spirit":
      return 30;
    default:
      return node.onSpine ? 76 : node.linked ? 24 : 8;
  }
}

export function drawTree(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  world: World,
  camera: Camera,
  playGen: number,
  time: number,
  hoverId: string | null,
  dpr = 1,
  emphasis: readonly string[] | null = null,
  explore = false,
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  drawEraBackdrop(ctx, width, height, world, camera, time);

  const stage = layoutStage(world, playGen, camera.zoom, width, time, explore);
  const flood = floodYear(world);
  const ark = arkIds(world);

  ctx.setTransform(
    dpr * camera.zoom,
    0,
    0,
    dpr * camera.zoom,
    dpr * (width / 2 - camera.x * camera.zoom),
    dpr * (height / 2 - camera.y * camera.zoom),
  );

  const viewLeft = camera.x - width / 2 / camera.zoom - 120;
  const viewRight = camera.x + width / 2 / camera.zoom + 120;
  const viewTop = camera.y - height / 2 / camera.zoom - 80;
  const viewBottom = camera.y + height / 2 / camera.zoom + 80;
  const visible = (node: Node) => {
    if (stage.hidden.has(node.id)) return false;
    const hx = stage.heads.get(node.id);
    const x0 = hx == null ? node.x : Math.min(node.x, hx);
    const x1 = hx == null ? node.x1 : Math.max(node.x1, hx);
    return x1 >= viewLeft && x0 <= viewRight && node.y >= viewTop && node.y <= viewBottom && playGen >= node.born - 0.2;
  };

  const emphasisSet = new Set(emphasis ?? []);
  const lineageKeys = lineageKeySet(emphasis);
  drawYearLines(ctx, world, camera, viewTop, viewBottom);
  drawEdges(ctx, world, playGen, camera.zoom, viewLeft, viewRight, viewTop, viewBottom, emphasisSet, lineageKeys, stage);
  drawTrails(ctx, world, playGen, camera.zoom, viewLeft, viewRight, viewTop, viewBottom, emphasisSet, stage, flood, ark);
  if (!explore) drawNowLine(ctx, world, camera, playGen, viewTop, viewBottom);
  drawNodes(ctx, world, playGen, time, hoverId, visible, camera.zoom, emphasisSet, stage, flood, ark);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawLabels(ctx, world, camera, width, height, playGen, hoverId, emphasisSet, emphasis?.[0] ?? null, stage, flood, ark);
  drawEraCallouts(ctx, world, camera, width);
  drawYearRuler(ctx, world, camera, width, explore ? null : playGen);
}

function lineageKeySet(path: readonly string[] | null): Set<string> {
  const keys = new Set<string>();
  if (!path) return keys;
  for (let index = 0; index < path.length - 1; index += 1) {
    keys.add(`${path[index]}>${path[index + 1]}`);
    keys.add(`${path[index + 1]}>${path[index]}`);
  }
  return keys;
}

function drawTrails(
  ctx: CanvasRenderingContext2D,
  world: World,
  year: number,
  zoom: number,
  left: number,
  right: number,
  top: number,
  bottom: number,
  emphasis: Set<string>,
  stage: Stage,
  flood: number,
  ark: Set<string>,
) {
  const marking = emphasis.size > 0;
  ctx.lineCap = "round";
  for (const node of world.nodes.values()) {
    if (stage.hidden.has(node.id) || year < node.born || node.y < top || node.y > bottom) continue;
    const died = endedAt(node.born, node.died, node.id, flood, ark);
    const head = stage.heads.get(node.id);
    const lifeTip = yearToX(Math.min(year, died), world.yearOrigin);
    const x1 = head ?? lifeTip;
    if (Math.max(x1, node.x) < left || Math.min(x1, node.x) > right) continue;
    const span = died - node.born;
    if (span < 1 && head == null) continue;
    const marked = emphasis.has(node.id);
    const living = year <= died;
    ctx.beginPath();
    if (head != null && head < node.x) {
      ctx.moveTo(head - 72 / zoom, node.y);
      ctx.lineTo(head, node.y);
    } else {
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(Math.max(node.x, x1), node.y);
    }
    const paint = marked ? "#ffe7a3" : node.id === IDS.eve ? "#e7a0b4" : ROLE_PAINT[node.role].stroke;
    ctx.strokeStyle = paint;
    ctx.globalAlpha = marked ? 1 : marking ? 0.16 : living ? 0.92 : 0.4;
    const weight = marked ? 4.2 : node.role === "jesus" ? 3.2 : node.onSpine ? 2.5 : node.role === "person" ? 1.15 : 1.8;
    ctx.lineWidth = weight / zoom;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawNowLine(
  ctx: CanvasRenderingContext2D,
  world: World,
  camera: Camera,
  year: number,
  top: number,
  bottom: number,
) {
  const x = yearToX(year, world.yearOrigin);
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, bottom);
  ctx.strokeStyle = "rgba(243, 226, 176, 0.28)";
  ctx.lineWidth = 1.4 / camera.zoom;
  ctx.stroke();
}

function drawEdges(
  ctx: CanvasRenderingContext2D,
  world: World,
  playGen: number,
  zoom: number,
  left: number,
  right: number,
  top: number,
  bottom: number,
  emphasis: Set<string>,
  lineageKeys: Set<string>,
  stage: Stage,
) {
  const marking = emphasis.size > 0;
  for (const edge of world.edges) {
    const from = world.nodes.get(edge.from);
    const to = world.nodes.get(edge.to);
    if (!from || !to) continue;
    if (stage.hidden.has(from.id) || stage.hidden.has(to.id)) continue;
    const later = to.born >= from.born ? to : from;
    const earlier = later === to ? from : to;
    const fade = Math.max(0, Math.min(1, (playGen - later.born) / 10));
    if (fade <= 0.02) continue;
    if (!edgeInView(from, to, left, right, top, bottom)) continue;
    if (edge.kind === "marriage" && !showMarriage(from, to)) continue;

    const onLine = lineageKeys.has(`${edge.from}>${edge.to}`);
    const style = onLine
      ? { color: "#ffe7a3", width: 3.1, dash: [] as number[], alpha: 1 }
      : edgeStyle(edge, from, to);
    const at = Math.min(earlier.died, Math.max(earlier.born, later.born));
    const x0 = stage.heads.get(earlier.id) ?? yearToX(at, world.yearOrigin);
    const y0 = earlier.y;
    const x1 = stage.heads.get(later.id) ?? later.x;
    const y1 = later.y;
    ctx.beginPath();
    const dx = x1 - x0;
    ctx.moveTo(x0, y0);
    if (Math.abs(dx) < 18) {
      ctx.quadraticCurveTo(x0 + 36, (y0 + y1) / 2, x1, y1);
    } else {
      ctx.bezierCurveTo(x0 + dx * 0.45, y0, x1 - dx * 0.2, y1, x1, y1);
    }
    ctx.strokeStyle = style.color;
    ctx.globalAlpha = onLine ? fade : marking ? fade * style.alpha * 0.28 : fade * style.alpha;
    ctx.lineWidth = style.width / zoom;
    ctx.setLineDash(style.dash);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}

function edgeInView(a: Node, b: Node, left: number, right: number, top: number, bottom: number) {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  return maxX >= left && minX <= right && maxY >= top && minY <= bottom;
}

function showMarriage(a: Node, b: Node) {
  const notable = (node: Node) =>
    node.role !== "person" || node.onMary || node.onJoseph || node.onSpine || node.id.endsWith("eve_1231");
  if (a.role === "mary" || b.role === "mary" || a.role === "jesus" || b.role === "jesus") return true;
  if (a.onMary || a.onJoseph || b.onMary || b.onJoseph || a.onSpine || b.onSpine) return true;
  if (notable(a) && notable(b)) return true;
  return Math.abs(a.born - b.born) <= 80 && Math.abs(a.y - b.y) < 120 && (a.linked || b.linked);
}

function edgeStyle(edge: Edge, from: Node, to: Node) {
  const onActive = from.onSpine && to.onSpine;
  const onGospel = (from.onMary || from.onJoseph || from.role === "jesus" || from.role === "mary") &&
    (to.onMary || to.onJoseph || to.role === "jesus" || to.role === "mary");
  if (edge.kind === "legal") return { color: "#e6c36a", width: 1.7, dash: [5, 5], alpha: 0.95 };
  if (edge.kind === "kin") return { color: "#8eb6ff", width: 1.3, dash: [4, 4], alpha: 0.85 };
  if (edge.kind === "marriage") return { color: "#e6c36a", width: 1.1, dash: [2, 4], alpha: 0.7 };
  if (edge.kind === "mother" && (from.role === "mary" || to.role === "jesus")) {
    return { color: "#b9d4ff", width: 2.3, dash: [] as number[], alpha: 1 };
  }
  if (onActive) return { color: "#f2d48a", width: 2.5, dash: [] as number[], alpha: 0.95 };
  if (onGospel) return { color: "#c6a15a", width: 1.6, dash: [] as number[], alpha: 0.85 };
  return { color: "rgba(214, 204, 184, 0.55)", width: 0.9, dash: [] as number[], alpha: 0.55 };
}

function drawNodes(
  ctx: CanvasRenderingContext2D,
  world: World,
  playGen: number,
  time: number,
  hoverId: string | null,
  visible: (node: Node) => boolean,
  zoom: number,
  emphasis: Set<string>,
  stage: Stage,
  flood: number,
  ark: Set<string>,
) {
  const ordered = [...world.nodes.values()].sort((a, b) => importance(a) - importance(b));
  for (const node of ordered) {
    if (stage.hidden.has(node.id) || playGen < node.born || !visible(node)) continue;
    const died = endedAt(node.born, node.died, node.id, flood, ark);
    const head = stage.heads.get(node.id);
    const revealAt = stage.reveal.get(node.id) ?? node.born;
    const appear = head != null
      ? Math.max(0.55, Math.min(1, (playGen - revealAt) / 16))
      : Math.max(0, Math.min(1, (playGen - node.born) / 6));
    if (head == null && appear <= 0.02) continue;
    const living = playGen <= died;
    const person = world.byId.get(node.id);
    const paint = node.id === IDS.eve
    ? { fill: "#ffe0ea", stroke: "#e7a0b4", text: "#ffd0dc", glow: "rgba(231,160,180,0.75)" }
    : ROLE_PAINT[node.role];
    const radius = Math.max(radiusOf(node) * (living ? 0.85 : 0.7), 3.4 / zoom);
    const tip = head ?? yearToX(Math.min(playGen, died), world.yearOrigin);
    ctx.globalAlpha = living ? appear : 0.5;
    ctx.save();
    ctx.translate(tip, node.y);
    if (head != null) {
      for (let step = 3; step >= 1; step -= 1) {
        ctx.beginPath();
        ctx.fillStyle = paint.glow === "transparent" ? "rgba(230, 214, 184, 0.35)" : paint.glow;
        ctx.globalAlpha = (living ? 0.18 : 0.08) * (4 - step) / 3;
        ctx.arc((-step * 11) / zoom, 0, radius * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = living ? appear : 0.5;
    }
    if (node.role === "jesus" || node.onSpine || node.id === IDS.eve || node.id === hoverId || emphasis.has(node.id)) {
      ctx.beginPath();
      ctx.fillStyle = paint.glow;
      ctx.arc(0, 0, radius * (node.role === "jesus" ? 2.4 : 1.8), 0, Math.PI * 2);
      ctx.fill();
    }
    traceShape(ctx, person?.gender ?? "u", node.role, radius);
    ctx.fillStyle = node.role === "person" && !node.linked ? "#6d675e" : paint.fill;
    ctx.fill();
    ctx.lineWidth = (node.onSpine || node.role !== "person" ? 1.6 : 1) / zoom;
    ctx.strokeStyle = paint.stroke;
    ctx.stroke();
    if (node.role === "jesus") {
      const pulse = 1.35 + Math.sin(time / 280) * 0.08;
      ctx.beginPath();
      ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 236, 190, 0.85)";
      ctx.lineWidth = 1.5 / zoom;
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

function traceShape(ctx: CanvasRenderingContext2D, gender: string, role: Node["role"], radius: number) {
  ctx.beginPath();
  if (role === "angel" || role === "spirit") {
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius, 0);
    ctx.lineTo(0, radius);
    ctx.lineTo(-radius, 0);
    ctx.closePath();
    return;
  }
  if (gender === "f") {
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    return;
  }
  const side = radius * 1.55;
  const r = Math.min(4, radius * 0.45);
  ctx.roundRect(-side / 2, -side / 2, side, side, r);
}

function drawLabels(
  ctx: CanvasRenderingContext2D,
  world: World,
  camera: Camera,
  width: number,
  height: number,
  playGen: number,
  hoverId: string | null,
  emphasis: Set<string>,
  emphasisAnchor: string | null,
  stage: Stage,
  flood: number,
  ark: Set<string>,
) {
  const boxes: { x: number; y: number; w: number; h: number; priority: number }[] = [];
  const labels = [...world.nodes.values()]
    .filter((node) => playGen >= node.born && !stage.hidden.has(node.id))
    .sort((a, b) => importance(b) - importance(a));

  for (const node of labels) {
    const marked = emphasis.has(node.id);
    const forced = stage.labels.has(node.id);
    const priority = node.id === hoverId || node.id === emphasisAnchor || forced ? 130 : marked ? 88 : importance(node);
    const died = endedAt(node.born, node.died, node.id, flood, ark);
    const windowEnd = node.aged ? died + 8 : node.born + 36;
    const present = playGen <= windowEnd;
    const show =
      forced ||
      node.id === hoverId ||
      marked ||
      (camera.zoom < 0.12 && (node.onSpine || node.role !== "person")) ||
      (present && (priority >= 58 || camera.zoom >= 0.3));
    if (!show) continue;

    const person = world.byId.get(node.id);
    if (!person) continue;
    const tip = stage.heads.get(node.id) ?? yearToX(Math.min(Math.max(playGen, node.born), died), world.yearOrigin);
    const [sx, sy] = toScreen(tip, node.y, camera, width, height);
    if (sx < -80 || sy < 64 || sx > width + 40 || sy > height + 40) continue;

    const rawTitle = SHORT_LABEL[node.id] || trimName(person.name);
    const title = forced ? rawTitle.split(" (")[0] : rawTitle;
    const subtitle = SUBTITLE[node.id];
    const size = forced ? 16 : priority >= 100 ? 22 : priority >= 96 ? 18 : priority >= 76 ? 15 : 13;
    ctx.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
    const titleWidth = ctx.measureText(title).width;
    let heightBox = size + 6;
    let widthBox = titleWidth;
    if (subtitle && camera.zoom > 0.7) {
      ctx.font = `500 11px Outfit, system-ui, sans-serif`;
      widthBox = Math.max(widthBox, ctx.measureText(subtitle).width);
      heightBox += 14;
    }
    const x = sx + radiusOf(node) * camera.zoom + 8;
    const y = sy - heightBox / 2;
    if (overlaps(boxes, x - 3, y, widthBox + 8, heightBox, priority)) continue;
    boxes.push({ x: x - 3, y, w: widthBox + 8, h: heightBox, priority });

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(12, 14, 16, 0.78)";
    ctx.strokeText(title, x, sy);
    ctx.fillStyle = node.id === IDS.eve ? "#ffd0dc" : ROLE_PAINT[node.role].text;
    ctx.fillText(title, x, sy);
    if (subtitle && camera.zoom > 0.55) {
      ctx.font = `500 11px Outfit, system-ui, sans-serif`;
      ctx.fillStyle = "rgba(244, 226, 196, 0.82)";
      ctx.fillText(subtitle, x, sy + 13);
    }
  }
}

function trimName(name: string): string {
  const head = name.split(" · ")[0];
  if (head.length <= 28) return head;
  return `${head.slice(0, 26)}…`;
}

function overlaps(
  boxes: { x: number; y: number; w: number; h: number; priority: number }[],
  x: number,
  y: number,
  w: number,
  h: number,
  priority: number,
) {
  for (const box of boxes) {
    const hit = x < box.x + box.w && x + w > box.x && y < box.y + box.h && y + h > box.y;
    if (hit && priority < 120) return true;
  }
  return false;
}

function toScreen(x: number, y: number, camera: Camera, width: number, height: number): [number, number] {
  return [(x - camera.x) * camera.zoom + width / 2, (y - camera.y) * camera.zoom + height / 2];
}

export function hitTest(
  world: World,
  camera: Camera,
  width: number,
  height: number,
  screenX: number,
  screenY: number,
  playGen: number,
): string | null {
  const worldX = camera.x + (screenX - width / 2) / camera.zoom;
  const worldY = camera.y + (screenY - height / 2) / camera.zoom;
  let best: { id: string; dist: number } | null = null;
  const stage = currentStage();
  for (const node of world.nodes.values()) {
    if (playGen < node.born || stage.hidden.has(node.id)) continue;
    const tip = stage.heads.get(node.id) ?? yearToX(Math.min(playGen, node.died), world.yearOrigin);
    const dx = tip - worldX;
    const dy = node.y - worldY;
    const dist = Math.hypot(dx, dy);
    const reach = Math.max(radiusOf(node) + 6, 16 / camera.zoom);
    if (dist <= reach && (!best || dist < best.dist)) best = { id: node.id, dist };
  }
  return best?.id ?? null;
}

function screenX(worldX: number, camera: Camera, width: number): number {
  return (worldX - camera.x) * camera.zoom + width / 2;
}

function drawYearLines(
  ctx: CanvasRenderingContext2D,
  world: World,
  camera: Camera,
  top: number,
  bottom: number,
) {
  const marks = [4000, 3000, 2000, 1000].map((bc) => 1 - bc);
  ctx.save();
  ctx.lineCap = "butt";
  for (const year of marks) {
    const x = yearToX(year, world.yearOrigin);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.strokeStyle = "rgba(230, 195, 106, 0.08)";
    ctx.lineWidth = 1 / camera.zoom;
    ctx.stroke();
  }
  const eraX = yearToX(0.5, world.yearOrigin);
  ctx.beginPath();
  ctx.moveTo(eraX, top);
  ctx.lineTo(eraX, bottom);
  ctx.strokeStyle = "rgba(214, 204, 184, 0.22)";
  ctx.lineWidth = 1 / camera.zoom;
  ctx.stroke();
  for (const year of [world.nativityYear, world.flightYear, world.herodDeathYear, world.returnYear]) {
    const x = yearToX(year, world.yearOrigin);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.strokeStyle = year === world.nativityYear ? "rgba(255, 231, 163, 0.85)" : "rgba(230, 195, 106, 0.45)";
    ctx.lineWidth = (year === world.nativityYear ? 2.4 : 1.4) / camera.zoom;
    ctx.stroke();
  }
  for (const event of eraEvents(world)) {
    const x = yearToX(event.year, world.yearOrigin);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.strokeStyle = event.major ? "rgba(186, 224, 236, 0.95)" : "rgba(244, 226, 196, 0.55)";
    ctx.lineWidth = (event.major ? 3.2 : 1.6) / camera.zoom;
    ctx.stroke();
  }
  ctx.restore();
}

function drawEraBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  world: World,
  camera: Camera,
  time: number,
) {
  const events = eraEvents(world);
  const stops: { x: number; color: string }[] = [{ x: -400, color: CREATION_COLOR }];
  for (const event of events) {
    stops.push({ x: screenX(yearToX(event.year, world.yearOrigin), camera, width), color: event.color });
  }
  stops.push({ x: width + 400, color: events[events.length - 1]?.color ?? CREATION_COLOR });
  stops.sort((a, b) => a.x - b.x);

  for (let index = 0; index < stops.length - 1; index += 1) {
    const from = stops[index];
    const to = stops[index + 1];
    const left = Math.max(-20, from.x);
    const right = Math.min(width + 20, to.x);
    if (right <= left) continue;
    const band = ctx.createLinearGradient(left, 0, right, 0);
    band.addColorStop(0, from.color);
    band.addColorStop(1, from.color);
    ctx.fillStyle = band;
    ctx.fillRect(left, 0, right - left, height);
  }

  const flood = events.find((event) => event.major);
  if (flood) {
    const x = screenX(yearToX(flood.year, world.yearOrigin), camera, width);
    const wash = 86 + Math.sin(time / 700) * 8;
    if (x > -wash && x < width + wash) {
      const tide = ctx.createLinearGradient(x - wash, 0, x + wash, 0);
      tide.addColorStop(0, "rgba(14, 50, 66, 0)");
      tide.addColorStop(0.45, "rgba(92, 176, 204, 0.42)");
      tide.addColorStop(0.5, "rgba(214, 240, 248, 0.55)");
      tide.addColorStop(0.55, "rgba(92, 176, 204, 0.42)");
      tide.addColorStop(1, "rgba(14, 50, 66, 0)");
      ctx.fillStyle = tide;
      ctx.fillRect(x - wash, 0, wash * 2, height);
    }
  }

  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(0, 0, 0, 0.38)");
  shade.addColorStop(0.42, "rgba(0, 0, 0, 0)");
  shade.addColorStop(1, "rgba(0, 0, 0, 0.42)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
}

function drawEraCallouts(
  ctx: CanvasRenderingContext2D,
  world: World,
  camera: Camera,
  width: number,
) {
  const events = eraEvents(world);
  let lastRight = -999;
  const flood = events.find((event) => event.major);
  const ordered = flood ? [flood, ...events.filter((event) => event !== flood)] : events;
  for (const event of ordered) {
    const x = screenX(yearToX(event.year, world.yearOrigin), camera, width);
    if (x < -120 || x > width + 120) continue;
    const major = Boolean(event.major);
    ctx.font = major ? "600 34px 'Cormorant Garamond', Georgia, serif" : "600 20px 'Cormorant Garamond', Georgia, serif";
    const titleW = ctx.measureText(event.title).width;
    const boxW = titleW + (major ? 36 : 22);
    const anchor = Math.max(boxW / 2 + 12, Math.min(width - boxW / 2 - 12, x));
    if (!major && anchor - boxW / 2 < lastRight + 8) continue;
    const y = major ? 70 : 108;
    ctx.save();
    roundChip(ctx, anchor - boxW / 2, y, boxW, major ? 44 : 28, major ? 16 : 10);
    ctx.fillStyle = major ? "rgba(8, 28, 38, 0.88)" : "rgba(16, 12, 8, 0.82)";
    ctx.fill();
    ctx.strokeStyle = major ? "rgba(186, 224, 236, 0.95)" : "rgba(230, 195, 106, 0.75)";
    ctx.lineWidth = major ? 1.6 : 1;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = major ? "#e7f6fb" : "#f4e2c4";
    ctx.fillText(event.title, anchor, y + (major ? 22 : 14));
    if (major) {
      ctx.font = "500 13px Outfit, system-ui, sans-serif";
      ctx.fillStyle = "rgba(214, 236, 244, 0.9)";
      const detailY = y + 58;
      ctx.fillText(`${event.detail} · ${formatYear(event.year)}`, anchor, detailY);
    }
    ctx.restore();
    lastRight = anchor + boxW / 2;
  }
}

function tickStep(span: number): number {
  const steps = [1000, 500, 250, 200, 100, 50, 25, 10, 5, 1];
  for (const step of steps) {
    if (span / step >= 3.5) return step;
  }
  return 1;
}

function tickYears(minYear: number, maxYear: number, step: number): number[] {
  const years: number[] = [];
  const minBc = Math.max(1, Math.ceil(1 - maxYear));
  const maxBc = Math.floor(1 - minYear);
  if (maxBc >= minBc) {
    const start = Math.ceil(minBc / step) * step;
    for (let bc = start; bc <= maxBc + 0.001; bc += step) years.push(1 - bc);
  }
  const minAd = Math.max(1, Math.ceil(minYear));
  const maxAd = Math.floor(maxYear);
  if (maxAd >= minAd) {
    const start = Math.ceil(minAd / step) * step;
    for (let ad = start; ad <= maxAd + 0.001; ad += step) years.push(ad);
  }
  if (step <= 50) {
    if (minYear <= 0 && maxYear >= 0) years.push(0);
    if (minYear <= 1 && maxYear >= 1) years.push(1);
  }
  return [...new Set(years)].sort((a, b) => a - b);
}

function drawYearRuler(
  ctx: CanvasRenderingContext2D,
  world: World,
  camera: Camera,
  width: number,
  playGen: number | null,
) {
  ctx.save();
  const bar = 46;
  const fade = ctx.createLinearGradient(0, 0, 0, bar + 18);
  fade.addColorStop(0, "rgba(12, 10, 8, 0.94)");
  fade.addColorStop(0.7, "rgba(12, 10, 8, 0.8)");
  fade.addColorStop(1, "rgba(12, 10, 8, 0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, bar + 18);

  const eraX = screenX(yearToX(0.5, world.yearOrigin), camera, width);
  if (eraX > 0) {
    ctx.fillStyle = "rgba(230, 195, 106, 0.07)";
    ctx.fillRect(0, 0, Math.min(width, eraX), bar);
  }
  if (eraX < width) {
    ctx.fillStyle = "rgba(142, 182, 255, 0.07)";
    ctx.fillRect(Math.max(0, eraX), 0, width, bar);
  }

  const origin = world.yearOrigin;
  const yearLeft = Math.max(world.yearStart, origin + (camera.x - width / 2 / camera.zoom) / YEAR_PX);
  const yearRight = Math.min(world.yearEnd, origin + (camera.x + width / 2 / camera.zoom) / YEAR_PX);
  const step = tickStep(Math.abs(yearRight - yearLeft) || 1);
  const playX = playGen == null ? -9999 : screenX(yearToX(playGen, origin), camera, width);
  const playLabel = playGen == null ? "" : formatMoment(playGen);
  ctx.font = "600 22px 'Cormorant Garamond', Georgia, serif";
  const chipWidth = playGen == null ? 0 : ctx.measureText(playLabel).width + 22;
  const chipX = playGen == null ? -9999 : Math.max(chipWidth / 2 + 8, Math.min(width - chipWidth / 2 - 8, playX));

  ctx.font = "500 12px Outfit, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  let lastRight = 8;
  for (const year of tickYears(yearLeft, yearRight, step)) {
    const x = screenX(yearToX(year, world.yearOrigin), camera, width);
    if (x < 4 || x > width - 4) continue;
    const label = formatYear(year);
    const labelWidth = ctx.measureText(label).width;
    const nearPlay = Math.abs(x - chipX) < chipWidth / 2 + 8;
    const nearEra = Math.abs(x - eraX) < 46;
    ctx.strokeStyle = "rgba(230, 195, 106, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 28);
    ctx.lineTo(x, bar);
    ctx.stroke();
    if (nearPlay || nearEra || x - labelWidth / 2 < lastRight) continue;
    ctx.fillStyle = year > 0 ? "#c5d7ff" : "rgba(243, 234, 216, 0.82)";
    ctx.fillText(label, x, 16);
    lastRight = x + labelWidth / 2 + 10;
  }

  if (eraX > -40 && eraX < width + 40) {
    ctx.strokeStyle = "rgba(214, 204, 184, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(eraX, 8);
    ctx.lineTo(eraX, bar + 10);
    ctx.stroke();
    if (Math.abs(chipX - eraX) > chipWidth / 2 + 18) {
      ctx.font = "600 12px Outfit, system-ui, sans-serif";
      ctx.fillStyle = "#e6c36a";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("BC", eraX - 8, 16);
      ctx.textAlign = "left";
      ctx.fillStyle = "#c5d7ff";
      ctx.fillText("AD", eraX + 8, 16);
    }
  }

  const nativityX = screenX(yearToX(world.nativityYear, origin), camera, width);
  if (nativityX > 36 && nativityX < width - 36 && Math.abs(nativityX - chipX) > chipWidth / 2 + 28) {
    ctx.font = "600 12px Outfit, system-ui, sans-serif";
    ctx.fillStyle = "#ffe7a3";
    ctx.textAlign = "center";
    ctx.fillText("Nativity", Math.max(52, Math.min(width - 52, nativityX)), 16);
  }

  if (playGen == null) {
    ctx.restore();
    return;
  }

  ctx.font = "600 22px 'Cormorant Garamond', Georgia, serif";
  roundChip(ctx, chipX - chipWidth / 2, 24, chipWidth, 28, 14);
  ctx.fillStyle = "#1a140c";
  ctx.fill();
  ctx.strokeStyle = "#e6c36a";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#f3e2b0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(playLabel, chipX, 38);
  ctx.restore();
}

function roundChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

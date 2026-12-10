import { useEffect, useRef, type MutableRefObject } from "react";
import { drawTree, hitTest, type Camera } from "./draw";
import { floodYear } from "./eras";
import { yearToX } from "./layout";
import { personOnSpine } from "./model";
import type { World } from "./types";

export type CameraCommand = {
  id: number;
  type: "follow" | "fit-line" | "fit-all" | "focus-person";
  personId?: string;
  anchor?: "center" | "high";
};

type Props = {
  world: World;
  playingRef: MutableRefObject<boolean>;
  speedRef: MutableRefObject<number>;
  pauseRef: MutableRefObject<boolean>;
  dwellRef: MutableRefObject<number>;
  playGenRef: MutableRefObject<number>;
  holdRef: MutableRefObject<number>;
  command: CameraCommand;
  exploreRef: MutableRefObject<boolean>;
  emphasisRef: MutableRefObject<readonly string[] | null>;
  onFrame: (gen: number, personId: string | null) => void;
  onPick: (id: string) => void;
  onPlayingDone: () => void;
};

export function TreeCanvas({
  world,
  playingRef,
  speedRef,
  pauseRef,
  dwellRef,
  playGenRef,
  holdRef,
  command,
  exploreRef,
  emphasisRef,
  onFrame,
  onPick,
  onPlayingDone,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<Camera>({ x: 0, y: 0, zoom: 0.48 });
  const modeRef = useRef<"follow" | "free">("free");
  const followZoomRef = useRef<number | null>(null);
  const hoverRef = useRef<string | null>(null);
  const worldRef = useRef(world);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onFrameRef = useRef(onFrame);
  const onPickRef = useRef(onPick);
  const onDoneRef = useRef(onPlayingDone);
  worldRef.current = world;
  onFrameRef.current = onFrame;
  onPickRef.current = onPick;
  onDoneRef.current = onPlayingDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    let frame = 0;
    let last = performance.now();
    const lastEmit = { at: 0, id: "", gen: -1 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const current = worldRef.current;
      const end = current.yearEnd;

      if (playingRef.current) {
        if (holdRef.current > 0) {
          holdRef.current -= dt;
        } else {
          const before = playGenRef.current;
          let next = before + dt * 22 * speedRef.current;
          let landed = false;
          if (pauseRef.current) {
            const births = current.spine
              .map((id) => current.nodes.get(id)?.born)
              .filter((year): year is number => year != null && year > before + 0.05 && year <= next);
            if (births.length) {
              next = Math.min(...births);
              holdRef.current = dwellRef.current;
              landed = true;
            }
          }
          if (!landed && current.eraGen > before + 0.05 && current.eraGen <= next && current.eraGen <= end) {
            next = current.eraGen;
            holdRef.current = Math.max(0.7, pauseRef.current ? dwellRef.current : 0.7);
            landed = true;
          }
          const flood = floodYear(current);
          if (!landed && flood > before + 0.05 && flood <= next && flood <= end) {
            next = flood;
            holdRef.current = 1.6;
            landed = true;
          }
          if (next >= end) {
            next = end;
            if (!landed) {
              holdRef.current = 0;
              if (playingRef.current) {
                playingRef.current = false;
                onDoneRef.current();
              }
            }
          }
          playGenRef.current = next;
        }
      }

      const rect = canvas.getBoundingClientRect();
      const camera = cameraRef.current;
      if (modeRef.current === "follow") {
        const focus = focusAt(current, playGenRef.current);
        const zoom = followZoomRef.current ?? zoomFor(playGenRef.current, current.yearStart, end);
        const glide = 1 - Math.exp(-dt * 5.5);
        camera.x += (focus.x - camera.x) * glide;
        camera.y += (focus.y - camera.y) * glide;
        camera.zoom += (zoom - camera.zoom) * (1 - Math.exp(-dt * 8));
      }

      const dpr = canvas.width / Math.max(rect.width, 1);
      const explore = exploreRef.current;
      const shownYear = explore ? current.yearEnd : playGenRef.current;
      drawTree(
        context,
        rect.width,
        rect.height,
        current,
        camera,
        shownYear,
        now,
        hoverRef.current,
        dpr,
        emphasisRef.current,
        explore,
      );

      const arrived = personOnSpine(current, playGenRef.current);
      if (arrived !== lastEmit.id || now - lastEmit.at > 100) {
        lastEmit.at = now;
        lastEmit.id = arrived ?? "";
        lastEmit.gen = playGenRef.current;
        onFrameRef.current(playGenRef.current, arrived);
      }
      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [dwellRef, holdRef, pauseRef, playGenRef, playingRef, speedRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = () => canvas.getBoundingClientRect();
    if (command.type === "follow") {
      modeRef.current = "follow";
      followZoomRef.current = null;
    }
    if (command.type === "focus-person" && command.personId) {
      modeRef.current = "free";
      const node = world.nodes.get(command.personId);
      const view = rect();
      if (node && view.height > 2) {
        const zoom = 0.9;
        const tip = Math.min(world.yearEnd, node.died);
        const x = yearToX(tip, world.yearOrigin);
        const lift = command.anchor === "high" ? (view.height * 0.26) / zoom : 0;
        cameraRef.current = { x: x + 28 / zoom, y: node.y + lift, zoom };
      }
    }
    if (command.type === "fit-line" || command.type === "fit-all") {
      modeRef.current = "free";
      const box = bounds(world, command.type === "fit-line");
      const view = rect();
      const spanX = Math.max(120, box.maxX - box.minX);
      const spanY = Math.max(80, box.maxY - box.minY);
      const zoom = Math.min(1.6, Math.max(0.008, Math.min((view.width - 48) / spanX, (view.height - 48) / spanY)));
      cameraRef.current = {
        x: (box.minX + box.maxX) / 2,
        y: (box.minY + box.maxY) / 2,
        zoom,
      };
    }
  }, [command, world]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const point = (event: { clientX: number; clientY: number }) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top, rect };
    };

    const onPointerDown = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId);
      const p = point(event);
      dragRef.current = { x: p.x, y: p.y, moved: false };
    };
    const onPointerMove = (event: PointerEvent) => {
      const p = point(event);
      const drag = dragRef.current;
      if (drag) {
        const dx = p.x - drag.x;
        const dy = p.y - drag.y;
        if (Math.hypot(dx, dy) > 4) {
          drag.moved = true;
          modeRef.current = "free";
          cameraRef.current.x -= dx / cameraRef.current.zoom;
          cameraRef.current.y -= dy / cameraRef.current.zoom;
          drag.x = p.x;
          drag.y = p.y;
        }
      }
      const shown = exploreRef.current ? worldRef.current.yearEnd : playGenRef.current;
      const hit = p.y > 58 ? hitTest(worldRef.current, cameraRef.current, p.rect.width, p.rect.height, p.x, p.y, shown) : null;
      hoverRef.current = hit;
      canvas.style.cursor = hit ? "pointer" : drag ? "grabbing" : "grab";
    };
    const onPointerUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      dragRef.current = null;
      canvas.style.cursor = "grab";
      if (!drag || drag.moved) return;
      const p = point(event);
      const shown = exploreRef.current ? worldRef.current.yearEnd : playGenRef.current;
      const hit = hitTest(worldRef.current, cameraRef.current, p.rect.width, p.rect.height, p.x, p.y, shown);
      if (p.y > 58 && hit) onPickRef.current(hit);
    };
    const zoomBy = (camera: Camera, factor: number) =>
      Math.min(3.2, Math.max(0.008, camera.zoom * factor));

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const camera = cameraRef.current;
      const factor = Math.exp(-event.deltaY * 0.0012);
      if (playingRef.current) {
        modeRef.current = "follow";
        const next = zoomBy(camera, factor);
        followZoomRef.current = next;
        camera.zoom = next;
        return;
      }
      modeRef.current = "free";
      followZoomRef.current = null;
      const p = point(event);
      const beforeX = camera.x + (p.x - p.rect.width / 2) / camera.zoom;
      const beforeY = camera.y + (p.y - p.rect.height / 2) / camera.zoom;
      const next = zoomBy(camera, factor);
      camera.zoom = next;
      camera.x = beforeX - (p.x - p.rect.width / 2) / next;
      camera.y = beforeY - (p.y - p.rect.height / 2) / next;
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", () => {
      hoverRef.current = null;
    });
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [exploreRef, playGenRef]);

  return <canvas ref={canvasRef} className="tree-canvas" />;
}

function focusAt(world: World, year: number): { x: number; y: number } {
  let y = 0;
  let born = -Infinity;
  for (const id of world.spine) {
    const node = world.nodes.get(id);
    if (!node || node.born > year + 0.2) continue;
    if (node.born >= born) {
      y = node.y;
      born = node.born;
    }
  }
  return { x: yearToX(year, world.yearOrigin), y };
}

function zoomFor(year: number, start: number, end: number): number {
  const span = Math.max(1, end - start);
  const t = Math.max(0, Math.min(1, (year - start) / span));
  const opening = Math.exp(-Math.max(0, year - start) / 420);
  return 0.36 + Math.sin(t * Math.PI) * 0.05 + opening * 0.14;
}

function bounds(world: World, lineOnly: boolean) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const ids = lineOnly ? world.spine : [...world.nodes.keys()];
  for (const id of ids) {
    const node = world.nodes.get(id);
    if (!node) continue;
    minX = Math.min(minX, node.x, node.x1);
    maxX = Math.max(maxX, node.x, node.x1);
    minY = Math.min(minY, node.y - (lineOnly ? 150 : 0));
    maxY = Math.max(maxY, node.y + (lineOnly ? 150 : 0));
  }
  if (!Number.isFinite(minX)) return { minX: 0, maxX: 400, minY: -100, maxY: 100 };
  return { minX, maxX, minY, maxY };
}

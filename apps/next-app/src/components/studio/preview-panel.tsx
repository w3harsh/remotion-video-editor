"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  RenderPayload,
  RendererToParentMessage,
  RendererPlayStateMessage,
} from "@repo/runtime-protocol";
import type { VideoNode } from "@repo/video-runtime";
import { useProjectStore } from "@/store/studio/project-store";
import type { Shot } from "@/store/studio/types";

const RENDERER_URL_FALLBACK = "http://localhost:5000/embed";

type Orientation = "landscape" | "portrait";

const RATIOS: Record<Orientation, { w: number; h: number }> = {
  landscape: { w: 16, h: 9 },
  portrait: { w: 9, h: 16 },
};

function frameToTimecode(frame: number, fps: number): string {
  const totalSecs = Math.floor(frame / fps);
  const m = Math.floor(totalSecs / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSecs % 60).toString().padStart(2, "0");
  const f = (frame % fps).toString().padStart(2, "0");
  return `${m}:${s}:${f}`;
}

function buildPayload(
  shots: Shot[],
  fps: number,
  width: number,
  height: number,
): RenderPayload {
  const totalFrames =
    shots.reduce((a, s) => a + s.durationInFrames, 0) || fps * 5;

  if (shots.length === 0) {
    const spec: VideoNode = {
      type: "AbsoluteFill",
      props: { style: { background: "#0a0a0f" } },
    };
    return {
      kind: "video",
      mode: "spec",
      fps,
      durationInFrames: totalFrames,
      width,
      height,
      spec,
    };
  }

  const hasCode = shots.some((s) => s.payload.mode === "code");

  if (hasCode) {
    const shotBlocks = shots
      .map((s, i) => {
        if (s.payload.mode === "code") {
          return `
const _Shot${i} = (() => {
  const _m = { exports: {} };
  (function(exports, module) {
    ${s.payload.code}
  })(_m.exports, _m);
  return _m.exports.default ?? _m.exports;
})();`;
        }
        const specJson = JSON.stringify(s.payload.spec);
        return `\nconst _Shot${i} = () => renderVideoNode(${specJson});`;
      })
      .join("\n");

    const sequences = shots
      .map(
        (s, i) =>
          `<Sequence from={${s.startFrame}} durationInFrames={${s.durationInFrames}}><_Shot${i} /></Sequence>`,
      )
      .join("\n      ");

    const compositeCode = `
const { AbsoluteFill, Sequence } = Remotion;
${shotBlocks}

export default function Composition() {
  return (
    <AbsoluteFill>
      ${sequences}
    </AbsoluteFill>
  );
}`;
    return {
      kind: "video",
      mode: "code",
      fps,
      durationInFrames: totalFrames,
      width,
      height,
      code: compositeCode,
    };
  }

  const specChildren: VideoNode[] = shots.map((s) => ({
    type: "Sequence",
    props: { from: s.startFrame, durationInFrames: s.durationInFrames },
    children: [
      s.payload.mode === "spec" ? s.payload.spec : { type: "AbsoluteFill" },
    ],
  }));

  const spec: VideoNode = {
    type: "AbsoluteFill",
    props: { style: { background: "#000" } },
    children: specChildren,
  };

  return {
    kind: "video",
    mode: "spec",
    fps,
    durationInFrames: totalFrames,
    width,
    height,
    spec,
  };
}

export function PreviewPanel() {
  const [rendererUrl, setRendererUrl] = useState(RENDERER_URL_FALLBACK);
  const [orientation, setOrientation] = useState<Orientation>("landscape");

  useEffect(() => {
    setRendererUrl(
      process.env.NEXT_PUBLIC_RENDERER_URL ?? RENDERER_URL_FALLBACK,
    );
  }, []);

  const {
    project,
    selectedShotId,
    currentFrame,
    selectShot,
    setCurrentFrame,
    updateShot,
    requestFix,
  } = useProjectStore();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const parentOrigin = useRef<string | null>(null);

  const [rendererReady, setRendererReady] = useState(false);
  const [rendererError, setRendererError] = useState<string | null>(null);
  const [autoFixStatus, setAutoFixStatus] = useState<string | null>(null);
  const autoFixAttempts = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playStartRef = useRef<{ wallTime: number; frame: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const consoleOutputRef = useRef<string[]>([]);
  const [draggingShot, setDraggingShot] = useState<{
    id: string;
    edge: "left" | "right";
    startX: number;
    originalDuration: number;
  } | null>(null);

  const shots = project?.shots ?? [];
  const fps = project?.fps ?? 30;
  const width = project?.width ?? 1920;
  const height = project?.height ?? 1080;
  const totalFrames =
    shots.reduce((a, s) => a + s.durationInFrames, 0) || fps * 5;
  const totalSecs = totalFrames / fps;

  const ratio = RATIOS[orientation];
  const aspectRatio = `${ratio.w} / ${ratio.h}`;

  const targetOrigin = (() => {
    try {
      return new URL(rendererUrl).origin;
    } catch {
      return "*";
    }
  })();

  const sendToRenderer = useCallback(
    (msg: object) => {
      iframeRef.current?.contentWindow?.postMessage(msg, targetOrigin);
    },
    [targetOrigin],
  );

  const sendPayload = useCallback(
    (payload: RenderPayload) => {
      sendToRenderer({ type: "renderer:load", version: 1, payload });
    },
    [sendToRenderer],
  );

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== "object" || !("type" in e.data)) return;
      const msg = e.data as RendererToParentMessage | RendererPlayStateMessage;

      if (msg.type === "renderer:ready") {
        parentOrigin.current = e.origin;
        setRendererReady(true);
        setRendererError(null);
        if (project) {
          const pw =
            orientation === "landscape" ? project.width : project.height;
          const ph =
            orientation === "landscape" ? project.height : project.width;
          sendPayload(buildPayload(project.shots, project.fps, pw, ph));
        }
      }
      if (msg.type === "renderer:error") {
        const MAX_AUTO_FIX = 2;
        const consoleOutput = consoleOutputRef.current.join("\n") || undefined;
        consoleOutputRef.current = [];
        if (autoFixAttempts.current < MAX_AUTO_FIX) {
          autoFixAttempts.current += 1;
          setAutoFixStatus(
            `Auto-fixing error (attempt ${autoFixAttempts.current}/${MAX_AUTO_FIX})…`,
          );
          requestFix(selectedShotId, msg.message, consoleOutput);
        } else {
          autoFixAttempts.current = 0;
          setAutoFixStatus(null);
          setRendererError(msg.message);
        }
      }
      if (msg.type === "renderer:console") {
        const cm = msg as unknown as { messages: string[] };
        consoleOutputRef.current.push(...cm.messages);
      }
      if (msg.type === "renderer:frame") {
        setCurrentFrame(msg.frame);
        playStartRef.current = {
          wallTime: performance.now(),
          frame: msg.frame,
        };
      }
      if (msg.type === "renderer:playstate") {
        setIsPlaying(msg.playing);
        if (msg.playing) {
          playStartRef.current = { wallTime: performance.now(), frame: 0 };
        } else {
          playStartRef.current = null;
        }
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [project, sendPayload, setCurrentFrame, orientation]);

  useEffect(() => {
    if (!rendererReady || !project) return;
    const pw = orientation === "landscape" ? project.width : project.height;
    const ph = orientation === "landscape" ? project.height : project.width;
    sendPayload(buildPayload(project.shots, project.fps, pw, ph));
    setRendererError(null);
    setAutoFixStatus(null);
    autoFixAttempts.current = 0;
  }, [project, rendererReady, sendPayload, orientation]);

  function seekToFrame(frame: number) {
    const clamped = Math.max(0, Math.min(totalFrames - 1, frame));
    setCurrentFrame(clamped);
    sendToRenderer({ type: "renderer:pause", version: 1 });
    sendToRenderer({ type: "renderer:seek", version: 1, frame: clamped });
    setIsPlaying(false);
  }

  function togglePlay() {
    if (isPlaying) {
      sendToRenderer({ type: "renderer:pause", version: 1 });
    } else {
      sendToRenderer({ type: "renderer:play", version: 1 });
    }
  }

  function handleTimelineClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = timelineRef.current?.getBoundingClientRect();
    if (!rect) return;
    seekToFrame(
      Math.round(((e.clientX - rect.left) / rect.width) * totalFrames),
    );
  }

  function handleShotEdgeMouseDown(
    e: React.MouseEvent,
    shotId: string,
    edge: "left" | "right",
    originalDuration: number,
  ) {
    e.stopPropagation();
    setDraggingShot({ id: shotId, edge, startX: e.clientX, originalDuration });
  }

  useEffect(() => {
    if (!draggingShot) return;
    const timelineEl = timelineRef.current;
    if (!timelineEl) return;
    const framesPerPx = totalFrames / timelineEl.getBoundingClientRect().width;

    function onMouseMove(e: MouseEvent) {
      if (!draggingShot) return;
      const dx = e.clientX - draggingShot.startX;
      const delta = Math.round(dx * framesPerPx);
      const newDuration = Math.max(
        1,
        draggingShot.originalDuration +
          (draggingShot.edge === "right" ? delta : -delta),
      );
      updateShot(draggingShot.id, { durationInFrames: newDuration });
    }
    function onMouseUp() {
      setDraggingShot(null);
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [draggingShot, totalFrames, updateShot]);

  const playheadPct = totalFrames > 0 ? (currentFrame / totalFrames) * 100 : 0;

  const currentFrameRef = useRef(currentFrame);
  const setCurrentFrameRef = useRef(setCurrentFrame);
  const fpsRef = useRef(fps);
  const totalFramesRef = useRef(totalFrames);
  useEffect(() => {
    currentFrameRef.current = currentFrame;
  }, [currentFrame]);
  useEffect(() => {
    setCurrentFrameRef.current = setCurrentFrame;
  }, [setCurrentFrame]);
  useEffect(() => {
    fpsRef.current = fps;
  }, [fps]);
  useEffect(() => {
    totalFramesRef.current = totalFrames;
  }, [totalFrames]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }
    const startTime = performance.now();
    const startFrame = currentFrameRef.current;
    function tick() {
      const elapsed = (performance.now() - startTime) / 1000;
      const estimatedFrame = Math.round(startFrame + elapsed * fpsRef.current);
      const clamped = Math.min(estimatedFrame, totalFramesRef.current - 1);
      setCurrentFrameRef.current(clamped);
      if (clamped < totalFramesRef.current - 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying]);

  function buildSecondTicks() {
    const ticks: { sec: number; pct: number; label: boolean }[] = [];
    const minPixelsPerTick = 40;
    const timelineWidth =
      timelineRef.current?.getBoundingClientRect().width ?? 600;
    const pixelsPerSec = timelineWidth / totalSecs;

    let step = 1;
    const candidates = [1, 2, 5, 10, 15, 30, 60];
    for (const c of candidates) {
      if (pixelsPerSec * c >= minPixelsPerTick) {
        step = c;
        break;
      }
      step = c;
    }

    for (let s = 0; s <= Math.ceil(totalSecs); s += step) {
      if (s > totalSecs) break;
      ticks.push({ sec: s, pct: (s / totalSecs) * 100, label: true });
    }
    return ticks;
  }

  const ticks = buildSecondTicks();

  return (
    <section className="flex flex-col h-full bg-white dark:bg-black overflow-hidden">
      <div className="flex items-center justify-between px-3 py-[5px] bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-[7px] h-[7px] rounded-full shrink-0 ${rendererReady ? "bg-green-500 shadow-[0_0_6px_#22c55e]" : "bg-amber-500"}`}
          />
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
            {rendererReady ? "Renderer ready" : "Waiting for renderer…"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setOrientation("landscape")}
            title="Landscape 16:9"
            className={`flex items-center justify-center w-7 h-6 rounded transition-colors ${orientation === "landscape" ? "bg-neutral-900 dark:bg-white text-white dark:text-black" : "text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"}`}
          >
            <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
              <rect
                x="0.5"
                y="0.5"
                width="15"
                height="10"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.2"
                fill="none"
              />
            </svg>
          </button>
          <button
            onClick={() => setOrientation("portrait")}
            title="Portrait 9:16"
            className={`flex items-center justify-center w-7 h-6 rounded transition-colors ${orientation === "portrait" ? "bg-neutral-900 dark:bg-white text-white dark:text-black" : "text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"}`}
          >
            <svg width="11" height="16" viewBox="0 0 11 16" fill="none">
              <rect
                x="0.5"
                y="0.5"
                width="10"
                height="15"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.2"
                fill="none"
              />
            </svg>
          </button>
        </div>
      </div>

      <div
        ref={previewContainerRef}
        className="flex-1 flex items-center justify-center bg-black min-h-0 p-3 overflow-hidden"
      >
        <div
          className="relative w-full h-full"
          style={{
            maxWidth:
              orientation === "landscape"
                ? "100%"
                : "calc((100% - 24px) * 9/16 * 16/9)",
          }}
        >
          <div
            className="relative mx-auto overflow-hidden rounded-lg"
            style={{
              aspectRatio,
              maxHeight: "100%",
              maxWidth: "100%",
              width: orientation === "landscape" ? "100%" : "auto",
              height: orientation === "portrait" ? "100%" : "auto",
            }}
          >
            <iframe
              ref={iframeRef}
              src={rendererUrl}
              title="Video renderer"
              className="absolute inset-0 w-full h-full border-none block"
              sandbox="allow-scripts allow-same-origin"
            />
            {autoFixStatus && !rendererError && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3.5 py-2 bg-(--color-surface) border border-(--color-border) rounded-xl shadow-lg">
                <span className="w-1.5 h-1.5 rounded-full bg-(--color-warning) animate-pulse shrink-0" />
                <span className="text-[12px] text-(--color-muted) whitespace-nowrap">
                  {autoFixStatus}
                </span>
              </div>
            )}
            {rendererError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[rgba(0,0,0,0.85)] backdrop-blur-sm z-20 p-6">
                <div className="w-full max-w-sm bg-white dark:bg-neutral-900 border border-red-500 rounded-xl p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-red-500 shrink-0"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <span className="text-[13px] font-semibold text-red-500">
                      Renderer Error
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500 font-mono leading-relaxed bg-neutral-100 dark:bg-neutral-800 rounded-lg p-3 break-all">
                    {rendererError}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        autoFixAttempts.current = 0;
                        requestFix(selectedShotId, rendererError);
                        setRendererError(null);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-black text-[12px] font-semibold hover:opacity-85 transition-opacity duration-150"
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                      </svg>
                      Fix with AI
                    </button>
                    <button
                      onClick={() => {
                        setRendererError(null);
                        setAutoFixStatus(null);
                        autoFixAttempts.current = 0;
                      }}
                      className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500 text-[12px] hover:text-neutral-900 dark:hover:text-white transition-colors duration-150"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-3 py-[5px] bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800 border-b shrink-0">
        <span className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
          {frameToTimecode(currentFrame, fps)} /{" "}
          {frameToTimecode(totalFrames, fps)}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => seekToFrame(currentFrame - fps * 5)}
            title="Back 5s"
            className="w-7 h-7 flex items-center justify-center rounded text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11 17l-5-5 5-5" />
              <path d="M18 17l-5-5 5-5" />
            </svg>
          </button>
          <button
            onClick={togglePlay}
            title={isPlaying ? "Pause" : "Play"}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-black hover:opacity-85 transition-opacity"
          >
            {isPlaying ? (
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M6 4l14 8-14 8V4z" />
              </svg>
            )}
          </button>
          <button
            onClick={() => seekToFrame(currentFrame + fps * 5)}
            title="Forward 5s"
            className="w-7 h-7 flex items-center justify-center rounded text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M13 17l5-5-5-5" />
              <path d="M6 17l5-5-5-5" />
            </svg>
          </button>
        </div>
        <span className="text-[11px] text-neutral-400 dark:text-neutral-500 whitespace-nowrap text-right">
          {width}×{height} · {fps}fps ·{" "}
          {orientation === "landscape" ? "16:9" : "9:16"}
        </span>
      </div>

      <div className="flex flex-col bg-white dark:bg-neutral-900 shrink-0 px-2 pb-2 pt-1 gap-1">
        <div
          ref={timelineRef}
          className="relative h-5 cursor-pointer select-none"
          onClick={handleTimelineClick}
        >
          {ticks.map(({ sec, pct }) => (
            <div
              key={sec}
              className="absolute top-0 flex flex-col items-center"
              style={{ left: `${pct}%`, transform: "translateX(-50%)" }}
            >
              <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-500 leading-none whitespace-nowrap">
                {sec}s
              </span>
              <div className="w-px h-1.5 bg-neutral-200 dark:bg-neutral-800 mt-px" />
            </div>
          ))}
          <div
            className="absolute top-0 bottom-0 w-px bg-red-500/60 pointer-events-none"
            style={{ left: `${playheadPct}%` }}
          />
        </div>

        <div
          className="relative h-9 bg-neutral-100 dark:bg-neutral-800 rounded cursor-pointer overflow-hidden"
          onClick={handleTimelineClick}
        >
          {shots.map((shot: Shot) => {
            const left = (shot.startFrame / totalFrames) * 100;
            const w = (shot.durationInFrames / totalFrames) * 100;
            const isSelected = shot.id === selectedShotId;
            return (
              <div
                key={shot.id}
                className={`absolute top-[3px] h-[calc(100%-6px)] rounded flex items-center overflow-hidden min-w-[4px] transition-colors border ${
                  isSelected
                    ? "bg-white/50 border-white/80"
                    : "bg-white/20 border-white/35 hover:bg-white/35"
                }`}
                style={{ left: `${left}%`, width: `${w}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  selectShot(shot.id);
                  seekToFrame(shot.startFrame);
                }}
              >
                <div
                  className="w-[5px] h-full cursor-ew-resize shrink-0 bg-white/10 hover:bg-white/30 transition-colors"
                  onMouseDown={(e) =>
                    handleShotEdgeMouseDown(
                      e,
                      shot.id,
                      "left",
                      shot.durationInFrames,
                    )
                  }
                />
                <span className="text-[10px] text-white/85 whitespace-nowrap overflow-hidden text-ellipsis px-1.5 flex-1 pointer-events-none select-none">
                  {shot.label}
                </span>
                <div
                  className="w-[5px] h-full cursor-ew-resize shrink-0 bg-white/10 hover:bg-white/30 transition-colors"
                  onMouseDown={(e) =>
                    handleShotEdgeMouseDown(
                      e,
                      shot.id,
                      "right",
                      shot.durationInFrames,
                    )
                  }
                />
              </div>
            );
          })}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 pointer-events-none z-10 -translate-x-1/2 before:content-[''] before:absolute before:-top-px before:left-1/2 before:-translate-x-1/2 before:w-2 before:h-2 before:bg-red-500 before:rounded-full"
            style={{ left: `${playheadPct}%` }}
          />
        </div>
      </div>
    </section>
  );
}

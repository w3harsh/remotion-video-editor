"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { Card, Text } from "@repo/design-system";
import type {
  RenderPayload,
  ParentToRendererMessage,
  RendererToParentMessage,
} from "@repo/runtime-protocol";
import {
  UiRuntimeErrorBoundary,
  renderNode,
  validateUiSpec,
  compileUiCode,
  executeUiCode,
} from "@repo/ui-runtime";
import { DynamicComposition } from "@repo/video-runtime";

const allowedParents =
  process.env.NEXT_PUBLIC_ALLOWED_PARENTS?.split(",").map((item) =>
    item.trim(),
  ) ?? [];

export default function EmbedRuntime() {
  const [payload, setPayload] = useState<RenderPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const parentOriginRef = useRef<string | null>(null);
  const playerRef = useRef<PlayerRef>(null);

  const isOriginAllowed = useCallback((origin: string) => {
    if (!allowedParents.length) return true;
    return allowedParents.includes(origin);
  }, []);

  const postToParent = useCallback((message: RendererToParentMessage) => {
    const target = parentOriginRef.current ?? "*";
    window.parent?.postMessage(message, target);
  }, []);

  useEffect(() => {
    postToParent({
      type: "renderer:ready",
      version: 1,
      supportedKinds: ["ui", "video"],
    });
  }, [postToParent]);

  useEffect(() => {
    const handler = (event: MessageEvent<ParentToRendererMessage>) => {
      if (!isOriginAllowed(event.origin)) return;
      if (!event.data || typeof event.data !== "object") return;
      parentOriginRef.current = event.origin;

      const msg = event.data;

      if (msg.type === "renderer:load") {
        setError(null);
        setPayload(msg.payload);
        return;
      }

      const player = playerRef.current;
      if (!player) return;

      if (msg.type === "renderer:play") {
        player.play();
        postToParent({ type: "renderer:playstate", version: 1, playing: true });
      } else if (msg.type === "renderer:pause") {
        player.pause();
        postToParent({
          type: "renderer:playstate",
          version: 1,
          playing: false,
        });
      } else if (msg.type === "renderer:seek") {
        player.seekTo(msg.frame);
      }
    };

    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [isOriginAllowed, postToParent]);

  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const height = containerRef.current?.offsetHeight;
      if (!height) return;
      postToParent({ type: "renderer:resize", version: 1, height });
    });
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [postToParent]);

  const handleRuntimeError = useCallback(
    (message: string) => {
      setError(message);
      postToParent({
        type: "renderer:error",
        version: 1,
        message,
        recoverable: true,
      });
    },
    [postToParent],
  );

  useEffect(() => {
    const captured: string[] = [];
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      if (captured.length === 0) return;
      const batch = captured.splice(0);
      postToParent({ type: "renderer:console", version: 1, messages: batch });
    };

    const origError = console.error.bind(console);
    const origWarn = console.warn.bind(console);

    console.error = (...args: unknown[]) => {
      origError(...args);
      captured.push(args.map(String).join(" "));
      if (flushTimer) clearTimeout(flushTimer);
      flushTimer = setTimeout(flush, 300);
    };
    console.warn = (...args: unknown[]) => {
      origWarn(...args);
      captured.push(args.map(String).join(" "));
      if (flushTimer) clearTimeout(flushTimer);
      flushTimer = setTimeout(flush, 300);
    };

    return () => {
      console.error = origError;
      console.warn = origWarn;
      if (flushTimer) clearTimeout(flushTimer);
    };
  }, [postToParent]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrame = (e: { detail: { frame: number } }) => {
      postToParent({
        type: "renderer:frame",
        version: 1,
        frame: e.detail.frame,
      });
    };
    const onPlay = () => {
      postToParent({ type: "renderer:playstate", version: 1, playing: true });
    };
    const onPause = () => {
      postToParent({ type: "renderer:playstate", version: 1, playing: false });
    };

    player.addEventListener("frameupdate", onFrame);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    return () => {
      player.removeEventListener("frameupdate", onFrame);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
    };
  }, [postToParent, payload]);

  const content = useMemo(() => {
    if (!payload) return null;

    if (payload.kind === "ui") {
      try {
        const spec =
          payload.mode === "spec" ? validateUiSpec(payload.spec) : null;
        if (payload.mode === "code") {
          const compiled = compileUiCode(payload.code);
          const Component = executeUiCode(compiled);
          return (
            <UiRuntimeErrorBoundary
              onError={(err) => handleRuntimeError(err.message)}
            >
              <Component />
            </UiRuntimeErrorBoundary>
          );
        }
        return (
          <UiRuntimeErrorBoundary
            onError={(err) => handleRuntimeError(err.message)}
          >
            {renderNode(spec!)}
          </UiRuntimeErrorBoundary>
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to render ui runtime";
        handleRuntimeError(message);
        return null;
      }
    }

    if (payload.kind === "video") {
      return (
        <UiRuntimeErrorBoundary
          onError={(err) => handleRuntimeError(err.message)}
        >
          <Player
            ref={playerRef}
            component={DynamicComposition}
            inputProps={{ payload }}
            compositionWidth={payload.width}
            compositionHeight={payload.height}
            durationInFrames={payload.durationInFrames}
            fps={payload.fps}
            style={{ width: "100%", height: "100%" }}
          />
        </UiRuntimeErrorBoundary>
      );
    }

    return null;
  }, [payload, handleRuntimeError]);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {error ? (
        <Card title="Runtime error" subtitle="Propagated to parent">
          <Text value={error} />
        </Card>
      ) : null}
      {content}
    </div>
  );
}

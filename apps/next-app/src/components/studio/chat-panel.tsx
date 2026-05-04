"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useChat } from "@repo/ai/react";
import type { Message } from "@repo/ai/react";
import { fillMessageParts } from "@repo/ai/react";
import { useProjectStore } from "@/store/studio/project-store";
import { compileWithRetry } from "@/lib/studio/compile-with-retry";
import { useSpeechRecognition } from "@/hooks/studio/useSpeechRecognition";
import type { ShotPayload } from "@/store/studio/types";

type AssetOption = {
  id: string;
  name: string;
  type: string;
  url: string;
};

type ToolResult = {
  toolName: string;
  result: Record<string, unknown>;
};

function parseShotMention(text: string): string | undefined {
  const match = text.match(/@shot(\d+)/i);
  if (!match) return undefined;
  return match[0];
}

function findShotIdByMention(
  mention: string,
  shots: Array<{ id: string; label: string }>,
): string | undefined {
  const num = parseInt(mention.replace(/@shot/i, ""), 10);
  if (isNaN(num)) return undefined;
  return shots[num - 1]?.id;
}

function extractAssetMentions(text: string): string[] {
  const matches = text.match(/@([^\s@]+)/g) ?? [];
  return matches
    .map((m) => m.slice(1).toLowerCase())
    .filter((m) => !/^shot\d+$/i.test(m));
}

export function ChatPanel({
  projectId: projectIdProp,
  initialMessage,
}: {
  projectId?: string;
  initialMessage?: string;
}) {
  const {
    project,
    createShot,
    updateShot,
    deleteShot,
    reorderShots,
    setProjectMeta,
    selectShot,
    fixRequest,
    clearFixRequest,
  } = useProjectStore();

  const [retryStatus, setRetryStatus] = useState<string | null>(null);
  const [queuedMessage, setQueuedMessage] = useState<string | null>(null);
  const [initialMessages, setInitialMessages] = useState<Message[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const valueAtStartRef = useRef("");

  const [allAssets, setAllAssets] = useState<AssetOption[]>([]);
  const [assetSuggestions, setAssetSuggestions] = useState<AssetOption[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionedAssets, setMentionedAssets] = useState<AssetOption[]>([]);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const suggestionSelectedRef = useRef(false);

  const projectId = projectIdProp ?? project?.id ?? "default";

  useEffect(() => {
    fetch("/api/studio/assets")
      .then((r) => r.json())
      .then((data: AssetOption[]) => setAllAssets(data))
      .catch(() => {});
  }, [projectId]);

  useEffect(() => {
    function onAssetsChanged() {
      fetch("/api/studio/assets")
        .then((r) => r.json())
        .then((data: AssetOption[]) => setAllAssets(data))
        .catch(() => {});
    }
    window.addEventListener("assets:changed", onAssetsChanged);
    return () => window.removeEventListener("assets:changed", onAssetsChanged);
  }, []);

  const {
    isListening,
    isSupported,
    error: micError,
    startListening,
    stopListening,
  } = useSpeechRecognition();

  const inputRef2 = useRef("");

  const {
    messages,
    setMessages,
    input,
    setInput,
    handleSubmit,
    isLoading,
    stop,
  } = useChat({
    api: "/api/studio/chat",
    initialMessages,
    body: {
      projectId,
      projectContext: project
        ? {
            fps: project.fps,
            width: project.width,
            height: project.height,
            name: project.name,
            shots: project.shots.map((s: (typeof project.shots)[number]) => ({
              id: s.id,
              label: s.label,
              durationInFrames: s.durationInFrames,
              prompt: s.prompt,
              payloadMode: s.payload.mode,
              payloadCode:
                s.payload.mode === "code"
                  ? (s.payload as { mode: "code"; code: string }).code
                  : undefined,
              payloadSpec:
                s.payload.mode === "spec"
                  ? (s.payload as { mode: "spec"; spec: unknown }).spec
                  : undefined,
            })),
          }
        : null,
      targetShotId: inputRef2.current
        ? findShotIdByMention(
            parseShotMention(inputRef2.current) ?? "",
            project?.shots ?? [],
          )
        : undefined,
      mentionedAssets: mentionedAssets.map((a) => ({
        id: a.id,
        name: a.name,
        url: a.url,
        type: a.type,
      })),
    },
    onResponse: (response) => {
      console.log("[chat] response status:", response.status);
    },
    onFinish: (message) => {
      console.log("[chat] onFinish:", JSON.stringify(message, null, 2));
    },
    onError: (error) => {
      console.error("[chat] useChat error:", error);
    },
  });

  useEffect(() => {
    inputRef2.current = input;
  }, [input]);

  useEffect(() => {
    function onAssetRefer(e: Event) {
      const { name } = (e as CustomEvent<{ name: string }>).detail;
      setInput((prev) => {
        const trimmed = prev.trimEnd();
        return `${trimmed ? `${trimmed} ` : ""}@${name} `;
      });
      textareaRef.current?.focus();
    }
    window.addEventListener("asset:refer", onAssetRefer);
    return () => window.removeEventListener("asset:refer", onAssetRefer);
  }, [setInput]);

  useEffect(() => {
    if (!projectIdProp) {
      setMessagesLoaded(true);
      return;
    }
    fetch(`/api/studio/messages?projectId=${projectIdProp}`)
      .then((r) => r.json())
      .then((data: Array<{ id: string; role: string; content: string }>) => {
        const loaded: Message[] = data.map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
        }));
        setMessages(fillMessageParts(loaded));
        setMessagesLoaded(true);
      })
      .catch(() => setMessagesLoaded(true));
  }, [projectIdProp]);

  const initialMessageSent = useRef(false);
  useEffect(() => {
    if (initialMessage && !initialMessageSent.current && !isLoading) {
      initialMessageSent.current = true;
      setInput(initialMessage);
      setTimeout(() => {
        const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
        handleSubmit(fakeEvent as never);
      }, 0);
    }
  }, [initialMessage, isLoading, setInput, handleSubmit]);

  useEffect(() => {
    if (!fixRequest || isLoading) return;
    const shotLabel = fixRequest.shotId
      ? (project?.shots.find((s) => s.id === fixRequest.shotId)?.label ??
        fixRequest.shotId)
      : "the video";
    clearFixRequest();
    const consoleSection = fixRequest.consoleOutput
      ? `\n\n## Console Warnings/Errors\n${fixRequest.consoleOutput}`
      : "";
    const message = `The rendered shot "${shotLabel}" has errors. Fix ALL of them.\n\n## Runtime Error\n${fixRequest.error}${consoleSection}\n\n## Important\n- Do NOT rewrite the entire shot from scratch unless absolutely necessary\n- Fix ONLY what is broken\n- Common causes: missing key props on list items, layout issues with absolute positioning instead of flexbox, overlapping elements`;
    setInput(message);
    setTimeout(() => {
      const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
      handleSubmit(fakeEvent as never);
    }, 0);
  }, [fixRequest, isLoading, project, clearFixRequest, setInput, handleSubmit]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "24px";
    el.style.height = `${el.scrollHeight}px`;
    el.style.overflowY = el.scrollHeight > 120 ? "auto" : "hidden";
  }, [input]);

  useEffect(() => {
    if (!isLoading) {
      textareaRef.current?.focus();
    }
  }, [isLoading]);

  useEffect(() => {
    if (!isLoading && queuedMessage) {
      const msg = queuedMessage;
      setQueuedMessage(null);
      setInput(msg);
      setTimeout(() => {
        const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
        handleSubmit(fakeEvent as never);
      }, 0);
    }
  }, [isLoading, queuedMessage, setInput, handleSubmit]);

  const handleToolResult = useCallback(
    async (toolName: string, result: Record<string, unknown>) => {
      if (!project) return;

      if (toolName === "createShot") {
        const spec = result.spec as Record<string, unknown> | undefined;
        const payload: ShotPayload = spec
          ? { mode: "spec", spec: spec as never }
          : { mode: "code", code: "" };
        const shot = createShot({
          label: result.label as string,
          durationInFrames: result.durationInFrames as number,
          prompt: result.prompt as string,
          payload,
        });
        selectShot(shot.id);
        await fetch(`/api/studio/projects/${projectId}/shots`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: shot.id,
            label: shot.label,
            position: shot.position,
            startFrame: shot.startFrame,
            durationInFrames: shot.durationInFrames,
            fps: shot.fps,
            prompt: shot.prompt,
            payloadMode: payload.mode,
            payloadSpec: payload.mode === "spec" ? payload.spec : null,
            payloadCode: payload.mode === "code" ? payload.code : null,
            media: [],
          }),
        });
      } else if (toolName === "updateShot") {
        const shotId = result.shotId as string;
        const spec = result.spec as Record<string, unknown> | undefined;
        const update: Parameters<typeof updateShot>[1] = {};
        if (result.label) update.label = result.label as string;
        if (result.durationInFrames)
          update.durationInFrames = result.durationInFrames as number;
        if (result.prompt) update.prompt = result.prompt as string;
        if (spec) update.payload = { mode: "spec", spec: spec as never };
        updateShot(shotId, update);
        await fetch(`/api/studio/projects/${projectId}/shots/${shotId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(update.label ? { label: update.label } : {}),
            ...(update.durationInFrames
              ? { durationInFrames: update.durationInFrames }
              : {}),
            ...(update.prompt ? { prompt: update.prompt } : {}),
            ...(update.payload
              ? {
                  payloadMode: update.payload.mode,
                  payloadSpec:
                    update.payload.mode === "spec" ? update.payload.spec : null,
                  payloadCode:
                    update.payload.mode === "code" ? update.payload.code : null,
                }
              : {}),
          }),
        });
      } else if (toolName === "deleteShot") {
        const shotId = result.shotId as string;
        deleteShot(shotId);
        await fetch(`/api/studio/projects/${projectId}/shots/${shotId}`, {
          method: "DELETE",
        });
      } else if (toolName === "reorderShots") {
        const orderedIds = result.orderedIds as string[];
        reorderShots(orderedIds);
        await fetch(`/api/studio/projects/${projectId}/shots`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderedIds }),
        });
      } else if (toolName === "setProjectMeta") {
        setProjectMeta(
          result as Partial<{
            name: string;
            fps: number;
            width: number;
            height: number;
          }>,
        );
      } else if (toolName === "generateCode") {
        const shotId = result.shotId as string | undefined;
        const code = result.code as string;

        let current = code;
        setRetryStatus("Compiling code…");
        const compileResult = await compileWithRetry(
          code,
          async (attempt, error) => {
            setRetryStatus(`Fixing code (attempt ${attempt}/3)…`);
            const res = await fetch("/api/studio/fix-code", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: current, error, projectId }),
            });
            const data = (await res.json()) as { code?: string };
            const fixed = data.code ?? current;
            current = fixed;
            return fixed;
          },
        );
        setRetryStatus(null);

        if (compileResult.ok) {
          const payload: ShotPayload = { mode: "code", code: current };
          if (shotId) {
            updateShot(shotId, { payload });
            await fetch(`/api/studio/projects/${projectId}/shots/${shotId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                payloadMode: "code",
                payloadSpec: null,
                payloadCode: current,
              }),
            });
          } else {
            const shot = createShot({
              label: result.label as string,
              durationInFrames: result.durationInFrames as number,
              prompt: result.prompt as string,
              payload,
            });
            selectShot(shot.id);
            await fetch(`/api/studio/projects/${projectId}/shots`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: shot.id,
                label: shot.label,
                position: shot.position,
                startFrame: shot.startFrame,
                durationInFrames: shot.durationInFrames,
                fps: shot.fps,
                prompt: shot.prompt,
                payloadMode: "code",
                payloadSpec: null,
                payloadCode: current,
                media: [],
              }),
            });
          }
        } else {
          setRetryStatus(
            `Code error (${compileResult.category}): ${compileResult.error}`,
          );
        }
      }
    },
    [
      project,
      createShot,
      updateShot,
      deleteShot,
      reorderShots,
      setProjectMeta,
      selectShot,
      projectId,
    ],
  );

  const processedToolCallIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const msg of messages) {
      const invocations = (
        msg as {
          toolInvocations?: Array<{
            toolCallId: string;
            toolName: string;
            state: string;
            result?: Record<string, unknown>;
          }>;
        }
      ).toolInvocations;
      if (invocations) {
        for (const inv of invocations) {
          if (
            inv.state === "result" &&
            inv.result &&
            !processedToolCallIds.current.has(inv.toolCallId)
          ) {
            processedToolCallIds.current.add(inv.toolCallId);
            void handleToolResult(inv.toolName, inv.result);
          }
        }
      }
    }
  }, [messages, handleToolResult]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function selectAssetMention(asset: AssetOption) {
    suggestionSelectedRef.current = true;
    const val = input;
    const ta = textareaRef.current;
    const cursor = ta?.selectionStart ?? val.length;
    const textBefore = val.slice(0, cursor);
    const replaced = textBefore.replace(/@(\w*)$/, `@${asset.name} `);
    const newVal = replaced + val.slice(cursor);
    setInput(newVal);
    setMentionedAssets((prev) =>
      prev.find((a) => a.id === asset.id) ? prev : [...prev, asset],
    );
    setAssetSuggestions([]);
    setMentionQuery(null);
    setTimeout(() => {
      ta?.focus();
      const pos = replaced.length;
      ta?.setSelectionRange(pos, pos);
    }, 0);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (assetSuggestions.length > 0 && e.key === "Escape") {
      e.preventDefault();
      setAssetSuggestions([]);
      setMentionQuery(null);
      return;
    }
    if (assetSuggestions.length > 0 && e.key === "ArrowDown") {
      e.preventDefault();
      setSuggestionIndex((i) => (i + 1) % assetSuggestions.length);
      return;
    }
    if (assetSuggestions.length > 0 && e.key === "ArrowUp") {
      e.preventDefault();
      setSuggestionIndex(
        (i) => (i - 1 + assetSuggestions.length) % assetSuggestions.length,
      );
      return;
    }
    if (assetSuggestions.length > 0 && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const selected = assetSuggestions[suggestionIndex];
      if (selected) selectAssetMention(selected);
      return;
    }
    if (assetSuggestions.length > 0 && e.key === "Tab") {
      e.preventDefault();
      const selected = assetSuggestions[suggestionIndex];
      if (selected) selectAssetMention(selected);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!input.trim()) return;
      if (isListening) stopListening();
      if (isLoading) {
        setQueuedMessage(input);
        setInput("");
      } else {
        handleSubmit(e as never);
      }
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    if (isListening) stopListening();
    if (isLoading) {
      setQueuedMessage(input);
      setInput("");
    } else {
      handleSubmit(e as never);
    }
  }

  function handleStop(e: React.MouseEvent) {
    e.preventDefault();
    stop();
    textareaRef.current?.focus();
  }

  function handleMicClick(e: React.MouseEvent) {
    e.preventDefault();
    if (isListening) {
      stopListening();
    } else {
      valueAtStartRef.current = input;
      startListening((text) => {
        setInput(valueAtStartRef.current + text);
      });
    }
  }

  return (
    <aside className="flex flex-col h-full border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
      <div className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-2.5">
        {!messagesLoaded && (
          <div className="m-auto flex flex-col items-center gap-2 text-neutral-400">
            <div className="w-4 h-4 border-2 border-neutral-200 dark:border-neutral-700 border-t-neutral-400 rounded-full animate-spin" />
            <span className="text-[11px]">Loading messages…</span>
          </div>
        )}
        {messagesLoaded && messages.length === 0 && (
          <div className="m-auto text-center text-neutral-400 text-[13px] leading-relaxed">
            <p>Describe the video you want to create.</p>
            <p className="text-[11px] mt-1">
              Use @shot1, @shot2 to target specific shots.
            </p>
          </div>
        )}
        {messages
          .filter((msg: { id: string; role: string; content: string }) =>
            msg.content.trim(),
          )
          .map((msg: { id: string; role: string; content: string }) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[88%] px-3 py-2 rounded-[10px] text-[13px] leading-[1.55] whitespace-pre-wrap break-words ${
                  msg.role === "user"
                    ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-br-[3px]"
                    : "bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white rounded-bl-[3px]"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
        {isLoading && (
          <div className="flex flex-col items-start">
            <div className="bg-neutral-100 dark:bg-neutral-800 rounded-[10px] rounded-bl-[3px] flex gap-1 items-center px-3.5 py-3">
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        )}
        {retryStatus && (
          <div className="text-[11px] text-amber-600 dark:text-amber-400 px-2 py-1 bg-amber-50 dark:bg-amber-500/10 rounded mx-1">
            {retryStatus}
          </div>
        )}
        {queuedMessage && (
          <div className="text-[11px] text-blue-600 dark:text-blue-400 px-2 py-1 bg-blue-50 dark:bg-blue-500/10 rounded mx-1 flex items-center gap-1.5">
            <span className="shrink-0">Queued:</span>
            <span className="truncate opacity-80">
              &ldquo;
              {queuedMessage.length > 60
                ? queuedMessage.slice(0, 60) + "…"
                : queuedMessage}
              &rdquo;
            </span>
            <button
              type="button"
              onClick={() => setQueuedMessage(null)}
              className="ml-auto shrink-0 text-blue-400 hover:text-blue-600 dark:hover:text-blue-200 transition-colors duration-150"
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M1 1l8 8M9 1l-8 8" />
              </svg>
            </button>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        className="flex flex-col gap-0 px-3 py-2.5 border-t border-neutral-200 dark:border-neutral-800 shrink-0"
        onSubmit={onSubmit}
      >
        {assetSuggestions.length > 0 && (
          <div className="mb-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-[10px] overflow-hidden">
            {assetSuggestions.map((asset, idx) => (
              <button
                key={asset.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectAssetMention(asset);
                }}
                onMouseEnter={() => setSuggestionIndex(idx)}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-[12px] text-neutral-900 dark:text-white transition-colors duration-100 ${idx === suggestionIndex ? "bg-neutral-100 dark:bg-neutral-700" : "hover:bg-neutral-100 dark:hover:bg-neutral-700"}`}
              >
                <span className="truncate font-medium">{asset.name}</span>
                <span className="ml-auto text-[10px] text-neutral-400 uppercase tracking-wider shrink-0">
                  {asset.type}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-[12px] px-3 py-2 focus-within:border-neutral-400 dark:focus-within:border-neutral-500 transition-colors duration-150">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              const val = e.target.value;
              const cursor = e.target.selectionStart ?? val.length;
              const textBefore = val.slice(0, cursor);
              const mentionMatch = textBefore.match(/@(\w*)$/);
              if (mentionMatch) {
                const q = (mentionMatch[1] ?? "").toLowerCase();
                setMentionQuery(q);
                setSuggestionIndex(0);
                setAssetSuggestions(
                  allAssets
                    .filter((a) => a.name.toLowerCase().includes(q))
                    .slice(0, 6),
                );
              } else {
                setMentionQuery(null);
                setAssetSuggestions([]);
              }
            }}
            onKeyDown={onKeyDown}
            placeholder={isListening ? "Listening…" : "Describe your video…"}
            rows={1}
            disabled={false}
            className="flex-1 resize-none bg-transparent text-neutral-900 dark:text-white text-[13px] leading-[1.55] placeholder:text-neutral-400 outline-none min-h-[24px] max-h-[120px]"
            style={{ height: "24px", overflowY: "hidden" }}
          />
          <div className="flex items-center gap-1 shrink-0 pb-0.5">
            {isSupported && !isLoading && (
              <button
                type="button"
                onClick={handleMicClick}
                aria-label={
                  isListening ? "Stop listening" : "Start voice input"
                }
                title={micError ?? undefined}
                className={`flex items-center justify-center w-7 h-7 rounded-[7px] transition-colors duration-150 outline-none focus-visible:ring-1 focus-visible:ring-neutral-300 dark:focus-visible:ring-neutral-600 ${
                  isListening
                    ? "text-red-500 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20"
                    : "text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700"
                }`}
              >
                {isListening ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <rect x="5" y="5" width="14" height="14" rx="2" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" />
                    <line x1="8" y1="23" x2="16" y2="23" />
                  </svg>
                )}
              </button>
            )}
            {isLoading ? (
              <button
                type="button"
                onClick={handleStop}
                aria-label="Stop"
                className="flex items-center justify-center w-7 h-7 rounded-[7px] text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors duration-150 outline-none focus-visible:ring-1 focus-visible:ring-neutral-300 dark:focus-visible:ring-neutral-600"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <rect x="5" y="5" width="14" height="14" rx="2" />
                </svg>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send"
                className="flex items-center justify-center w-7 h-7 rounded-[7px] text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-150 outline-none focus-visible:ring-1 focus-visible:ring-neutral-300 dark:focus-visible:ring-neutral-600"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            )}
          </div>
        </div>
        <p className="text-[10px] text-neutral-400 mt-1.5 px-1">
          Enter to send · Shift+Enter for new line · @shot1 to target a shot ·
          @assetname to reference an asset
        </p>
      </form>
    </aside>
  );
}

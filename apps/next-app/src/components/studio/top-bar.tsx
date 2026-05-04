"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@repo/auth/client";
import { useProjectStore } from "@/store/studio/project-store";
import type { Project, Shot } from "@/store/studio/types";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  TooltipProvider,
} from "@repo/shared-ui";

const MODELS_BY_PROVIDER: Record<string, string[]> = {
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o3", "o4-mini"],
  anthropic: [
    "claude-opus-4-5",
    "claude-sonnet-4-5",
    "claude-haiku-4-5",
    "claude-3-7-sonnet-20250219",
    "claude-3-5-haiku-20241022",
  ],
  openrouter: [],
};

type Config = {
  provider: string;
  selectedModel: string;
};

export function ProfileDropdown() {
  const { data: session } = useSession();
  const userName = session?.user?.name ?? "";
  const userEmail = session?.user?.email ?? "";
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    const initial = stored === "light" ? "light" : "dark";
    setTheme(initial);
  }, []);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    document.documentElement.className = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 h-8 px-2 rounded-lg hover:bg-(--color-surface2) transition-colors"
      >
        <div className="w-6 h-6 rounded-full bg-(--color-surface2) border border-(--color-border) flex items-center justify-center shrink-0">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-(--color-muted)"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </div>
        <div className="flex flex-col items-start leading-none">
          <span className="text-[12px] font-medium text-(--color-text)">
            {userName}
          </span>
          <span className="text-[10px] text-(--color-muted)">{userEmail}</span>
        </div>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-(--color-muted) transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] w-52 bg-(--color-surface) border border-(--color-border) rounded-xl shadow-2xl z-50 overflow-hidden py-1">
          <div className="px-3 py-2.5 border-b border-(--color-border)">
            <p className="text-[12px] font-semibold text-(--color-text) truncate">
              {userName}
            </p>
            <p className="text-[11px] text-(--color-muted) truncate">
              {userEmail}
            </p>
          </div>
          <div className="py-1">
            <button className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-(--color-text) hover:bg-(--color-surface2) transition-colors">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-(--color-muted) shrink-0"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M20 21a8 8 0 1 0-16 0" />
              </svg>
              Account settings
            </button>
            <button
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-(--color-text) hover:bg-(--color-surface2) transition-colors"
            >
              {theme === "dark" ? (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-(--color-muted) shrink-0"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              ) : (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-(--color-muted) shrink-0"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
              Switch to {theme === "dark" ? "light" : "dark"} mode
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TopBar({
  onBack,
  projectId,
}: {
  onBack?: () => void;
  projectId?: string;
}) {
  const { project, setProjectMeta, undo, redo, history, future } =
    useProjectStore();
  const [config, setConfig] = useState<Config | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const [renderStatus, setRenderStatus] = useState<
    "idle" | "rendering" | "done" | "error"
  >("idle");
  const [renderUrl, setRenderUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/studio/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d && d.provider) setConfig(d as Config);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (project) setNameVal(project.name);
  }, [project?.name]);

  useEffect(() => {
    if (editingName && nameRef.current) nameRef.current.select();
  }, [editingName]);

  useEffect(() => {
    if (!projectId || renderStatus !== "rendering") return;
    const es = new EventSource(
      `/api/studio/render/status?projectId=${encodeURIComponent(projectId)}`,
    );
    es.onmessage = (e) => {
      const event = JSON.parse(e.data as string) as {
        type: string;
        downloadUrl?: string;
        error?: string;
      };
      if (event.type === "render:complete") {
        setRenderStatus("done");
        setRenderUrl(event.downloadUrl ?? null);
        window.dispatchEvent(new CustomEvent("assets:refresh"));
        es.close();
      } else if (event.type === "render:failed") {
        setRenderStatus("error");
        es.close();
      }
    };
    es.onerror = () => {
      setRenderStatus("error");
      es.close();
    };
    return () => es.close();
  }, [projectId, renderStatus]);

  async function handleRender(format: "mp4" | "webm" = "mp4") {
    if (!project?.shots.length) return;
    setRenderStatus("rendering");
    setRenderUrl(null);
    try {
      const res = await fetch("/api/studio/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fps: project.fps,
          width: project.width,
          height: project.height,
          shots: project.shots,
          format,
          projectId,
        }),
      });
      if (!res.ok) {
        setRenderStatus("error");
      }
    } catch {
      setRenderStatus("error");
    }
  }

  const syncShotsToDb = useCallback(
    async (restored: Project) => {
      if (!projectId) return;
      await Promise.all(
        restored.shots.map((s: Shot) =>
          fetch(`/api/studio/projects/${projectId}/shots/${s.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              label: s.label,
              durationInFrames: s.durationInFrames,
              prompt: s.prompt,
              payloadMode: s.payload.mode,
              payloadSpec:
                s.payload.mode === "spec"
                  ? (s.payload as { mode: "spec"; spec: unknown }).spec
                  : null,
              payloadCode:
                s.payload.mode === "code"
                  ? (s.payload as { mode: "code"; code: string }).code
                  : null,
            }),
          }),
        ),
      );
    },
    [projectId],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      if (e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        const restored = undo();
        if (restored) void syncShotsToDb(restored);
      }
      if ((e.key === "z" && e.shiftKey) || e.key === "y") {
        e.preventDefault();
        const restored = redo();
        if (restored) void syncShotsToDb(restored);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, projectId]);

  async function commitName() {
    const trimmed = nameVal.trim();
    if (trimmed) {
      setProjectMeta({ name: trimmed });
      if (project?.id) {
        await fetch(`/api/studio/projects/${project.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmed }),
        });
      }
    }
    setEditingName(false);
  }

  async function handleModelChange(model: string) {
    if (!config) return;
    const updated = { ...config, selectedModel: model };
    setConfig(updated);
    await fetch("/api/studio/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
  }

  const models = config ? (MODELS_BY_PROVIDER[config.provider] ?? []) : [];

  return (
    <TooltipProvider delayDuration={400}>
      <header className="flex items-center justify-between h-14 px-5 bg-(--color-surface) border-b border-(--color-border) shrink-0 gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center justify-center w-7 h-7 rounded-md text-(--color-muted) hover:text-(--color-text) hover:bg-(--color-surface2) transition-colors shrink-0"
              title="Back to projects"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path
                  d="M9 2L4 7l5 5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="w-[18px] h-[18px] rounded-[5px] bg-(--color-surface2) border border-(--color-border) flex items-center justify-center">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <rect
                  x="1"
                  y="1"
                  width="3.5"
                  height="3.5"
                  rx="0.8"
                  fill="currentColor"
                  fillOpacity="0.9"
                />
                <rect
                  x="5.5"
                  y="1"
                  width="3.5"
                  height="3.5"
                  rx="0.8"
                  fill="currentColor"
                  fillOpacity="0.5"
                />
                <rect
                  x="1"
                  y="5.5"
                  width="3.5"
                  height="3.5"
                  rx="0.8"
                  fill="currentColor"
                  fillOpacity="0.5"
                />
                <rect
                  x="5.5"
                  y="5.5"
                  width="3.5"
                  height="3.5"
                  rx="0.8"
                  fill="currentColor"
                  fillOpacity="0.9"
                />
              </svg>
            </div>
            <span className="text-[13px] font-bold text-(--color-text) tracking-tight select-none">
              Studio
            </span>
          </div>

          <Separator orientation="vertical" className="h-4" />

          {editingName ? (
            <input
              ref={nameRef}
              className="bg-(--color-surface2) border border-(--color-border) text-(--color-text) text-[13px] font-medium px-3 py-1.5 rounded-md outline-none focus:border-(--color-muted) min-w-[200px]"
              value={nameVal}
              onChange={(e) => setNameVal(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitName();
                if (e.key === "Escape") {
                  setNameVal(project?.name ?? "");
                  setEditingName(false);
                }
              }}
            />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="text-(--color-muted) text-[13px] font-medium hover:bg-(--color-surface2) hover:text-(--color-text) truncate max-w-[260px]"
              onClick={() => setEditingName(true)}
            >
              {project?.name ?? "Untitled Project"}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {config && models.length > 0 && (
            <Select
              value={config.selectedModel}
              onValueChange={handleModelChange}
            >
              <SelectTrigger className="h-8 text-[12px] w-auto min-w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {models.map((m) => (
                  <SelectItem key={m} value={m} className="text-[12px]">
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {config && models.length === 0 && (
            <span className="text-[12px] text-(--color-muted) px-2.5 py-1.5 bg-(--color-surface2) border border-(--color-border) rounded-md">
              {config.selectedModel}
            </span>
          )}

          <Separator orientation="vertical" className="h-4" />

          <div className="flex items-center gap-0.5">
            <button
              onClick={() => {
                const r = undo();
                if (r) void syncShotsToDb(r);
              }}
              disabled={history.length === 0}
              title="Undo (⌘Z)"
              className="w-7 h-7 flex items-center justify-center rounded-md text-(--color-muted) hover:text-(--color-text) hover:bg-(--color-surface2) transition-colors disabled:opacity-30 disabled:pointer-events-none"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 7v6h6" />
                <path d="M3 13C5 8.5 9 6 14 6a9 9 0 0 1 7 10.5" />
              </svg>
            </button>
            <button
              onClick={() => {
                const r = redo();
                if (r) void syncShotsToDb(r);
              }}
              disabled={future.length === 0}
              title="Redo (⌘⇧Z)"
              className="w-7 h-7 flex items-center justify-center rounded-md text-(--color-muted) hover:text-(--color-text) hover:bg-(--color-surface2) transition-colors disabled:opacity-30 disabled:pointer-events-none"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 7v6h-6" />
                <path d="M21 13c-2 4.5-6 7-11 6.5A9 9 0 0 1 3 9.5" />
              </svg>
            </button>
          </div>

          <Separator orientation="vertical" className="h-4" />

          {renderStatus === "done" && renderUrl && (
            <a
              href={renderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[12px] text-green-400 hover:underline truncate max-w-[140px]"
            >
              Download
            </a>
          )}
          {renderStatus === "done" && !renderUrl && (
            <span className="text-[12px] text-(--color-muted)">Queued</span>
          )}
          {renderStatus === "error" && (
            <span className="text-[12px] text-red-400">Render failed</span>
          )}

          <Button
            variant="outline"
            size="sm"
            className="text-[12px]"
            disabled={renderStatus === "rendering" || !project?.shots.length}
            onClick={() => void handleRender("mp4")}
          >
            {renderStatus === "rendering" ? "Rendering…" : "Export"}
          </Button>
          <Button
            size="sm"
            className="text-[12px]"
            disabled={renderStatus === "rendering" || !project?.shots.length}
            onClick={() => void handleRender("mp4")}
          >
            Render
          </Button>

          <Separator orientation="vertical" className="h-4" />

          <ProfileDropdown />
        </div>
      </header>
    </TooltipProvider>
  );
}

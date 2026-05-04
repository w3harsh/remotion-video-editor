"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useListProjects, useDeleteProject } from "../hooks/useProject";
import { ProfileDropdown } from "../components/top-bar";

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatRes(w: number, h: number) {
  if (w === 1920 && h === 1080) return "1080p";
  if (w === 1080 && h === 1920) return "9:16";
  return `${w}×${h}`;
}

const IconGrid = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
    <rect
      x="1"
      y="1"
      width="5"
      height="5"
      rx="1"
      fill="currentColor"
      fillOpacity="0.8"
    />
    <rect
      x="8"
      y="1"
      width="5"
      height="5"
      rx="1"
      fill="currentColor"
      fillOpacity="0.8"
    />
    <rect
      x="1"
      y="8"
      width="5"
      height="5"
      rx="1"
      fill="currentColor"
      fillOpacity="0.8"
    />
    <rect
      x="8"
      y="8"
      width="5"
      height="5"
      rx="1"
      fill="currentColor"
      fillOpacity="0.8"
    />
  </svg>
);

const IconList = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
    <rect
      x="1"
      y="2"
      width="12"
      height="2"
      rx="1"
      fill="currentColor"
      fillOpacity="0.8"
    />
    <rect
      x="1"
      y="6"
      width="12"
      height="2"
      rx="1"
      fill="currentColor"
      fillOpacity="0.8"
    />
    <rect
      x="1"
      y="10"
      width="12"
      height="2"
      rx="1"
      fill="currentColor"
      fillOpacity="0.8"
    />
  </svg>
);

export default function ProjectsPage() {
  const router = useRouter();
  const { projects, loading, refresh } = useListProjects();
  const { deleteProject, deletingId } = useDeleteProject();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  async function handleDelete(id: string) {
    await deleteProject(id, refresh);
    setConfirmDeleteId(null);
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-(--color-bg) text-(--color-text)">
      <header className="flex items-center justify-between px-8 h-14 border-b border-(--color-border) bg-(--color-surface) shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-[20px] h-[20px] rounded-[5px] bg-(--color-surface2) border border-(--color-border) flex items-center justify-center shrink-0">
            <svg width="11" height="11" viewBox="0 0 10 10" fill="none">
              <rect
                x="1"
                y="1"
                width="3.5"
                height="3.5"
                rx="0.8"
                fill="white"
                fillOpacity="0.9"
              />
              <rect
                x="5.5"
                y="1"
                width="3.5"
                height="3.5"
                rx="0.8"
                fill="white"
                fillOpacity="0.5"
              />
              <rect
                x="1"
                y="5.5"
                width="3.5"
                height="3.5"
                rx="0.8"
                fill="white"
                fillOpacity="0.5"
              />
              <rect
                x="5.5"
                y="5.5"
                width="3.5"
                height="3.5"
                rx="0.8"
                fill="white"
                fillOpacity="0.9"
              />
            </svg>
          </div>
          <span className="text-[14px] font-bold tracking-tight">Studio</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push("/project/~/create")}
            className="flex items-center gap-1.5 h-7 px-3 bg-(--color-accent) hover:bg-(--color-accent-hover) text-(--color-bg) text-[12px] font-semibold rounded-md transition-colors"
          >
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
              <path
                d="M6 1v10M1 6h10"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            New Project
          </button>
          <ProfileDropdown />
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-8 py-8">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <h1 className="text-[18px] font-bold">Projects</h1>
              <span className="text-[11px] text-(--color-muted) bg-(--color-surface) border border-(--color-border) px-2 py-0.5 rounded-full">
                {projects.length}
              </span>
            </div>
            <div className="flex items-center gap-1 bg-(--color-surface) border border-(--color-border) rounded-lg p-0.5">
              <button
                onClick={() => setViewMode("grid")}
                className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${viewMode === "grid" ? "bg-(--color-surface2) text-(--color-text)" : "text-(--color-muted) hover:text-(--color-text)"}`}
                title="Grid view"
              >
                <IconGrid />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`flex items-center justify-center w-7 h-7 rounded-md transition-colors ${viewMode === "list" ? "bg-(--color-surface2) text-(--color-text)" : "text-(--color-muted) hover:text-(--color-text)"}`}
                title="List view"
              >
                <IconList />
              </button>
            </div>
          </div>

          {loading ? (
            viewMode === "grid" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {[...Array(8)].map((_, i) => (
                  <div
                    key={i}
                    className="h-[110px] rounded-xl bg-(--color-surface) border border-(--color-border) animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {[...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="h-[52px] rounded-lg bg-(--color-surface) border border-(--color-border) animate-pulse"
                  />
                ))}
              </div>
            )
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <div className="w-12 h-12 rounded-2xl bg-(--color-surface) border border-(--color-border) flex items-center justify-center">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <rect
                    x="3"
                    y="3"
                    width="7"
                    height="7"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeOpacity="0.4"
                  />
                  <rect
                    x="14"
                    y="3"
                    width="7"
                    height="7"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeOpacity="0.4"
                  />
                  <rect
                    x="3"
                    y="14"
                    width="7"
                    height="7"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeOpacity="0.4"
                  />
                  <rect
                    x="14"
                    y="14"
                    width="7"
                    height="7"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeOpacity="0.4"
                  />
                </svg>
              </div>
              <div className="text-center">
                <p className="text-[14px] font-semibold text-(--color-text)">
                  No projects yet
                </p>
                <p className="text-[12px] text-(--color-muted) mt-1">
                  Create your first project to get started
                </p>
              </div>
              <button
                onClick={() => router.push("/project/~/create")}
                className="h-8 px-4 bg-(--color-accent) hover:bg-(--color-accent-hover) text-(--color-bg) text-[12px] font-semibold rounded-lg transition-colors"
              >
                Create Project
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="group relative flex flex-col bg-(--color-surface) border border-(--color-border) rounded-xl p-4 hover:border-white/30 transition-colors cursor-pointer"
                  onClick={() => router.push(`/project/${project.id}`)}
                >
                  <div className="flex items-start justify-between mb-2.5">
                    <div className="w-8 h-8 rounded-lg bg-(--color-surface2) border border-(--color-border) flex items-center justify-center shrink-0">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 18 18"
                        fill="none"
                      >
                        <rect
                          x="2"
                          y="2"
                          width="14"
                          height="14"
                          rx="2"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeOpacity="0.5"
                        />
                        <path
                          d="M7 9l2.5 2L13 7"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeOpacity="0.7"
                        />
                      </svg>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(project.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded-md text-(--color-muted) hover:text-(--color-danger) hover:bg-(--color-surface2) transition-all text-[12px]"
                      title="Delete project"
                    >
                      ✕
                    </button>
                  </div>
                  <p className="text-[12px] font-semibold text-(--color-text) truncate mb-0.5">
                    {project.name}
                  </p>
                  <p className="text-[10px] text-(--color-muted) mb-auto">
                    {formatRes(project.width, project.height)} · {project.fps}
                    fps
                  </p>
                  <p className="text-[10px] text-(--color-muted) mt-2 pt-2 border-t border-(--color-border)">
                    {formatDate(project.updatedAt)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="group flex items-center justify-between bg-(--color-surface) border border-(--color-border) rounded-lg px-4 py-3 hover:border-white/30 transition-colors cursor-pointer"
                  onClick={() => router.push(`/project/${project.id}`)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-md bg-(--color-surface2) border border-(--color-border) flex items-center justify-center shrink-0">
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 18 18"
                        fill="none"
                      >
                        <rect
                          x="2"
                          y="2"
                          width="14"
                          height="14"
                          rx="2"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeOpacity="0.5"
                        />
                        <path
                          d="M7 9l2.5 2L13 7"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeOpacity="0.7"
                        />
                      </svg>
                    </div>
                    <p className="text-[13px] font-medium text-(--color-text) truncate">
                      {project.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 ml-4">
                    <span className="text-[11px] text-(--color-muted) hidden sm:block">
                      {formatRes(project.width, project.height)} · {project.fps}
                      fps
                    </span>
                    <span className="text-[11px] text-(--color-muted)">
                      {formatDate(project.updatedAt)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(project.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded-md text-(--color-muted) hover:text-(--color-danger) hover:bg-(--color-surface2) transition-all text-[12px]"
                      title="Delete project"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {confirmDeleteId && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="bg-(--color-surface) border border-(--color-border) rounded-2xl p-6 w-full max-w-[360px] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[16px] font-bold mb-1">Delete Project?</h2>
            <p className="text-[12px] text-(--color-muted) mb-5">
              This action cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="h-8 px-3.5 rounded-lg text-[12px] text-(--color-muted) hover:text-(--color-text) hover:bg-(--color-surface2) transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(confirmDeleteId)}
                disabled={deletingId === confirmDeleteId}
                className="h-8 px-4 bg-(--color-danger) hover:bg-(--color-danger)/90 disabled:opacity-50 text-white text-[12px] font-semibold rounded-lg transition-colors"
              >
                {deletingId === confirmDeleteId ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

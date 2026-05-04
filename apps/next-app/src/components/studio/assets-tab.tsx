"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Input } from "@repo/shared-ui";
import { toast } from "sonner";

type Asset = {
  id: string;
  name: string;
  originalName: string;
  type: "image" | "video" | "audio";
  mimeType: string;
  url: string;
  size: number;
};

export function AssetsTab() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [draggingOver, setDraggingOver] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchAssets = useCallback(async (q?: string) => {
    const url = q
      ? `/api/studio/assets?q=${encodeURIComponent(q)}`
      : "/api/studio/assets";
    const res = await fetch(url);
    const data = (await res.json()) as Asset[];
    setAssets(data);
  }, []);

  useEffect(() => {
    fetchAssets().finally(() => setLoading(false));
  }, [fetchAssets]);

  useEffect(() => {
    const timer = setTimeout(() => fetchAssets(query || undefined), 200);
    return () => clearTimeout(timer);
  }, [query, fetchAssets]);

  useEffect(() => {
    const onRefresh = () => void fetchAssets(query || undefined);
    window.addEventListener("assets:refresh", onRefresh);
    return () => window.removeEventListener("assets:refresh", onRefresh);
  }, [fetchAssets, query]);

  async function uploadFile(file: File) {
    setUploading(true);
    const optimisticId = `uploading-${Date.now()}`;
    const optimistic: Asset = {
      id: optimisticId,
      name: file.name,
      originalName: file.name,
      type: file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("video/")
          ? "video"
          : "audio",
      mimeType: file.type,
      url: URL.createObjectURL(file),
      size: file.size,
    };
    setAssets((prev) => [optimistic, ...prev]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", file.name);
      const res = await fetch("/api/studio/assets/upload", {
        method: "POST",
        body: fd,
      });
      const created = (await res.json()) as Asset;
      setAssets((prev) =>
        prev.map((a) => (a.id === optimisticId ? created : a)),
      );
      window.dispatchEvent(new CustomEvent("assets:changed"));
    } catch (err) {
      setAssets((prev) => prev.filter((a) => a.id !== optimisticId));
      toast.error("Upload failed", { description: String(err) });
    } finally {
      setUploading(false);
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      await uploadFile(file);
    }
  }

  async function deleteAsset(id: string) {
    setDeletingIds((prev) => new Set(prev).add(id));
    const snapshot = assets;
    setAssets((prev) => prev.filter((a) => a.id !== id));
    try {
      await fetch(`/api/studio/assets/${id}`, { method: "DELETE" });
      window.dispatchEvent(new CustomEvent("assets:changed"));
    } catch (err) {
      setAssets(snapshot);
      toast.error("Delete failed", { description: String(err) });
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  function referAsset(name: string) {
    window.dispatchEvent(new CustomEvent("asset:refer", { detail: { name } }));
    toast.success(`@${name} added to chat`);
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 flex flex-col gap-2 shrink-0">
        <Input
          placeholder="Search assets…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="text-[12px] h-7"
        />
        <button
          type="button"
          className={`border-2 border-dashed rounded-lg p-3 text-center transition-colors cursor-pointer ${
            draggingOver
              ? "border-neutral-900 dark:border-white bg-neutral-50 dark:bg-white/5"
              : "border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500"
          }`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDraggingOver(true);
          }}
          onDragLeave={() => setDraggingOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingOver(false);
            handleFiles(e.dataTransfer.files);
          }}
        >
          <p className="text-[11px] text-neutral-400">
            {uploading ? "Uploading…" : "Drop files or click to upload"}
          </p>
          <p className="text-[10px] text-neutral-300 dark:text-neutral-600 mt-0.5">
            image · video · audio
          </p>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,audio/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {loading ? (
          <div className="flex flex-col gap-1.5">
            {(["a", "b", "c"] as const).map((k) => (
              <div
                key={k}
                className="h-[52px] rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse"
              />
            ))}
          </div>
        ) : assets.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 py-8 text-center">
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-neutral-300 dark:text-neutral-600"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18M9 21V9" />
            </svg>
            <p className="text-[11px] text-neutral-400">No assets yet</p>
            <p className="text-[10px] text-neutral-300 dark:text-neutral-600">
              Upload images, videos, or audio above
            </p>
          </div>
        ) : (
          <div className="grid gap-1.5 min-w-0">
            {assets.map((asset) => {
              const isDeleting = deletingIds.has(asset.id);
              const isOptimistic = asset.id.startsWith("uploading-");
              return (
                <div
                  key={asset.id}
                  className={`flex items-center gap-2 p-2 rounded-lg border group transition-all duration-150 min-w-0 w-full ${
                    isDeleting
                      ? "opacity-40 pointer-events-none bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700"
                      : isOptimistic
                        ? "opacity-60 bg-neutral-50 dark:bg-neutral-800 border-dashed border-neutral-200 dark:border-neutral-700"
                        : "bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500"
                  }`}
                >
                  <div className="w-9 h-9 rounded-md overflow-hidden bg-neutral-100 dark:bg-neutral-700 shrink-0 flex items-center justify-center">
                    {asset.type === "image" ? (
                      <img
                        src={asset.url}
                        alt={asset.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <svg
                        aria-hidden="true"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-neutral-400"
                      >
                        {asset.type === "video" ? (
                          <>
                            <rect x="2" y="3" width="20" height="14" rx="2" />
                            <path d="m10 8 6 4-6 4V8Z" />
                          </>
                        ) : (
                          <>
                            <path d="M9 18V5l12-2v13" />
                            <circle cx="6" cy="18" r="3" />
                            <circle cx="18" cy="16" r="3" />
                          </>
                        )}
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-medium text-neutral-900 dark:text-white truncate">
                      {asset.name}
                    </p>
                    <p className="text-[10px] text-neutral-400">
                      {isDeleting
                        ? "Deleting…"
                        : isOptimistic
                          ? "Uploading…"
                          : formatSize(asset.size)}
                    </p>
                  </div>
                  {!isOptimistic && !isDeleting && (
                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => referAsset(asset.name)}
                        title="Refer in chat"
                        className="w-6 h-6 flex items-center justify-center rounded text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                      >
                        <svg
                          aria-hidden="true"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAsset(asset.id)}
                        title="Delete"
                        className="w-6 h-6 flex items-center justify-center rounded text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                      >
                        <svg
                          aria-hidden="true"
                          width="12"
                          height="12"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M2 4h12M5.333 4V2.667a.667.667 0 0 1 .667-.667h4a.667.667 0 0 1 .667.667V4M6.667 7.333v4M9.333 7.333v4M3.333 4l.667 9.333a.667.667 0 0 0 .667.667h6.666a.667.667 0 0 0 .667-.667L12.667 4" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

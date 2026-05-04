"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  useOnboarding,
  type UploadedAsset,
  type OnboardingMessage,
} from "../../../../hooks/useOnboarding";

function IconUpload() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 16V8M8 12l4-4 4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 16.5C3 18.43 4.57 20 6.5 20h11c1.93 0 3.5-1.57 3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconX() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <path
        d="M2 2l8 8M10 2L2 10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconArrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path
        d="M3 7h8M7 3l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CreateProjectPage() {
  const {
    step,
    messages,
    isLoading,
    uploadedAssets,
    isRedirecting,
    sendFirstMessage,
    uploadAsset,
    removeAsset,
    finish,
  } = useOnboarding();

  const [input, setInput] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasReplied = messages.length > 1;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading) {
        void sendFirstMessage(input.trim());
        setInput("");
      }
    }
  }

  function handleSend() {
    if (input.trim() && !isLoading) {
      void sendFirstMessage(input.trim());
      setInput("");
    }
  }

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      setUploading(true);
      try {
        for (const file of Array.from(files)) {
          await uploadAsset(file);
        }
      } finally {
        setUploading(false);
      }
    },
    [uploadAsset],
  );

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length) {
      void handleFiles(e.dataTransfer.files);
    }
  }

  if (step === 2) {
    return (
      <div className="h-screen flex flex-col bg-(--color-bg) text-(--color-text)">
        <div className="flex items-center justify-between px-8 h-14 border-b border-(--color-border) bg-(--color-surface) shrink-0">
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
          <div className="flex items-center gap-2 text-[12px] text-(--color-muted)">
            <span className="w-5 h-5 rounded-full bg-(--color-surface2) border border-(--color-border) flex items-center justify-center text-[10px] text-(--color-text) font-semibold">
              1
            </span>
            <span>Describe</span>
            <span className="mx-1 opacity-30">›</span>
            <span className="w-5 h-5 rounded-full bg-(--color-accent) flex items-center justify-center text-[10px] text-black font-semibold">
              2
            </span>
            <span className="text-(--color-text) font-medium">Assets</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-6 py-10">
          <div className="w-full max-w-xl">
            <h2 className="text-[22px] font-bold tracking-tight mb-1.5">
              Add assets
            </h2>
            <p className="text-[13px] text-(--color-muted) mb-6">
              Upload images, logos, or videos to use in your video. You can
              always add more later.
            </p>

            <div
              className={`relative border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center gap-3 transition-colors cursor-pointer mb-5 ${
                isDragging
                  ? "border-(--color-accent) bg-(--color-surface2)"
                  : "border-(--color-border) hover:border-white/25 bg-(--color-surface)"
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="text-(--color-muted)">
                <IconUpload />
              </div>
              <div className="text-center">
                <p className="text-[13px] font-medium text-(--color-text)">
                  {uploading
                    ? "Uploading…"
                    : "Drop files here or click to browse"}
                </p>
                <p className="text-[11px] text-(--color-muted) mt-0.5">
                  Images, videos, audio
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                className="hidden"
                onChange={(e) =>
                  e.target.files && void handleFiles(e.target.files)
                }
              />
            </div>

            {uploadedAssets.length > 0 && (
              <div className="flex flex-col gap-1.5 mb-6">
                {uploadedAssets.map((asset: UploadedAsset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between bg-(--color-surface) border border-(--color-border) rounded-lg px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-md bg-(--color-surface2) border border-(--color-border) flex items-center justify-center shrink-0 text-[10px] text-(--color-muted) font-medium uppercase">
                        {asset.type.slice(0, 3)}
                      </div>
                      <p className="text-[12px] font-medium text-(--color-text) truncate">
                        {asset.name}
                      </p>
                    </div>
                    <button
                      onClick={() => removeAsset(asset.id)}
                      className="w-6 h-6 flex items-center justify-center rounded-md text-(--color-muted) hover:text-(--color-danger) hover:bg-(--color-surface2) transition-colors shrink-0"
                    >
                      <IconX />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={finish}
                disabled={isRedirecting}
                className="text-[12px] text-(--color-muted) hover:text-(--color-text) transition-colors"
              >
                Skip for now
              </button>
              <button
                onClick={finish}
                disabled={isRedirecting}
                className="flex items-center gap-2 h-9 px-5 bg-(--color-accent) hover:bg-(--color-accent-hover) disabled:opacity-60 text-black text-[13px] font-semibold rounded-xl transition-colors"
              >
                {isRedirecting ? "Opening…" : "Open Project"}
                {!isRedirecting && <IconArrow />}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-(--color-bg) text-(--color-text)">
      <div className="flex items-center justify-between px-8 h-14 border-b border-(--color-border) bg-(--color-surface) shrink-0">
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
        <div className="flex items-center gap-2 text-[12px] text-(--color-muted)">
          <span className="w-5 h-5 rounded-full bg-(--color-accent) flex items-center justify-center text-[10px] text-black font-semibold">
            1
          </span>
          <span className="text-(--color-text) font-medium">Describe</span>
          <span className="mx-1 opacity-30">›</span>
          <span className="w-5 h-5 rounded-full bg-(--color-surface2) border border-(--color-border) flex items-center justify-center text-[10px] text-(--color-muted) font-semibold">
            2
          </span>
          <span>Assets</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center overflow-hidden">
        <div className="w-full max-w-xl flex-1 overflow-y-auto px-4 py-8 flex flex-col gap-3">
          {messages.map((msg: OnboardingMessage) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[88%] px-4 py-3 rounded-2xl text-[14px] leading-[1.6] whitespace-pre-wrap break-words ${
                  msg.role === "user"
                    ? "bg-(--color-accent) text-black rounded-br-[6px]"
                    : "bg-(--color-surface) border border-(--color-border) text-(--color-text) rounded-bl-[6px]"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex flex-col items-start">
              <div className="bg-(--color-surface) border border-(--color-border) rounded-2xl rounded-bl-[6px] flex gap-1 items-center px-4 py-3">
                <span className="loading-dots flex gap-1 items-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-(--color-muted) animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-(--color-muted) animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-(--color-muted) animate-bounce [animation-delay:300ms]" />
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="w-full max-w-xl px-4 pb-6 shrink-0">
          {hasReplied && !isLoading && (
            <div className="flex justify-end mb-3">
              <button
                onClick={finish}
                className="flex items-center gap-2 h-8 px-4 bg-(--color-surface) border border-(--color-border) hover:border-white/25 text-(--color-text) text-[12px] font-medium rounded-xl transition-colors"
              >
                Continue
                <IconArrow />
              </button>
            </div>
          )}

          <div className="flex flex-col gap-2 bg-(--color-surface) border border-(--color-border) rounded-2xl p-3 shadow-lg">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Tell me about your video…"
              rows={3}
              disabled={isLoading}
              className="w-full resize-none bg-transparent text-[14px] text-(--color-text) placeholder:text-(--color-muted) outline-none leading-[1.6]"
            />
            <div className="flex justify-end">
              <button
                onClick={handleSend}
                disabled={isLoading || !input.trim()}
                className="flex items-center gap-1.5 h-7 px-3.5 bg-(--color-accent) hover:bg-(--color-accent-hover) disabled:opacity-40 text-black text-[12px] font-semibold rounded-xl transition-colors"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

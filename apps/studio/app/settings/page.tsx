"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Input,
  Select,
  SelectContent,  
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/shared-ui";

type Provider = "openai" | "anthropic" | "openrouter";

const MODELS: Record<Provider, string[]> = {
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o1", "o1-mini"],
  anthropic: [
    "claude-3-5-sonnet-20241022",
    "claude-3-5-haiku-20241022",
    "claude-3-opus-20240229",
    "claude-3-haiku-20240307",
  ],
  openrouter: [
    "openai/gpt-4o",
    "anthropic/claude-3.5-sonnet",
    "google/gemini-pro-1.5",
    "meta-llama/llama-3.1-70b-instruct",
    "mistralai/mixtral-8x7b-instruct",
  ],
};

export default function SettingsPage() {
  const router = useRouter();
  const [provider, setProvider] = useState<Provider>("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(MODELS.anthropic[0]!);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data?.provider) setProvider(data.provider as Provider);
        if (data?.selectedModel) setModel(data.selectedModel as string);
        if (data?.apiKey) setApiKey(data.apiKey as string);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleProviderChange = (p: Provider) => {
    setProvider(p);
    setModel(MODELS[p][0]!);
  };

  const handleSave = async () => {
    setSaving(true);
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, apiKey, selectedModel: model }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-(--color-bg) p-6">
        <div className="text-(--color-muted) text-sm">Loading…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-(--color-bg) p-6">
      <div className="w-full max-w-[520px] bg-(--color-surface) border border-(--color-border) rounded-2xl p-8 grid gap-7">
        <div className="grid gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-(--color-muted) text-[13px] w-fit px-0 hover:text-(--color-text) hover:bg-transparent"
            onClick={() => router.push("/")}
          >
            ← Back to Studio
          </Button>
          <h1 className="text-[22px] font-bold text-(--color-text) mt-2">
            AI Settings
          </h1>
          <p className="text-sm text-(--color-muted) leading-relaxed">
            Configure your AI provider to start generating videos.
          </p>
        </div>

        <div className="grid gap-2">
          <label className="text-[13px] font-semibold text-(--color-text) tracking-wide">
            Provider
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["openai", "anthropic", "openrouter"] as Provider[]).map((p) => (
              <button
                key={p}
                className={`bg-(--color-surface2) border rounded-[10px] p-3 grid gap-1 text-left transition-colors ${
                  provider === p
                    ? "border-(--color-accent) bg-[rgba(108,99,255,0.12)]"
                    : "border-(--color-border) hover:border-white/16"
                }`}
                onClick={() => handleProviderChange(p)}
              >
                <span className="text-[13px] font-semibold text-(--color-text)">
                  {p === "openai"
                    ? "OpenAI"
                    : p === "anthropic"
                      ? "Anthropic"
                      : "OpenRouter"}
                </span>
                <span className="text-[11px] text-(--color-muted)">
                  {p === "openai"
                    ? "GPT-4o, o1"
                    : p === "anthropic"
                      ? "Claude 3.5 Sonnet"
                      : "100+ models"}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2">
          <label className="text-[13px] font-semibold text-(--color-text) tracking-wide">
            Model
          </label>
          <Select value={model} onValueChange={setModel}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODELS[provider].map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <label className="text-[13px] font-semibold text-(--color-text) tracking-wide">
            API Key
          </label>
          <Input
            type="password"
            placeholder={
              provider === "openai"
                ? "sk-..."
                : provider === "anthropic"
                  ? "sk-ant-..."
                  : "sk-or-..."
            }
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="py-2.5"
          />
          <p className="text-xs text-(--color-muted)">
            Your key is stored locally in the database and never shared.
          </p>
        </div>

        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={saving || !apiKey}
            className="px-6"
          >
            {saving ? "Saving…" : saved ? "Saved!" : "Save Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}

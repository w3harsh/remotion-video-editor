"use client";

import { useState, useEffect, useRef } from "react";
import {
  Button,
  Input,
  Textarea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/shared-ui";

type Provider = "openai" | "anthropic" | "openrouter";

const MODELS: Record<Provider, string[]> = {
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o3", "o4-mini"],
  anthropic: [
    "claude-opus-4-5",
    "claude-sonnet-4-5",
    "claude-haiku-4-5",
    "claude-3-7-sonnet-20250219",
    "claude-3-5-haiku-20241022",
  ],
  openrouter: [
    "openai/gpt-4o",
    "anthropic/claude-3.5-sonnet",
    "google/gemini-pro-1.5",
    "meta-llama/llama-3.1-70b-instruct",
    "mistralai/mixtral-8x7b-instruct",
  ],
};

export function SettingsTab() {
  const [provider, setProvider] = useState<Provider>("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(MODELS.anthropic[0]!);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/studio/settings").then((r) => r.json()),
      fetch("/api/studio/studio-settings").then((r) => r.json()),
    ])
      .then(([aiCfg, allSettings]) => {
        if (aiCfg?.provider) setProvider(aiCfg.provider as Provider);
        if (aiCfg?.selectedModel) setModel(aiCfg.selectedModel as string);
        if (aiCfg?.apiKey) setApiKey(aiCfg.apiKey as string);
        if (allSettings?.ai_system_prompt)
          setSystemPrompt(allSettings.ai_system_prompt as string);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function handleProviderChange(p: Provider) {
    setProvider(p);
    setModel(MODELS[p][0]!);
  }

  async function handleSave() {
    setSaving(true);
    await Promise.all([
      fetch("/api/studio/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey, selectedModel: model }),
      }),
      fetch("/api/studio/studio-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "ai_system_prompt", value: systemPrompt }),
      }),
    ]);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-20 text-neutral-400 text-[12px]">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 p-3 overflow-y-auto">
      <div className="grid gap-1.5">
        <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          Provider
        </p>
        <div className="grid grid-cols-1 gap-1.5">
          {(["openai", "anthropic", "openrouter"] as Provider[]).map((p) => (
            <button
              key={p}
              className={`bg-neutral-50 dark:bg-neutral-800 border rounded-[8px] px-3 py-2 flex items-center gap-2 text-left transition-colors ${
                provider === p
                  ? "border-neutral-900 dark:border-white"
                  : "border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500"
              }`}
              onClick={() => handleProviderChange(p)}
            >
              <span className="text-[12px] font-semibold text-neutral-900 dark:text-white flex-1">
                {p === "openai"
                  ? "OpenAI"
                  : p === "anthropic"
                    ? "Anthropic"
                    : "OpenRouter"}
              </span>
              <span className="text-[10px] text-neutral-400">
                {p === "openai"
                  ? "GPT-4o"
                  : p === "anthropic"
                    ? "Claude"
                    : "100+ models"}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-1.5">
        <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          Model
        </p>
        <Select value={model} onValueChange={setModel}>
          <SelectTrigger className="w-full text-[12px] h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODELS[provider].map((m) => (
              <SelectItem key={m} value={m} className="text-[12px]">
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          API Key
        </p>
        <Input
          type="password"
          placeholder={
            provider === "openai"
              ? "sk-…"
              : provider === "anthropic"
                ? "sk-ant-…"
                : "sk-or-…"
          }
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          className="text-[12px] h-8"
        />
      </div>

      <div className="grid gap-1.5">
        <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          System Prompt
        </p>
        <Textarea
          placeholder="Optional extra instructions for the AI…"
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          className="text-[12px] resize-none min-h-[80px]"
        />
      </div>

      <Button
        onClick={handleSave}
        disabled={saving || !apiKey}
        size="sm"
        className="text-[12px]"
      >
        {saving ? "Saving…" : saved ? "Saved!" : "Save Settings"}
      </Button>
    </div>
  );
}

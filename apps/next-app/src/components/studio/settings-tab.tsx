"use client";

import { useState, useEffect } from "react";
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

type Provider = "openai" | "anthropic" | "openrouter" | "aistack";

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
  aistack: [
    "coding-plus",
    "coding-lite",
    "coding-ultra",
    "coding-pro",
    "gpt-4o",
    "gpt-4o-mini",
    "oc-zen/claude-sonnet-4-6",
  ],
};

type ProviderConfig = {
  apiKey: string;
  selectedModel: string;
};

type AIConfig = {
  activeProvider: Provider;
  providers: Partial<Record<Provider, ProviderConfig>>;
};

const ALL_PROVIDERS: Provider[] = [
  "openai",
  "anthropic",
  "openrouter",
  "aistack",
];

const PROVIDER_LABELS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  openrouter: "OpenRouter",
  aistack: "AI Stack",
};

export function SettingsTab() {
  const [activeProvider, setActiveProvider] = useState<Provider>("anthropic");
  const [providerConfigs, setProviderConfigs] = useState<
    Partial<Record<Provider, ProviderConfig>>
  >({});
  const [systemPrompt, setSystemPrompt] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/studio/settings").then((r) => r.json()),
      fetch("/api/studio/studio-settings").then((r) => r.json()),
    ])
      .then(
        ([aiCfg, allSettings]: [
          AIConfig | null,
          Record<string, string> | null,
        ]) => {
          if (aiCfg) {
            if (aiCfg.activeProvider)
              setActiveProvider(aiCfg.activeProvider as Provider);
            if (aiCfg.providers) {
              setProviderConfigs(
                aiCfg.providers as Partial<Record<Provider, ProviderConfig>>,
              );
            } else if ((aiCfg as unknown as { apiKey?: string }).apiKey) {
              const legacy = aiCfg as unknown as {
                provider: Provider;
                apiKey: string;
                selectedModel: string;
              };
              setProviderConfigs({
                [legacy.provider]: {
                  apiKey: legacy.apiKey,
                  selectedModel: legacy.selectedModel,
                },
              });
              setActiveProvider(legacy.provider);
            }
          }
          if (allSettings?.ai_system_prompt)
            setSystemPrompt(allSettings.ai_system_prompt);
        },
      )
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currentConfig = providerConfigs[activeProvider] ?? {
    apiKey: "",
    selectedModel: MODELS[activeProvider][0] ?? "",
  };

  function updateCurrentProvider(patch: Partial<ProviderConfig>) {
    setProviderConfigs((prev) => ({
      ...prev,
      [activeProvider]: { ...currentConfig, ...patch },
    }));
  }

  function handleProviderSwitch(p: Provider) {
    setActiveProvider(p);
    setShowKey(false);
  }

  async function handleSave() {
    setSaving(true);
    const config: AIConfig = { activeProvider, providers: providerConfigs };
    await Promise.all([
      fetch("/api/studio/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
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
        <Select
          value={activeProvider}
          onValueChange={(v) => handleProviderSwitch(v as Provider)}
        >
          <SelectTrigger className="w-full text-[12px] h-8">
            <SelectValue>
              <span className="flex items-center gap-2">
                {PROVIDER_LABELS[activeProvider]}
                {providerConfigs[activeProvider]?.apiKey && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 font-medium">
                    key set
                  </span>
                )}
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 font-medium">
                  active
                </span>
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {ALL_PROVIDERS.map((p) => {
              const hasKey = !!providerConfigs[p]?.apiKey;
              const isActive = p === activeProvider;
              return (
                <SelectItem key={p} value={p} className="text-[12px]">
                  <span className="flex items-center gap-2">
                    {PROVIDER_LABELS[p]}
                    {hasKey && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 font-medium">
                        key set
                      </span>
                    )}
                    {isActive && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 font-medium">
                        active
                      </span>
                    )}
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          Model{" "}
          <span className="normal-case font-normal">
            ({PROVIDER_LABELS[activeProvider]})
          </span>
        </p>
        <Select
          value={currentConfig.selectedModel || MODELS[activeProvider][0]}
          onValueChange={(v) => updateCurrentProvider({ selectedModel: v })}
        >
          <SelectTrigger className="w-full text-[12px] h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODELS[activeProvider].map((m) => (
              <SelectItem key={m} value={m} className="text-[12px]">
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-1.5">
        <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
          API Key{" "}
          <span className="normal-case font-normal">
            ({PROVIDER_LABELS[activeProvider]})
          </span>
        </p>
        <div className="relative">
          <Input
            type={showKey ? "text" : "password"}
            placeholder={
              activeProvider === "openai"
                ? "sk-…"
                : activeProvider === "anthropic"
                  ? "sk-ant-…"
                  : activeProvider === "openrouter"
                    ? "sk-or-…"
                    : "sk-…"
            }
            value={currentConfig.apiKey}
            onChange={(e) => updateCurrentProvider({ apiKey: e.target.value })}
            className="text-[12px] h-8 pr-8"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
          >
            {showKey ? (
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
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
        disabled={saving || !currentConfig.apiKey}
        size="sm"
        className="text-[12px]"
      >
        {saving ? "Saving…" : saved ? "Saved!" : "Save Settings"}
      </Button>
    </div>
  );
}

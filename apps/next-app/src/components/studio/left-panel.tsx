"use client";

import { useState } from "react";
import { AssetsTab } from "./assets-tab";
import { SettingsTab } from "./settings-tab";

type Tab = "assets" | "settings";

export function LeftPanel() {
  const [tab, setTab] = useState<Tab>("assets");

  return (
    <aside className="flex flex-col h-full bg-white dark:bg-neutral-900 border-r border-neutral-200 dark:border-neutral-800 overflow-hidden">
      <div className="flex shrink-0 border-b border-neutral-200 dark:border-neutral-800">
        {(["assets", "settings"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
              tab === t
                ? "text-neutral-900 dark:text-white border-b-2 border-neutral-900 dark:border-white -mb-px"
                : "text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            {t === "assets" ? "Assets" : "Settings"}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-hidden">
        {tab === "assets" ? <AssetsTab /> : <SettingsTab />}
      </div>
    </aside>
  );
}

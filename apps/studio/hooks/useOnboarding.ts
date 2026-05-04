"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";

export type OnboardingMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export type UploadedAsset = {
  id: string;
  name: string;
  url: string;
  type: string;
};

export function useOnboarding() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [messages, setMessages] = useState<OnboardingMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [uploadedAssets, setUploadedAssets] = useState<UploadedAsset[]>([]);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const sendFirstMessage = useCallback(async (content: string) => {
    setMessages([{ id: crypto.randomUUID(), role: "user", content }]);
    setIsLoading(true);

    const fakeResponse =
      "Got it! I'm analysing your idea and setting up the initial scenes. This will only take a moment…";

    await new Promise((r) => setTimeout(r, 900));

    const aiMsgId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: aiMsgId, role: "assistant", content: "" },
    ]);
    setIsLoading(false);

    await new Promise<void>((resolve) => {
      let i = 0;
      const tick = setInterval(() => {
        i++;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId ? { ...m, content: fakeResponse.slice(0, i) } : m,
          ),
        );
        if (i >= fakeResponse.length) {
          clearInterval(tick);
          resolve();
        }
      }, 18);
    });

    const stepTimer = setTimeout(() => {
      setStep(2);
    }, 3200);

    try {
      const projectRes = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Untitled Project" }),
      });
      if (!projectRes.ok) throw new Error(await projectRes.text());
      const project = (await projectRes.json()) as { id: string };
      setProjectId(project.id);

      void fetch(`/api/projects/${project.id}/system-prompt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: content }),
      });

      void fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          messages: [{ role: "user", content }],
          projectContext: {
            fps: 60,
            width: 1920,
            height: 1080,
            name: "Untitled Project",
            shots: [],
          },
        }),
      });
    } catch {
      clearTimeout(stepTimer);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content:
            "Something went wrong. Please check your AI settings and try again.",
        },
      ]);
    }
  }, []);

  const uploadAsset = useCallback(async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("name", file.name);
    const res = await fetch("/api/assets/upload", {
      method: "POST",
      body: formData,
    });
    if (!res.ok) throw new Error(await res.text());
    const asset = (await res.json()) as UploadedAsset;
    setUploadedAssets((prev) => [...prev, asset]);
    return asset;
  }, []);

  const removeAsset = useCallback((id: string) => {
    setUploadedAssets((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const finish = useCallback(() => {
    if (!projectId) return;
    setIsRedirecting(true);
    router.push(`/project/${projectId}`);
  }, [router, projectId]);

  return {
    step,
    messages,
    isLoading,
    projectId,
    uploadedAssets,
    isRedirecting,
    sendFirstMessage,
    uploadAsset,
    removeAsset,
    finish,
  };
}

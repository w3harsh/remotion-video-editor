"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useProjectStore } from "@/store/studio/project-store";
import { TopBar } from "@/components/studio/top-bar";
import { LeftPanel } from "@/components/studio/left-panel";
import { ChatPanel } from "@/components/studio/chat-panel";
import { PreviewPanel } from "@/components/studio/preview-panel";

interface ProjectMeta {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
}

export default function StudioPage() {
  const params = useParams<{ workspaceSlug: string; projectSlug: string }>();
  const router = useRouter();
  const { setProject } = useProjectStore();
  const [projectMeta, setProjectMeta] = useState<ProjectMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const setProjectRef = useRef(setProject);
  setProjectRef.current = setProject;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/studio/projects/by-slug?workspaceSlug=${params.workspaceSlug}&projectSlug=${params.projectSlug}`)
      .then((r) => r.json())
      .then(async (meta: ProjectMeta) => {
        if (cancelled) return;
        setProjectMeta(meta);
        const shotsRes = await fetch(`/api/studio/projects/${meta.id}/shots`);
        const dbShots: Array<{
          id: string;
          label: string;
          position: number;
          startFrame: number;
          durationInFrames: number;
          fps: number;
          prompt: string;
          payloadMode: "spec" | "code";
          payloadSpec: unknown;
          payloadCode: string | null;
          media: unknown;
        }> = await shotsRes.json();
        if (cancelled) return;
        let cursor = 0;
        const shots = dbShots.map((s) => {
          const sf = cursor;
          cursor += s.durationInFrames;
          return {
            id: s.id,
            label: s.label,
            position: s.position,
            startFrame: sf,
            durationInFrames: s.durationInFrames,
            fps: s.fps,
            prompt: s.prompt,
            payload:
              s.payloadMode === "code"
                ? ({ mode: "code", code: s.payloadCode ?? "" } as const)
                : ({ mode: "spec", spec: s.payloadSpec as never } as const),
            media: Array.isArray(s.media) ? (s.media as never) : [],
          };
        });
        setProjectRef.current({ id: meta.id, name: meta.name, fps: meta.fps, width: meta.width, height: meta.height, shots });
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [params.workspaceSlug, params.projectSlug]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground text-sm">Loading project…</p>
      </div>
    );
  }

  if (!projectMeta) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground text-sm">Project not found.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-(--color-bg)">
      <TopBar
        onBack={() => router.push(`/dashboard/${params.workspaceSlug}/${params.projectSlug}`)}
        projectId={projectMeta.id}
      />
      <div
        className="grid flex-1 overflow-hidden"
        style={{ gridTemplateColumns: "240px 1fr 320px" }}
      >
        <LeftPanel />
        <PreviewPanel />
        <ChatPanel projectId={projectMeta.id} />
      </div>
    </div>
  );
}

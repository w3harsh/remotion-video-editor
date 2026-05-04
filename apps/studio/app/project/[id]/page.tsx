"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useProjectStore } from "../../../store/project-store";
import { useGetProjectDetails } from "../../../hooks/useProject";
import { TopBar } from "../../../components/top-bar";
import { LeftPanel } from "../../../components/left-panel";
import { ChatPanel } from "../../../components/chat-panel";
import { PreviewPanel } from "../../../components/preview-panel";

export default function StudioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { project, setProject } = useProjectStore();
  const { project: dbProject, loading } = useGetProjectDetails(params.id);

  useEffect(() => {
    if (!dbProject) return;
    if (project && project.id === dbProject.id) return;
    fetch(`/api/projects/${dbProject.id}/shots`)
      .then((r) => r.json())
      .then(
        (
          dbShots: Array<{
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
          }>,
        ) => {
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
                  : ({
                      mode: "spec",
                      spec: s.payloadSpec as never,
                    } as const),
              media: Array.isArray(s.media) ? (s.media as never) : [],
            };
          });
          setProject({
            id: dbProject.id,
            name: dbProject.name,
            fps: dbProject.fps,
            width: dbProject.width,
            height: dbProject.height,
            shots,
          });
        },
      )
      .catch(() => {
        setProject({
          id: dbProject.id,
          name: dbProject.name,
          fps: dbProject.fps,
          width: dbProject.width,
          height: dbProject.height,
          shots: [],
        });
      });
  }, [dbProject]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-(--color-bg)">
        <p className="text-(--color-muted) text-sm">Loading project…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-(--color-bg)">
      <TopBar onBack={() => router.push("/")} projectId={params.id} />
      <div
        className="grid flex-1 overflow-hidden"
        style={{ gridTemplateColumns: "240px 1fr 320px" }}
      >
        <LeftPanel />
        <PreviewPanel />
        <ChatPanel projectId={params.id} />
      </div>
    </div>
  );
}

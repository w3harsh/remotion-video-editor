import type { VideoNode } from "@repo/video-runtime";

export type ShotPayload =
  | { mode: "spec"; spec: VideoNode }
  | { mode: "code"; code: string };

export type MediaAsset = {
  id: string;
  kind: "video" | "image" | "audio";
  url: string;
  name: string;
  trimStart?: number;
  trimEnd?: number;
};

export type Shot = {
  id: string;
  label: string;
  position: number;
  startFrame: number;
  durationInFrames: number;
  fps: number;
  prompt: string;
  payload: ShotPayload;
  media: MediaAsset[];
};

export type Project = {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  shots: Shot[];
};

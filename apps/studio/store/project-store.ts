"use client";

import { create } from "zustand";
import { nanoid } from "nanoid";
import type { Project, Shot, ShotPayload, MediaAsset } from "./types";

const MAX_HISTORY = 50;

function computeStartFrames(shots: Shot[]): Shot[] {
  let cursor = 0;
  return shots.map((s) => {
    const updated = { ...s, startFrame: cursor };
    cursor += s.durationInFrames;
    return updated;
  });
}

function makeDefaultProject(): Project {
  return {
    id: nanoid(),
    name: "Untitled Project",
    fps: 60,
    width: 1920,
    height: 1080,
    shots: [],
  };
}

type ProjectStore = {
  project: Project | null;
  selectedShotId: string | null;
  currentFrame: number;
  rendererError: { shotId: string | null; message: string } | null;
  fixRequest: {
    shotId: string | null;
    error: string;
    consoleOutput?: string;
  } | null;
  history: Project[];
  future: Project[];

  initProject: () => void;
  setProject: (p: Project) => void;
  setProjectMeta: (
    meta: Partial<Pick<Project, "name" | "fps" | "width" | "height">>,
  ) => void;

  createShot: (params: {
    label: string;
    durationInFrames: number;
    prompt: string;
    payload: ShotPayload;
  }) => Shot;
  updateShot: (
    shotId: string,
    data: Partial<
      Pick<Shot, "label" | "durationInFrames" | "prompt" | "payload" | "media">
    >,
  ) => void;
  deleteShot: (shotId: string) => void;
  reorderShots: (orderedIds: string[]) => void;
  addMedia: (shotId: string, asset: MediaAsset) => void;
  removeMedia: (shotId: string, assetId: string) => void;

  selectShot: (id: string | null) => void;
  setCurrentFrame: (frame: number) => void;
  setRendererError: (
    err: { shotId: string | null; message: string } | null,
  ) => void;
  requestFix: (
    shotId: string | null,
    error: string,
    consoleOutput?: string,
  ) => void;
  clearFixRequest: () => void;

  undo: () => Project | null;
  redo: () => Project | null;
  pushHistory: () => void;
};

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: null,
  selectedShotId: null,
  currentFrame: 0,
  rendererError: null,
  fixRequest: null,
  history: [],
  future: [],

  pushHistory: () => {
    const { project, history } = get();
    if (!project) return;
    const snapshot = JSON.parse(JSON.stringify(project)) as Project;
    const next = [...history, snapshot];
    if (next.length > MAX_HISTORY) next.shift();
    set({ history: next, future: [] });
  },

  undo: () => {
    const { project, history, future } = get();
    if (history.length === 0 || !project) return null;
    const prev = history[history.length - 1]!;
    const snapshot = JSON.parse(JSON.stringify(project)) as Project;
    set({
      project: prev,
      history: history.slice(0, -1),
      future: [snapshot, ...future].slice(0, MAX_HISTORY),
    });
    return prev;
  },

  redo: () => {
    const { project, history, future } = get();
    if (future.length === 0 || !project) return null;
    const next = future[0]!;
    const snapshot = JSON.parse(JSON.stringify(project)) as Project;
    set({
      project: next,
      history: [...history, snapshot].slice(-MAX_HISTORY),
      future: future.slice(1),
    });
    return next;
  },

  initProject: () => {
    if (!get().project) {
      set({ project: makeDefaultProject() });
    }
  },

  setProject: (p) => set({ project: p }),

  setProjectMeta: (meta) => {
    const { project } = get();
    if (!project) return;
    set({ project: { ...project, ...meta } });
  },

  createShot: (params) => {
    const { project } = get();
    if (!project) throw new Error("No project");
    get().pushHistory();
    const shot: Shot = {
      id: nanoid(),
      label: params.label,
      position: project.shots.length,
      startFrame: 0,
      durationInFrames: params.durationInFrames,
      fps: project.fps,
      prompt: params.prompt,
      payload: params.payload,
      media: [],
    };
    const shots = computeStartFrames([...project.shots, shot]);
    set({ project: { ...project, shots } });
    return shot;
  },

  updateShot: (shotId, data) => {
    const { project } = get();
    if (!project) return;
    get().pushHistory();
    const shots = computeStartFrames(
      project.shots.map((s) => (s.id === shotId ? { ...s, ...data } : s)),
    );
    set({ project: { ...project, shots } });
  },

  deleteShot: (shotId) => {
    const { project } = get();
    if (!project) return;
    get().pushHistory();
    const shots = computeStartFrames(
      project.shots.filter((s) => s.id !== shotId),
    );
    set({ project: { ...project, shots } });
  },

  reorderShots: (orderedIds) => {
    const { project } = get();
    if (!project) return;
    get().pushHistory();
    const map = new Map(project.shots.map((s) => [s.id, s]));
    const reordered = orderedIds.map((id, i) => ({
      ...map.get(id)!,
      position: i,
    }));
    const shots = computeStartFrames(reordered);
    set({ project: { ...project, shots } });
  },

  addMedia: (shotId, asset) => {
    const { project } = get();
    if (!project) return;
    const shots = project.shots.map((s) =>
      s.id === shotId ? { ...s, media: [...s.media, asset] } : s,
    );
    set({ project: { ...project, shots } });
  },

  removeMedia: (shotId, assetId) => {
    const { project } = get();
    if (!project) return;
    const shots = project.shots.map((s) =>
      s.id === shotId
        ? { ...s, media: s.media.filter((m) => m.id !== assetId) }
        : s,
    );
    set({ project: { ...project, shots } });
  },

  selectShot: (id) => set({ selectedShotId: id }),
  setCurrentFrame: (frame) => set({ currentFrame: frame }),
  setRendererError: (err) => set({ rendererError: err }),
  requestFix: (shotId, error, consoleOutput) =>
    set({ fixRequest: { shotId, error, consoleOutput } }),
  clearFixRequest: () => set({ fixRequest: null }),
}));

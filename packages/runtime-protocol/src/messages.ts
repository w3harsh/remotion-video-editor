export type RendererReadyMessage = {
  type: "renderer:ready";
  version: 1;
  supportedKinds: Array<"ui" | "video">;
};

export type RendererResizeMessage = {
  type: "renderer:resize";
  version: 1;
  height: number;
};

export type RendererErrorMessage = {
  type: "renderer:error";
  version: 1;
  message: string;
  recoverable?: boolean;
};

export type RendererFrameMessage = {
  type: "renderer:frame";
  version: 1;
  frame: number;
};

export type RendererPlayStateMessage = {
  type: "renderer:playstate";
  version: 1;
  playing: boolean;
};

export type RenderPayload =
  | {
      kind: "ui";
      mode: "spec";
      spec: unknown;
      metadata?: Record<string, unknown>;
    }
  | {
      kind: "ui";
      mode: "code";
      code: string;
      metadata?: Record<string, unknown>;
    }
  | {
      kind: "video";
      mode: "spec";
      fps: number;
      durationInFrames: number;
      width: number;
      height: number;
      spec: unknown;
      metadata?: Record<string, unknown>;
    }
  | {
      kind: "video";
      mode: "code";
      fps: number;
      durationInFrames: number;
      width: number;
      height: number;
      code: string;
      metadata?: Record<string, unknown>;
    };

export type RendererLoadMessage = {
  type: "renderer:load";
  version: 1;
  payload: RenderPayload;
};

export type RendererPlayMessage = {
  type: "renderer:play";
  version: 1;
};

export type RendererPauseMessage = {
  type: "renderer:pause";
  version: 1;
};

export type RendererSeekMessage = {
  type: "renderer:seek";
  version: 1;
  frame: number;
};

export type ParentToRendererMessage =
  | RendererLoadMessage
  | RendererPlayMessage
  | RendererPauseMessage
  | RendererSeekMessage;

export type RendererConsoleMessage = {
  type: "renderer:console";
  version: 1;
  messages: string[];
};

export type RendererToParentMessage =
  | RendererReadyMessage
  | RendererResizeMessage
  | RendererErrorMessage
  | RendererFrameMessage
  | RendererPlayStateMessage
  | RendererConsoleMessage;

export type AssetReference = {
  id: string;
  kind: "image" | "audio" | "video" | "font" | "json";
  url: string;
};

export type RenderJob = {
  jobId: string;
  projectId?: string;
  webhookUrl?: string;
  payload: Extract<RenderPayload, { kind: "video" }>;
  output: {
    format: "mp4" | "webm" | "png-sequence";
  };
};

export type RenderWebhookPayload =
  | {
      jobId: string;
      projectId?: string;
      status: "completed";
      outputUrl: string;
      fileSizeBytes?: number;
    }
  | {
      jobId: string;
      projectId?: string;
      status: "failed";
      error: string;
    };

export type RenderEvent =
  | {
      type: "render:complete";
      jobId: string;
      projectId?: string;
      assetId: string;
      downloadUrl: string;
    }
  | {
      type: "render:failed";
      jobId: string;
      projectId?: string;
      error: string;
    };

type Listener = (event: RenderEvent) => void;

const listeners = new Set<Listener>();

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function broadcast(event: RenderEvent): void {
  for (const fn of listeners) {
    try {
      fn(event);
    } catch {}
  }
}

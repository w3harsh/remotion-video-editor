"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";

export type ProjectRecord = {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  createdAt: string;
  updatedAt: string;
};

export function useListProjects() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/projects");
      if (!res.ok) throw new Error(await res.text());
      const data = (await res.json()) as ProjectRecord[];
      setProjects(data.reverse());
    } catch (err) {
      toast.error("Failed to load projects", { description: String(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { projects, loading, refresh };
}

export function useCreateProject() {
  const [creating, setCreating] = useState(false);

  const createProject = useCallback(
    async (name?: string): Promise<ProjectRecord | null> => {
      try {
        setCreating(true);
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        if (!res.ok) throw new Error(await res.text());
        const project = (await res.json()) as ProjectRecord;
        toast.success("Project created");
        return project;
      } catch (err) {
        toast.error("Failed to create project", { description: String(err) });
        return null;
      } finally {
        setCreating(false);
      }
    },
    [],
  );

  return { createProject, creating };
}

export function useDeleteProject() {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const deleteProject = useCallback(
    async (id: string, onSuccess?: () => void): Promise<void> => {
      try {
        setDeletingId(id);
        const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error(await res.text());
        toast.success("Project deleted");
        onSuccess?.();
      } catch (err) {
        toast.error("Failed to delete project", { description: String(err) });
      } finally {
        setDeletingId(null);
      }
    },
    [],
  );

  return { deleteProject, deletingId };
}

export function useGetProjectDetails(id: string | null) {
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/projects/${id}`);
      if (!res.ok) throw new Error(await res.text());
      setProject((await res.json()) as ProjectRecord);
    } catch (err) {
      toast.error("Failed to load project", { description: String(err) });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { project, loading, refresh };
}

export function useUpdateProject() {
  const updateProject = useCallback(
    async (
      id: string,
      data: Partial<Pick<ProjectRecord, "name" | "fps" | "width" | "height">>,
    ): Promise<ProjectRecord | null> => {
      try {
        const res = await fetch(`/api/projects/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(await res.text());
        return (await res.json()) as ProjectRecord;
      } catch (err) {
        toast.error("Failed to update project", { description: String(err) });
        return null;
      }
    },
    [],
  );

  return { updateProject };
}

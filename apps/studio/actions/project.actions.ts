"use server";

import {
  createStudioProject,
  getStudioProject,
  updateStudioProject,
  deleteStudioProject,
  listStudioProjects,
} from "@repo/database";
import { nanoid } from "nanoid";

export type ProjectRecord = {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  createdAt: string;
  updatedAt: string;
};

export async function createProjectAction(
  name?: string,
): Promise<ProjectRecord> {
  const project = await createStudioProject({
    id: nanoid(),
    name: name?.trim() || "Untitled Project",
    fps: 60,
    width: 1920,
    height: 1080,
  });
  return project as unknown as ProjectRecord;
}

export async function getProjectAction(
  id: string,
): Promise<ProjectRecord | null> {
  return (await getStudioProject(id)) as unknown as ProjectRecord | null;
}

export async function listProjectsAction(): Promise<ProjectRecord[]> {
  return (await listStudioProjects()) as unknown as ProjectRecord[];
}

export async function updateProjectAction(
  id: string,
  data: Partial<Pick<ProjectRecord, "name" | "fps" | "width" | "height">>,
): Promise<ProjectRecord | null> {
  return (await updateStudioProject(id, data)) as unknown as ProjectRecord | null;
}

export async function deleteProjectAction(id: string): Promise<void> {
  await deleteStudioProject(id);
}

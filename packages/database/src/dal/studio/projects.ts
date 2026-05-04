import { eq } from "drizzle-orm";
import { db } from "../../client";
import { studioProjects, type NewStudioProject } from "../../schema-studio";

export async function getStudioProject(id: string) {
  const result = await db().select().from(studioProjects).where(eq(studioProjects.id, id));
  return result[0] ?? null;
}

export async function listStudioProjects() {
  return db().select().from(studioProjects).orderBy(studioProjects.updatedAt);
}

export async function createStudioProject(data: NewStudioProject) {
  const result = await db().insert(studioProjects).values(data).returning();
  return result[0] ?? null;
}

export async function updateStudioProject(
  id: string,
  data: Partial<Omit<NewStudioProject, "id" | "createdAt">>,
) {
  const result = await db()
    .update(studioProjects)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(studioProjects.id, id))
    .returning();
  return result[0] ?? null;
}

export async function deleteStudioProject(id: string) {
  await db().delete(studioProjects).where(eq(studioProjects.id, id));
}

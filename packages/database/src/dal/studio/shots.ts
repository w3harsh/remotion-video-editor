import { eq, asc } from "drizzle-orm";
import { db } from "../../client";
import { shots, type NewShot } from "../../schema-studio";

export async function getShot(id: string) {
  const result = await db().select().from(shots).where(eq(shots.id, id));
  return result[0] ?? null;
}

export async function listShots(projectId: string) {
  return db()
    .select()
    .from(shots)
    .where(eq(shots.projectId, projectId))
    .orderBy(asc(shots.position));
}

export async function createShot(data: NewShot) {
  const result = await db().insert(shots).values(data).returning();
  return result[0] ?? null;
}

export async function updateShot(
  id: string,
  data: Partial<Omit<NewShot, "id" | "projectId" | "createdAt">>,
) {
  const result = await db()
    .update(shots)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(shots.id, id))
    .returning();
  return result[0] ?? null;
}

export async function deleteShot(id: string) {
  await db().delete(shots).where(eq(shots.id, id));
}

export async function reorderShots(projectId: string, orderedIds: string[]) {
  await Promise.all(
    orderedIds.map((id, index) =>
      db()
        .update(shots)
        .set({ position: index, updatedAt: new Date() })
        .where(eq(shots.id, id)),
    ),
  );
  return listShots(projectId);
}

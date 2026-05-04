import { eq, asc } from "drizzle-orm";
import { db } from "../../client";
import { messages, type NewMessage } from "../../schema-studio";

export async function listMessages(projectId: string) {
  return db()
    .select()
    .from(messages)
    .where(eq(messages.projectId, projectId))
    .orderBy(asc(messages.createdAt));
}

export async function appendMessage(data: NewMessage) {
  const result = await db().insert(messages).values(data).returning();
  return result[0] ?? null;
}

export async function deleteProjectMessages(projectId: string) {
  await db().delete(messages).where(eq(messages.projectId, projectId));
}

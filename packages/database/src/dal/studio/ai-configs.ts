import { eq } from "drizzle-orm";
import { db } from "../../client";
import { aiConfigs, type NewAiConfig } from "../../schema-studio";

const DEFAULT_ORG = "default";

export async function getAiConfig(organizationId: string = DEFAULT_ORG) {
  const result = await db()
    .select()
    .from(aiConfigs)
    .where(eq(aiConfigs.organizationId, organizationId))
    .limit(1);
  return result[0] ?? null;
}

export async function upsertAiConfig(
  data: Omit<NewAiConfig, "createdAt" | "updatedAt">,
) {
  const orgId = data.organizationId ?? DEFAULT_ORG;
  const existing = await getAiConfig(orgId);
  if (existing) {
    const result = await db()
      .update(aiConfigs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(aiConfigs.id, existing.id))
      .returning();
    return result[0] ?? null;
  }
  const result = await db().insert(aiConfigs).values(data).returning();
  return result[0] ?? null;
}

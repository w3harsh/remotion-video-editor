import { eq, ilike, or, and } from "drizzle-orm";
import { db } from "../../client";
import { assets, type NewAsset } from "../../schema-studio";

const DEFAULT_ORG = "default";

export async function createAsset(data: NewAsset) {
  const result = await db().insert(assets).values(data).returning();
  return result[0] ?? null;
}

export async function listAssets(organizationIdOrQuery?: string, query?: string) {
  const [organizationId, searchQuery] = query !== undefined
    ? [organizationIdOrQuery ?? DEFAULT_ORG, query]
    : [DEFAULT_ORG, organizationIdOrQuery];

  if (searchQuery) {
    const q = `%${searchQuery}%`;
    return db()
      .select()
      .from(assets)
      .where(
        and(
          eq(assets.organizationId, organizationId),
          or(ilike(assets.name, q), ilike(assets.originalName, q)),
        ),
      );
  }
  return db().select().from(assets).where(eq(assets.organizationId, organizationId));
}

export async function getAsset(id: string) {
  const result = await db().select().from(assets).where(eq(assets.id, id));
  return result[0] ?? null;
}

export async function deleteAsset(id: string) {
  const result = await db().delete(assets).where(eq(assets.id, id)).returning();
  return result[0] ?? null;
}

import { eq, and } from "drizzle-orm";
import { db } from "../../client";
import { settings } from "../../schema-studio";

const DEFAULT_ORG = "default";

export async function getSetting(keyOrOrg: string, key?: string): Promise<string | null> {
  const [organizationId, settingKey] = key ? [keyOrOrg, key] : [DEFAULT_ORG, keyOrOrg];
  const result = await db()
    .select()
    .from(settings)
    .where(and(eq(settings.organizationId, organizationId), eq(settings.key, settingKey)));
  return result[0]?.value ?? null;
}

export async function setSetting(keyOrOrg: string, keyOrValue: string, value?: string): Promise<void> {
  const [organizationId, key, val] = value
    ? [keyOrOrg, keyOrValue, value]
    : [DEFAULT_ORG, keyOrOrg, keyOrValue];
  const existing = await getSetting(organizationId, key);
  if (existing !== null) {
    await db()
      .update(settings)
      .set({ value: val, updatedAt: new Date() })
      .where(and(eq(settings.organizationId, organizationId), eq(settings.key, key)));
  } else {
    const { nanoid } = await import("nanoid");
    await db().insert(settings).values({ id: nanoid(), organizationId, key, value: val, updatedAt: new Date() });
  }
}

export async function getAllSettings(organizationId: string = DEFAULT_ORG): Promise<Record<string, string>> {
  const rows = await db().select().from(settings).where(eq(settings.organizationId, organizationId));
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

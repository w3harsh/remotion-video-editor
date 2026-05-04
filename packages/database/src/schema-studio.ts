import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { project } from "./schema";

export const studioProjects = pgTable("studio_projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  fps: integer("fps").notNull().default(30),
  width: integer("width").notNull().default(1920),
  height: integer("height").notNull().default(1080),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type StudioProject = typeof studioProjects.$inferSelect;
export type NewStudioProject = typeof studioProjects.$inferInsert;

export const shots = pgTable("studio_shots", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => project.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  position: integer("position").notNull().default(0),
  startFrame: integer("start_frame").notNull().default(0),
  durationInFrames: integer("duration_in_frames").notNull().default(150),
  fps: integer("fps").notNull().default(30),
  prompt: text("prompt").notNull().default(""),
  payloadMode: text("payload_mode", { enum: ["spec", "code"] })
    .notNull()
    .default("spec"),
  payloadSpec: jsonb("payload_spec"),
  payloadCode: text("payload_code"),
  media: jsonb("media").notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Shot = typeof shots.$inferSelect;
export type NewShot = typeof shots.$inferInsert;

export const messages = pgTable("studio_messages", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => project.id, { onDelete: "cascade" }),
  role: text("role", { enum: ["user", "assistant", "tool"] }).notNull(),
  content: text("content").notNull(),
  toolCallId: text("tool_call_id"),
  toolName: text("tool_name"),
  toolArgs: jsonb("tool_args"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

export const aiConfigs = pgTable("studio_ai_configs", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().default("default"),
  provider: text("provider", {
    enum: ["openai", "anthropic", "openrouter", "aistack"],
  }).notNull(),
  apiKey: text("api_key"),
  selectedModel: text("selected_model").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type AiConfig = typeof aiConfigs.$inferSelect;
export type NewAiConfig = typeof aiConfigs.$inferInsert;

export const settings = pgTable(
  "studio_settings",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull().default("default"),
    key: text("key").notNull(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("studio_settings_org_key").on(table.organizationId, table.key)],
);

export type Setting = typeof settings.$inferSelect;
export type NewSetting = typeof settings.$inferInsert;

export const assets = pgTable("studio_assets", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().default("default"),
  name: text("name").notNull(),
  originalName: text("original_name").notNull(),
  type: text("type", { enum: ["image", "video", "audio"] }).notNull(),
  mimeType: text("mime_type").notNull(),
  url: text("url").notNull(),
  proxyUrl: text("proxy_url"),
  publicUrl: text("public_url"),
  r2Key: text("r2_key").notNull(),
  size: integer("size").notNull(),
  width: integer("width"),
  height: integer("height"),
  tags: text("tags").array(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Asset = typeof assets.$inferSelect;
export type NewAsset = typeof assets.$inferInsert;

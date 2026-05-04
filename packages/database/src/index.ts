// Re-export everything from schema and client
export * from "./schema";
export * from "./schema-agents";
export * from "./schema-analytics";
export * from "./schema-seo";
export * from "./schema-studio";
export * from "./dal/studio";
export { db } from "./client";

// Re-export drizzle-orm operators for convenience
export {
  eq,
  ne,
  gt,
  gte,
  lt,
  lte,
  and,
  or,
  not,
  inArray,
  notInArray,
  isNull,
  isNotNull,
  sql,
  asc,
  desc,
  count,
  sum,
  avg,
  min,
  max,
} from "drizzle-orm";

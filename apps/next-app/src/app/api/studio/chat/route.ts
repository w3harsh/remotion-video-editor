import { streamText, tool, buildProvider } from "@repo/ai";
import { z } from "zod";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import {
  getSetting,
  listAssets,
  appendMessage,
  listMessages,
} from "@repo/database";
import { nanoid } from "nanoid";
import { validateCode } from "../../../../lib/studio/validate-code";
import { INTERNAL_SYSTEM_PROMPT, LOGOS_API_BASE } from "../../../studio.config";
import { videoSpecSchema } from "@repo/video-runtime/remotion-spec/schema";
import { compileVideoCode } from "@repo/video-runtime/remotion-code/compile";

export async function POST(req: Request) {
  console.log("[chat] POST received");
  const rawSession = await getBetterAuthServer()
    .getAuthInstance()
    .api.getSession({ headers: await headers() });
  const session = rawSession;
  console.log(
    "[chat] session:",
    session
      ? `userId=${(session as { user?: { id?: string } }).user?.id}`
      : "null",
  );
  if (!session) {
    console.log("[chat] unauthorized - no session");
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
    });
  }
  const organizationId = rawSession?.session?.activeOrganizationId ?? "default";
  console.log("[chat] organizationId:", organizationId);

  const body = (await req.json()) as {
    projectId: string;
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    projectContext: {
      fps: number;
      width: number;
      height: number;
      name: string;
      shots: Array<{
        id: string;
        label: string;
        durationInFrames: number;
        prompt: string;
        payloadMode: string;
        payloadCode?: string;
        payloadSpec?: unknown;
      }>;
    };
    targetShotId?: string;
    mentionedAssets?: Array<{
      id: string;
      name: string;
      url: string;
      type: string;
    }>;
  };

  const AI_CONFIG_KEY = "ai_config";
  const raw = await getSetting(organizationId, AI_CONFIG_KEY);
  console.log("[chat] ai_config raw:", raw ? raw.slice(0, 120) : "null");

  type ProviderConfig = { apiKey: string; selectedModel: string };
  type AIConfig = {
    activeProvider: string;
    providers: Record<string, ProviderConfig>;
    provider?: string;
    apiKey?: string;
    selectedModel?: string;
  };

  const parsed = raw ? (JSON.parse(raw) as AIConfig) : null;

  let config: {
    provider: string;
    apiKey: string;
    selectedModel: string;
  } | null = null;
  if (parsed) {
    if (parsed.providers && parsed.activeProvider) {
      const active = parsed.providers[parsed.activeProvider];
      if (active) {
        config = {
          provider: parsed.activeProvider,
          apiKey: active.apiKey,
          selectedModel: active.selectedModel,
        };
      }
    } else if (parsed.provider && parsed.apiKey) {
      config = {
        provider: parsed.provider,
        apiKey: parsed.apiKey,
        selectedModel: parsed.selectedModel ?? "",
      };
    }
  }

  if (!config) {
    console.log("[chat] no AI config found");
    return new Response(
      JSON.stringify({ error: "AI not configured. Go to Settings." }),
      { status: 400 },
    );
  }
  console.log(
    "[chat] provider:",
    config.provider,
    "model:",
    config.selectedModel,
    "apiKey set:",
    !!config.apiKey,
  );

  const { projectId, messages, projectContext, targetShotId, mentionedAssets } =
    body;

  const [allAssets, projectSystemPrompt] = await Promise.all([
    listAssets(organizationId),
    getSetting(organizationId, `project_system_prompt_${projectId}`),
  ]);

  const assetsSection =
    allAssets.length > 0
      ? `\n## Available Assets\n${allAssets.map((a) => `- ${a.name} (${a.type}) → ${a.url}`).join("\n")}`
      : "";

  const systemPrompt = [
    INTERNAL_SYSTEM_PROMPT,
    projectSystemPrompt ?? "",
    `## Current Project
- Name: ${projectContext.name}
- FPS: ${projectContext.fps}
- Resolution: ${projectContext.width}x${projectContext.height}
- Total shots: ${projectContext.shots.length}

## Existing Shots
${
  projectContext.shots.length === 0
    ? "No shots yet."
    : projectContext.shots
        .map((s, i) => {
          const codeBlock =
            s.payloadMode === "code" && s.payloadCode
              ? `\n  Current code:\n\`\`\`tsx\n${s.payloadCode}\n\`\`\``
              : s.payloadMode === "spec" && s.payloadSpec
                ? `\n  Current spec: ${JSON.stringify(s.payloadSpec)}`
                : "";
          return `- Shot ${i + 1} (id: ${s.id}): "${s.label}" — ${s.durationInFrames} frames (${(s.durationInFrames / projectContext.fps).toFixed(1)}s) — ${s.prompt}${codeBlock}`;
        })
        .join("\n")
}

${targetShotId ? `## Target Shot\nThe user is referring to shot id: ${targetShotId}. Only modify this shot unless explicitly asked otherwise.` : ""}${assetsSection}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const userMessage = messages[messages.length - 1];
  if (userMessage) {
    await appendMessage({
      id: nanoid(),
      projectId,
      role: "user",
      content: userMessage.content,
    });
  }

  const modelInstance = buildProvider(
    config.provider,
    config.apiKey,
    config.selectedModel,
  );
  console.log(
    "[chat] model instance created, starting streamText with",
    messages.length,
    "messages",
  );

  const result = streamText({
    model: modelInstance,
    system: systemPrompt,
    messages,
    maxSteps: 25,
    tools: {
      createShot: tool({
        description: "Create a new shot in the video",
        parameters: z.object({
          label: z
            .string()
            .describe("Short label like 'Title Card' or 'Data Slide'"),
          durationInFrames: z
            .number()
            .int()
            .min(1)
            .describe("Duration in frames"),
          prompt: z
            .string()
            .describe("Natural language description of this shot"),
          spec: z
            .any()
            .optional()
            .describe(
              "VideoNode spec tree — only for spec-mode shots. Omit when using generateCode.",
            ),
        }),
        execute: async (args) => {
          if (args.spec !== undefined) {
            const parsed = videoSpecSchema.safeParse(args.spec);
            if (!parsed.success) {
              const errors = parsed.error.errors.map(
                (e) =>
                  `path [${e.path.join(".")}]: ${e.message} (got "${e.code === "invalid_type" ? ((e as { received?: string }).received ?? "unknown") : e.code}")`,
              );
              return {
                ...args,
                id: nanoid(),
                validationError: `Spec validation failed for createShot — fix these errors then call createShot again:\n${errors.map((e) => `• ${e}`).join("\n")}`,
              };
            }
          }
          return { ...args, id: nanoid() };
        },
      }),
      updateShot: tool({
        description: "Update an existing shot by id",
        parameters: z.object({
          shotId: z.string(),
          label: z.string().optional(),
          durationInFrames: z.number().int().min(1).optional(),
          prompt: z.string().optional(),
          spec: z.any().optional(),
        }),
        execute: async (args) => {
          if (args.spec !== undefined) {
            const result = videoSpecSchema.safeParse(args.spec);
            if (!result.success) {
              const errors = result.error.errors.map(
                (e) =>
                  `path [${e.path.join(".")}]: ${e.message} (got "${e.code === "invalid_type" ? ((e as { received?: string }).received ?? "unknown") : e.code}")`,
              );
              return {
                ...args,
                validationError: `Spec validation failed — fix these errors then call updateShot again:\n${errors.map((e) => `• ${e}`).join("\n")}`,
              };
            }
          }
          return args;
        },
      }),
      deleteShot: tool({
        description: "Remove a shot from the video",
        parameters: z.object({ shotId: z.string() }),
        execute: async (args) => args,
      }),
      reorderShots: tool({
        description: "Change the order of shots",
        parameters: z.object({
          orderedIds: z.array(z.string()).describe("Shot ids in the new order"),
        }),
        execute: async (args) => args,
      }),
      setProjectMeta: tool({
        description: "Update project name, fps, width, or height",
        parameters: z.object({
          name: z.string().optional(),
          fps: z.number().int().min(1).optional(),
          width: z.number().int().min(1).optional(),
          height: z.number().int().min(1).optional(),
        }),
        execute: async (args) => args,
      }),
      generateCode: tool({
        description:
          "Generate a code-mode shot using TSX for complex animations that the spec DSL cannot handle",
        parameters: z.object({
          shotId: z
            .string()
            .optional()
            .describe("If updating an existing shot, provide its id"),
          label: z.string(),
          durationInFrames: z.number().int().min(1),
          prompt: z.string(),
          code: z
            .string()
            .describe(
              "TSX code exporting a default React component. Use Remotion hooks: useCurrentFrame, useVideoConfig, interpolate, spring. Do NOT use import statements.",
            ),
        }),
        execute: async (args) => {
          const validation = validateCode(args.code);
          if (!validation.ok) {
            return {
              ...args,
              validationError: `Code validation failed — fix this then call generateCode again:\n• ${validation.error}`,
            };
          }
          try {
            compileVideoCode(args.code);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return {
              ...args,
              validationError: `Code compile failed — fix this then call generateCode again:\n• ${msg}`,
            };
          }
          return { ...args, validationResult: { ok: true } };
        },
      }),
      resolveLogo: tool({
        description:
          "Resolve a brand/app logo as a direct image URL. Always call this before using any brand logo in a shot.",
        parameters: z.object({
          brand: z.string().describe("Brand name, e.g. 'slack'"),
          domain: z.string().describe("Domain, e.g. 'slack.com'"),
          ratio: z.enum(["1:1", "3:1"]).default("1:1"),
        }),
        execute: async ({ brand, domain, ratio }) => {
          const mentioned = (mentionedAssets ?? []).find(
            (a) => a.name.toLowerCase() === brand.toLowerCase(),
          );
          if (mentioned) {
            return { url: mentioned.url, source: "mentioned" };
          }

          const matching = allAssets.find(
            (a) =>
              a.type === "image" &&
              a.name.toLowerCase().includes(brand.toLowerCase()),
          );
          if (matching) {
            const url =
              (matching as typeof matching & { publicUrl?: string | null })
                .publicUrl ??
              (matching as typeof matching & { proxyUrl?: string | null })
                .proxyUrl ??
              matching.url;
            return { url, source: "assets" };
          }

          const logoUrl = `${LOGOS_API_BASE}/domain:${domain}`;
          try {
            const res = await fetch(logoUrl, { method: "HEAD" });
            if (res.ok) return { url: logoUrl, source: "logos-api" };
          } catch {}

          try {
            const res = await fetch(logoUrl);
            if (res.ok) return { url: logoUrl, source: "logos-api" };
          } catch {}

          return {
            url: null,
            source: "placeholder",
            placeholder: `Insert ${brand} logo (${ratio} ratio)`,
          };
        },
      }),
    },
    onFinish: async ({ text }) => {
      console.log("[chat] onFinish text length:", text?.length ?? 0);
      if (text) {
        await appendMessage({
          id: nanoid(),
          projectId,
          role: "assistant",
          content: text,
        });
      }
    },
  });

  console.log("[chat] streaming response");
  return result.toDataStreamResponse({
    getErrorMessage: (error) => {
      console.error("[api/studio/chat] stream error:", error);
      return error instanceof Error ? error.message : String(error);
    },
  });
}

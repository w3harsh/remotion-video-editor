import { streamText, generateText, tool } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import {
  getSetting,
  listAssets,
  appendMessage,
  listMessages,
  getStudioProject,
  createStudioProject,
} from "@repo/database";
import { nanoid } from "nanoid";
import { validateCode } from "../../../lib/validate-code";
import { INTERNAL_SYSTEM_PROMPT, LOGOS_API_BASE } from "../../app.config";
import { videoSpecSchema } from "@repo/video-runtime/remotion-spec/schema";
import { compileVideoCode } from "@repo/video-runtime/remotion-code/compile";

function buildProvider(provider: string, apiKey: string, model: string) {
  if (provider === "anthropic") {
    const client = createAnthropic({ apiKey });
    return client(model);
  }
  if (provider === "openrouter") {
    const client = createOpenAI({
      apiKey,
      baseURL: "https://openrouter.ai/api/v1",
    });
    return client(model);
  }
  const client = createOpenAI({ apiKey });
  return client(model);
}

export async function POST(req: Request) {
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
  const raw = await getSetting(AI_CONFIG_KEY);
  const config = raw
    ? (JSON.parse(raw) as {
        provider: string;
        apiKey: string;
        selectedModel: string;
      })
    : null;
  if (!config) {
    return new Response(
      JSON.stringify({ error: "AI not configured. Go to Settings." }),
      {
        status: 400,
      },
    );
  }

  const { projectId, messages, projectContext, targetShotId, mentionedAssets } =
    body;

  const existingProject = await getStudioProject(projectId);
  if (!existingProject) {
    await createStudioProject({
      id: projectId,
      name: projectContext.name,
      fps: projectContext.fps,
      width: projectContext.width,
      height: projectContext.height,
    });
  }

  const [allAssets, projectSystemPrompt] = await Promise.all([
    listAssets(),
    getSetting(`project_system_prompt_${projectId}`),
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
          "Resolve a brand/app logo as a direct image URL. Always call this before using any brand logo in a shot. The returned url is a direct image URL — use it as-is as src in Img. Never hardcode placeholder text as src.",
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

  return result.toDataStreamResponse({
    getErrorMessage: (error) => {
      console.error("[api/chat] stream error:", error);
      return error instanceof Error ? error.message : String(error);
    },
  });
}

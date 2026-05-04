import { transform } from "sucrase";

export function compileVideoCode(source: string): string {
  if (!source.trim()) {
    throw new Error("Video code payload is empty");
  }
  if (source.length > 50000) {
    throw new Error("Video code payload too large (limit 50k characters)");
  }

  const { code } = transform(source, {
    transforms: ["imports", "typescript", "jsx"],
    production: true,
  });

  return code;
}

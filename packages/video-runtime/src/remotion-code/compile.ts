import { transform } from "sucrase";

function stripImportsAndDestructuring(source: string): string {
  return source
    .split("\n")
    .filter((line) => {
      if (/^\s*import\s/.test(line)) return false;
      if (
        /^\s*const\s*\{[^}]+\}\s*=\s*(Remotion|React|require\s*\()/.test(line)
      )
        return false;
      return true;
    })
    .join("\n");
}

export function compileVideoCode(source: string): string {
  if (!source.trim()) {
    throw new Error("Video code payload is empty");
  }
  if (source.length > 50000) {
    throw new Error("Video code payload too large (limit 50k characters)");
  }

  const { code } = transform(stripImportsAndDestructuring(source), {
    transforms: ["imports", "typescript", "jsx"],
    production: true,
  });

  return code;
}

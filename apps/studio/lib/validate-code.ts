const BANNED_PATTERNS = [
  /^\s*import\s+/m,
  /^\s*require\s*\(/m,
  /\beval\s*\(/,
  /\bnew\s+Function\s*\(/,
  /\bfetch\s*\(/,
  /\bxmlHttpRequest/i,
  /\bdocument\./,
  /\bwindow\./,
  /\blocalStorage/,
  /\bsessionStorage/,
  /process\.env/,
];

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: string; category: "generated" | "user" };

export function validateCode(code: string): ValidationResult {
  if (code.length > 50000) {
    return {
      ok: false,
      error:
        "Code is too long (over 50k characters). Refactor: use loops/.map() instead of repeated JSX, extract repeated logic into helper functions, remove large inline data arrays.",
      category: "generated",
    };
  }

  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(code)) {
      return {
        ok: false,
        error: `Disallowed pattern detected: ${pattern.toString()}`,
        category: "generated",
      };
    }
  }

  if (!code.includes("export default")) {
    return {
      ok: false,
      error: "Code must have an `export default` React component.",
      category: "generated",
    };
  }

  if (!/export\s+default\s+function\s+\w+/.test(code)) {
    return {
      ok: false,
      error:
        "Code must use `export default function ComponentName()` — NOT `const X = () => {}; export default X` or `export default () => {}`. Arrow functions assigned to variables and then exported cause a hoisting bug where the component is undefined at runtime.",
      category: "generated",
    };
  }

  const REMOTION_BANNED = [
    "Text",
    "View",
    "Box",
    "Stack",
    "Flex",
    "Container",
    "Heading",
    "Paragraph",
  ];
  const destructureMatch = code.match(/const\s*\{([^}]+)\}\s*=\s*Remotion/);
  if (destructureMatch) {
    const destructureBody = destructureMatch[1] ?? "";
    const destructured = destructureBody.split(",").map((s) => {
      const part = s.trim().split(/\s+as\s+/)[0];
      return (part ?? "").trim();
    });
    const invalid = destructured.filter(
      (name) => name.length > 0 && REMOTION_BANNED.includes(name),
    );
    if (invalid.length > 0) {
      return {
        ok: false,
        error: `These names do not exist in Remotion and must not be destructured from it: ${invalid.join(", ")}. Use plain <div>/<span> for text and layout instead.`,
        category: "generated",
      };
    }
  }

  return { ok: true };
}

export function classifyError(
  error: string,
  userProvided = false,
): "generated" | "user" {
  if (userProvided) return "user";
  const userErrorPatterns = [
    /invalid url/i,
    /cors/i,
    /404/i,
    /asset not found/i,
  ];
  if (userErrorPatterns.some((p) => p.test(error))) return "user";
  return "generated";
}

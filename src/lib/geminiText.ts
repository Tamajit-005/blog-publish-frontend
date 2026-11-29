export type AiField = "title" | "description" | "body";

export const AI_MAX_LENGTH: Record<AiField, number> = {
  title: 100,
  description: 300,
  body: 10000,
};

export function cleanGeminiText(data: unknown, field: AiField): string {
  const parts = (data as { candidates?: { content?: { parts?: unknown[] } }[] })
    ?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";

  let text = parts
    .map((part) =>
      typeof (part as { text?: unknown })?.text === "string"
        ? ((part as { text: string }).text)
        : "",
    )
    .join("")
    .trim()
    .replace(/^```[\w-]*\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();

  if (field !== "body") {
    text = text.replace(/^["'“]+|["'”]+$/g, "").trim();
  }

  return text.slice(0, AI_MAX_LENGTH[field]);
}

export function appendAiBody(current: string, text: string): string {
  const base = current.trimEnd();
  const separator = base ? "\n\n" : "";
  const room = AI_MAX_LENGTH.body - base.length - separator.length;
  return room > 0 ? base + separator + text.slice(0, room) : current;
}

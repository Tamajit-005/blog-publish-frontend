import { NextResponse } from "next/server";
import { cleanGeminiText, type AiField } from "@/lib/geminiText";

const FIELDS: AiField[] = ["title", "description", "body"];

const INSTRUCTIONS: Record<AiField, string> = {
  title:
    "Write one short, engaging blog title for the topic. Return only the title itself — no quotes, no markdown, no explanation.",
  description:
    "Write a single clear sentence describing what the blog post is about. Return only the sentence — no quotes, no markdown, no explanation.",
  body:
    "Write a complete blog post in GitHub-Flavored Markdown with a short intro, ## headings, concise paragraphs, and a few bullet lists. Return only the article — no preamble, no code fence.",
};

export async function POST(request: Request) {
  try {
    const { field, topic } = await request.json();
    if (!FIELDS.includes(field) || typeof topic !== "string" || !topic.trim()) {
      return NextResponse.json(
        { error: "A field and a short topic are required." },
        { status: 400 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const modelId = process.env.GEMINI_MODEL_ID;
    if (!apiKey || !modelId) {
      return NextResponse.json(
        { error: "AI is not configured. Set GEMINI_API_KEY and GEMINI_MODEL_ID." },
        { status: 503 },
      );
    }

    const model = modelId.trim().replace(/^models\//, "");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `${INSTRUCTIONS[field as AiField]}\n\nTopic: ${topic.trim().slice(0, 2000)}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: field === "body" ? 0.8 : 0.7,
          maxOutputTokens: field === "body" ? 4096 : 256,
        },
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("Gemini request failed:", response.status, detail.slice(0, 500));
      return NextResponse.json(
        { error: "AI request failed. Please try again." },
        { status: 502 },
      );
    }

    const data = await response.json();
    const text = cleanGeminiText(data, field as AiField);

    if (!text) {
      return NextResponse.json(
        { error: "AI returned an empty response." },
        { status: 502 },
      );
    }

    return NextResponse.json({ text });
  } catch (error) {
    console.error("AI generate error:", error);
    return NextResponse.json(
      { error: "AI request failed. Please try again." },
      { status: 500 },
    );
  }
}

import { checkMessage } from "@/lib/check";
import { summarize } from "@/lib/summary";

export const runtime = "nodejs";

const MAX_TEXT = 2000;

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Send JSON: {\"text\": \"...\", \"sender\": \"...\"}" }, { status: 400 });
  }
  const { text, sender } = (body ?? {}) as { text?: unknown; sender?: unknown };
  if (typeof text !== "string" || !text.trim()) {
    return Response.json({ error: "Paste the message text first." }, { status: 400 });
  }
  if (text.length > MAX_TEXT) {
    return Response.json({ error: `Message is too long (max ${MAX_TEXT} characters).` }, { status: 413 });
  }
  const senderStr = typeof sender === "string" ? sender.slice(0, 40) : undefined;

  const result = checkMessage(text, senderStr);
  const summary = await summarize(result.risk, result.findings, {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
  });

  // anonymous counts only - never the message
  console.log(JSON.stringify({ event: "check", risk: result.risk, rules: result.findings.map((f) => f.rule), summary: summary.source }));

  return Response.json({ ...result, summary }, { headers: { "Cache-Control": "no-store" } });
}

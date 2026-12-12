import type { Finding } from "./rules";
import { findingsForLlm } from "./check";
import { VERDICT, type Risk } from "./templates";

export interface Summary {
  en: string;
  ta: string;
  source: "gemini" | "template";
}

/** Fixed-text summary used when there is no key, the call fails, or it times out. */
export function templateSummary(risk: Risk, findings: Finding[]): Summary {
  const top = findings.slice(0, 2);
  return {
    en: [VERDICT[risk].en, ...top.map((f) => f.en)].join(" "),
    ta: [VERDICT[risk].ta, ...top.map((f) => f.ta)].join(" "),
    source: "template",
  };
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Asks Gemini for a 3-line plain summary. Gemini only sees rule ids and redacted reasons,
 * never the message itself, and it cannot change the risk level.
 */
export async function summarize(
  risk: Risk,
  findings: Finding[],
  opts: { apiKey?: string; model?: string; timeoutMs?: number; fetchImpl?: FetchLike } = {},
): Promise<Summary> {
  const fallback = templateSummary(risk, findings);
  const apiKey = opts.apiKey;
  if (!apiKey) return fallback;
  const model = opts.model || "gemini-2.5-flash";
  const doFetch: FetchLike = opts.fetchImpl ?? fetch;
  const prompt = [
    "You explain SMS scam-check results to elderly people in India.",
    "Below is the risk level and the reasons found by fixed rules. Do not add new reasons, do not change the risk level.",
    "Write at most 3 short, plain sentences in English and the same meaning in simple Tamil.",
    'Reply only as JSON: {"en": "...", "ta": "..."}',
    JSON.stringify(findingsForLlm(risk, findings)),
  ].join("\n");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 6000);
  try {
    const res = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 800, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } },
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) return fallback;
    const body = await res.json();
    const raw: string | undefined = body?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (typeof parsed.en !== "string" || typeof parsed.ta !== "string" || !parsed.en.trim()) return fallback;
    // guard: the model must not talk a HIGH/MEDIUM message down
    if (risk !== "LOW" && /\b(safe|not a scam|genuine|legitimate)\b/i.test(parsed.en) && !/not safe|unsafe/i.test(parsed.en)) return fallback;
    return { en: parsed.en.trim().slice(0, 600), ta: parsed.ta.trim().slice(0, 900), source: "gemini" };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

import type { Finding } from "./rules";
import { findingsForLlm } from "./check";
import { VERDICT, type Risk } from "./templates";

export interface Summary {
  en: string;
  ta: string;
  source: "gemini" | "template";
}

/** Fixed-text summary used for HIGH risk, with no key, or when the model output fails a check. */
export function templateSummary(risk: Risk, findings: Finding[]): Summary {
  const top = findings.slice(0, 2);
  return {
    en: [VERDICT[risk].en, ...top.map((f) => f.en)].join(" "),
    ta: [VERDICT[risk].ta, ...top.map((f) => f.ta)].join(" "),
    source: "template",
  };
}

// Output checks. The summary is only allowed to explain; it must not reassure or tell people to act.
const REASSURING = [
  /\bsafe\b/i, /\bgenuine\b/i, /\blegitimate\b/i, /\bnot a scam\b/i, /\bno risk\b/i, /\btrust/i, /\bofficial message\b/i,
  /பாதுகாப்பானது/, /உண்மையானது/, /மோசடி அல்ல/, /நம்பலாம்/,
];
const CALL_TO_ACTION = [
  /\bpay\b/i, /\bcall\b/i, /\bclick\b/i, /\btransfer\b/i, /\bsend (the )?money\b/i, /\bshare\b/i, /\bvisit\b/i, /\bdownload\b/i, /\binstall\b/i,
  /https?:\/\//i, /www\./i, /\b[a-z0-9-]+\.(com|in|xyz|top|app|co|me|ly)\b/i, /\d{4,}/,
  /அழைக்க/, /பணம் அனுப்ப/, /கிளிக்/, /செலுத்த/, /பதிவிறக்க/,
];

export function passesOutputChecks(risk: Risk, en: string, ta: string): boolean {
  const word = new RegExp(`\\b${risk}\\b`);
  if (!word.test(en) || !word.test(ta)) return false; // must state the rules' risk level, in both languages
  for (const text of [en, ta]) {
    if (REASSURING.some((r) => r.test(text))) return false;
    if (CALL_TO_ACTION.some((r) => r.test(text))) return false;
  }
  return true;
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Asks Gemini for a short plain summary of MEDIUM/LOW results. Gemini only sees the risk level,
 * rule codes and fixed template text (no message content). HIGH always uses the fixed template.
 */
export async function summarize(
  risk: Risk,
  findings: Finding[],
  opts: { apiKey?: string; model?: string; timeoutMs?: number; fetchImpl?: FetchLike } = {},
): Promise<Summary> {
  const fallback = templateSummary(risk, findings);
  if (risk === "HIGH") return fallback;
  const apiKey = opts.apiKey;
  if (!apiKey) return fallback;
  const model = opts.model || "gemini-2.5-flash";
  const doFetch: FetchLike = opts.fetchImpl ?? fetch;
  const prompt = [
    "You explain SMS scam-check results to elderly people in India.",
    "Below is the risk level and the reasons found by fixed rules (placeholders in {braces} are intentionally left unfilled).",
    "Do not add new reasons and do not change the risk level. Do not include links, numbers, or instructions to pay, call or click.",
    `Write at most 3 short, plain sentences in English and the same meaning in simple Tamil. Both must contain the word ${risk} exactly.`,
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
    if (typeof parsed.en !== "string" || typeof parsed.ta !== "string") return fallback;
    const en = parsed.en.trim().slice(0, 600);
    const ta = parsed.ta.trim().slice(0, 900);
    if (!passesOutputChecks(risk, en, ta)) return fallback;
    return { en, ta, source: "gemini" };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

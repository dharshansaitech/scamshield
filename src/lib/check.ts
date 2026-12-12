import { runRules, type Finding } from "./rules";
import { redact } from "./redact";
import { ACTIONS, VERDICT, type Risk } from "./templates";

export interface CheckResult {
  risk: Risk;
  score: number;
  findings: Finding[];
  verdict: { en: string; ta: string };
  actions: {
    chakshuDraft: string;
    helpline: { en: string; ta: string };
    familyText: { en: string; ta: string };
  };
}

/** Deterministic: same findings always give the same risk. The LLM never touches this. */
export function scoreRisk(findings: Finding[]): { risk: Risk; score: number } {
  const score = findings.reduce((s, f) => s + f.points, 0);
  if (findings.some((f) => f.critical) || score >= 4) return { risk: "HIGH", score };
  if (score >= 2) return { risk: "MEDIUM", score };
  return { risk: "LOW", score };
}

export function chakshuDraft(text: string, sender: string | undefined, findings: Finding[]): string {
  const reasons = findings.length ? findings.map((f) => `- ${f.en}`).join("\n") : "- (no automatic warning signs found)";
  return [
    "Suspected fraud communication (for Sanchar Saathi - Chakshu)",
    "Medium: SMS / WhatsApp (pick one)",
    `Sender: ${sender?.trim() || "(fill in)"}`,
    "Date and time received: (fill in)",
    "Message:",
    text.trim(),
    "",
    "Why I think it is fraud:",
    reasons,
  ].join("\n");
}

export function checkMessage(text: string, sender?: string): CheckResult {
  const { findings } = runRules(text, sender);
  const { risk, score } = scoreRisk(findings);
  const top = findings.slice(0, 2);
  return {
    risk,
    score,
    findings,
    verdict: VERDICT[risk],
    actions: {
      chakshuDraft: chakshuDraft(text, sender, findings),
      helpline: ACTIONS.moneyLost,
      familyText: {
        en: [`"${ACTIONS.family.en}"`, ...top.map((f) => `- ${f.en}`)].join("\n"),
        ta: [`"${ACTIONS.family.ta}"`, ...top.map((f) => `- ${f.ta}`)].join("\n"),
      },
    },
  };
}

/** What the LLM is allowed to see: rule ids and redacted English explanations. Never the raw message. */
export function findingsForLlm(risk: Risk, findings: Finding[]) {
  return { risk, findings: findings.map((f) => ({ rule: f.rule, reason: redact(f.en) })) };
}

import { runRules, type Finding } from "./rules";
import { redact } from "./redact";
import { ACTIONS, TEMPLATES, VERDICT, type Risk } from "./templates";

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
    "",
    "(Before sending: remove any OTP, PIN or account number of your own from the message above.)",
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
        // shared outside the app, so phone/account/OTP numbers are masked
        en: redact([`"${ACTIONS.family.en}"`, ...top.map((f) => `- ${f.en}`)].join("\n")),
        ta: redact([`"${ACTIONS.family.ta}"`, ...top.map((f) => `- ${f.ta}`)].join("\n")),
      },
    },
  };
}

/**
 * What the LLM is allowed to see: risk level, rule codes and the FIXED template text with
 * {placeholders} left unfilled. Nothing taken from the message (domains, phrases, numbers)
 * is sent, so scammer text cannot steer the model.
 */
export function findingsForLlm(risk: Risk, findings: Finding[]) {
  const codes = [...new Set(findings.map((f) => f.code))];
  return { risk, findings: codes.map((code) => ({ code, reason: TEMPLATES[code].en })) };
}

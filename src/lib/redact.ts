// Removes personal numbers before anything leaves the server (LLM call, logs).
export function redact(text: string): string {
  let t = text;
  t = t.replace(/[\w.-]+@[a-z][a-z0-9.-]*/gi, "[ID]"); // UPI ids and emails
  t = t.replace(/(?<![\w\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, "[PHONE]");
  t = t.replace(/\b(?:a\/c|acct|account|card)?\s*[xX*]{2,}\d{2,6}\b/gi, (m) => m.replace(/[xX*]{2,}\d{2,6}/, "[ACCOUNT]"));
  t = t.replace(/(?<!\d)(?<!\d[.,])\d{9,18}(?!\d)(?![.,]\d)/g, "[NUMBER]");
  if (/otp|pin/i.test(t)) {
    t = t.replace(/(?<!(?:rs\.?|₹|inr)\s?)(?<!\d)(?<!\d[.,])\d{4,8}(?!\d)(?![.,]\d)/gi, "[CODE]");
  }
  return t;
}

import { describe, it, expect } from "vitest";
import { summarize } from "./summary";
import { checkMessage } from "./check";

const r = checkMessage("Enter your UPI PIN to receive Rs 5,000. Call 9000034567", "9000067890");

function fakeFetch(payload: unknown, ok = true) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(payload), { status: ok ? 200 : 500 });
  };
  return { fn, calls };
}

const gemini = (obj: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] });

describe("summary", () => {
  it("uses templates when there is no key", async () => {
    const s = await summarize(r.risk, r.findings, {});
    expect(s.source).toBe("template");
    expect(s.en).toContain("UPI PIN");
  });
  it("uses Gemini output when it is valid, and sends no raw numbers", async () => {
    const f = fakeFetch(gemini({ en: "This is a scam. Never enter a PIN to receive money.", ta: "இது மோசடி." }));
    const s = await summarize(r.risk, r.findings, { apiKey: "test", fetchImpl: f.fn });
    expect(s.source).toBe("gemini");
    expect(String(f.calls[0].init.body)).not.toContain("9000034567");
    expect((f.calls[0].init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test");
    expect(f.calls[0].url).not.toContain("test");
  });
  it("falls back on HTTP error, bad JSON, or a 'safe' summary for a HIGH message", async () => {
    expect((await summarize(r.risk, r.findings, { apiKey: "k", fetchImpl: fakeFetch({}, false).fn })).source).toBe("template");
    expect((await summarize(r.risk, r.findings, { apiKey: "k", fetchImpl: fakeFetch({ candidates: [] }).fn })).source).toBe("template");
    const safe = fakeFetch(gemini({ en: "This message looks safe.", ta: "x" }));
    expect((await summarize(r.risk, r.findings, { apiKey: "k", fetchImpl: safe.fn })).source).toBe("template");
  });
  it("falls back on timeout", async () => {
    const hang = (_u: string, init: RequestInit) =>
      new Promise<Response>((_, rej) => init.signal?.addEventListener("abort", () => rej(new Error("aborted"))));
    const s = await summarize(r.risk, r.findings, { apiKey: "k", fetchImpl: hang, timeoutMs: 50 });
    expect(s.source).toBe("template");
  });
});

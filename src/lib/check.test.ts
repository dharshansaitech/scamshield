import { describe, it, expect } from "vitest";
import { checkMessage, findingsForLlm, scoreRisk } from "./check";
import { redact } from "./redact";

describe("risk score", () => {
  it("is LOW with no findings", () => {
    expect(scoreRisk([]).risk).toBe("LOW");
  });
  it("is deterministic", () => {
    const t = "Dear SBI customer, your YONO account will be blocked today. Update PAN immediately: http://sbi-kyc-update.in/verify";
    const a = checkMessage(t, "9000012345");
    const b = checkMessage(t, "9000012345");
    expect(a.risk).toBe("HIGH");
    expect(a).toEqual(b);
  });
  it("genuine OTP SMS is LOW", () => {
    const r = checkMessage("OTP for transaction of Rs 1,250.00 at AMAZON on HDFC Bank card XX1234 is 482913. Do not share OTP with anyone.", "AX-HDFCBK-S");
    expect(r.risk).toBe("LOW");
  });
  it("builds a Chakshu draft and family text", () => {
    const r = checkMessage("Enter your UPI PIN to receive Rs 5,000", "9000067890");
    expect(r.actions.chakshuDraft).toContain("Sender: 9000067890");
    expect(r.actions.familyText.en).toContain("ScamShield");
    expect(r.actions.helpline.en).toContain("1930");
  });
});

describe("redaction", () => {
  it("removes phone, account, UPI id, OTP and long numbers", () => {
    const out = redact("Call +91 90000 34567, card XX1234, pay me@ybl, OTP 482913, ref 634512789012, Rs 5000");
    expect(out).not.toMatch(/34567|1234|me@ybl|482913|634512789012/);
    expect(out).toContain("[PHONE]");
    expect(out).toContain("[ACCOUNT]");
    expect(out).toContain("Rs 5000");
  });
  it("LLM payload has no raw numbers from the message", () => {
    const r = checkMessage("Dear consumer, power will be disconnected tonight. Contact officer 9000034567 immediately.", "9000023456");
    const payload = JSON.stringify(findingsForLlm(r.risk, r.findings));
    expect(payload).not.toMatch(/9000034567|9000023456/);
  });
});

describe("share text", () => {
  it("family warning text masks phone numbers", () => {
    const r = checkMessage("Your SBI account is blocked. Call customer care 9000034567 now to unblock.", "9000067890");
    expect(r.risk).not.toBe("LOW");
    expect(r.actions.familyText.en).not.toMatch(/9000034567/);
    expect(r.actions.familyText.ta).not.toMatch(/9000034567/);
  });
});

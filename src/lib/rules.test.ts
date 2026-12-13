import { describe, it, expect } from "vitest";
import { detectClaims, extractLinks, registrableDomain, ruleR1, ruleR2, ruleR3, ruleR4, ruleR5, ruleR6 } from "./rules";

const codes = (fs: { code: string }[]) => fs.map((f) => f.code);

describe("helpers", () => {
  it("finds links with and without scheme, skips UPI ids and amounts", () => {
    const links = extractLinks("Go to http://sbi-kyc-update.in/verify or tinyurl.com/abc. Pay helpme@ybl Rs 1,250.00 now.");
    expect(links.map((l) => l.host)).toEqual(["sbi-kyc-update.in", "tinyurl.com"]);
  });
  it("handles raw IP links", () => {
    const [l] = extractLinks("Redeem: http://103.21.58.14/axis/redeem");
    expect(l.isIp).toBe(true);
  });
  it("gets the registrable domain for .bank.in and lookalike subdomains", () => {
    expect(registrableDomain("retailnetbanking.icici.bank.in")).toBe("icici.bank.in");
    expect(registrableDomain("icicibank.com.secure-login.co")).toBe("secure-login.co");
  });
  it("detects brand and generic claims in English and Tamil", () => {
    expect(detectClaims("Dear SBI customer").map((c) => c.id)).toContain("sbi");
    expect(detectClaims("உங்கள் வங்கி கணக்கு").map((c) => c.id)).toContain("bank");
    expect(detectClaims("மின் இணைப்பு துண்டிக்கப்படும்").map((c) => c.id)).toContain("tneb");
  });
});

describe("R1 sender", () => {
  const sbi = detectClaims("SBI account");
  it("flags a bank claim from a 10-digit mobile", () => {
    expect(codes(ruleR1("9000012345", sbi))).toEqual(["R1_mobile"]);
  });
  it("flags a header without -S/-T/-G", () => {
    expect(codes(ruleR1("AX-SBIINB", sbi))).toEqual(["R1_header"]);
  });
  it("accepts a proper header", () => {
    expect(ruleR1("AX-SBIINB-S", sbi)).toEqual([]);
  });
  it("ignores personal messages with no organisation claim", () => {
    expect(ruleR1("9000012345", detectClaims("Da naalaiku class 9 mani ku"))).toEqual([]);
  });
  it("does not fire when only a payment app is mentioned (friends say GPay)", () => {
    expect(ruleR1("9000040404", detectClaims("GPay la 250 anupiten"))).toEqual([]);
  });
});

describe("R2 link domain", () => {
  it("flags a brand lookalike as critical", () => {
    const f = ruleR2(extractLinks("http://sbi-kyc-update.in/verify"), []);
    expect(codes(f)).toEqual(["R2_fake"]);
    expect(f[0].critical).toBe(true);
  });
  it("flags brand name hidden in a subdomain", () => {
    expect(codes(ruleR2(extractLinks("https://icicibank.com.secure-login.co/verify"), []))).toEqual(["R2_fake"]);
  });
  it("accepts official and legacy domains", () => {
    expect(ruleR2(extractLinks("https://www.sbi.bank.in/web and https://sbi.co.in"), detectClaims("SBI"))).toEqual([]);
    expect(ruleR2(extractLinks("https://retailnetbanking.icici.bank.in"), detectClaims("ICICI"))).toEqual([]);
  });
  it("flags a link that is not the claimed brand's site", () => {
    expect(codes(ruleR2(extractLinks("http://103.21.58.14/x"), detectClaims("Axis Bank points")))).toEqual(["R2_fake"]);
  });
  it("flags bait words in unknown domains", () => {
    expect(codes(ruleR2(extractLinks("http://amzn-refund-help.in"), []))).toEqual(["R2_bait"]);
  });
  it("leaves shorteners to R3", () => {
    expect(ruleR2(extractLinks("swig.gy/one"), [])).toEqual([]);
  });
});

describe("R3 hidden links", () => {
  it("shortener is low weight", () => {
    const f = ruleR3(extractLinks("tinyurl.com/sim-ekyc-in"));
    expect(codes(f)).toEqual(["R3_hidden"]);
    expect(f[0].points).toBe(1);
  });
  it("apk and raw IP", () => {
    expect(codes(ruleR3(extractLinks("http://pmkisan-gov.app/PMKisan.apk")))).toContain("R3_apk");
    expect(codes(ruleR3(extractLinks("http://103.21.58.14/axis")))).toEqual(["R3_hidden"]);
  });
  it("chat links", () => {
    expect(codes(ruleR3(extractLinks("WhatsApp: wa.me/919000090123")))).toEqual(["R3_chat"]);
  });
});

describe("R4 UPI", () => {
  it("PIN to receive", () => {
    expect(codes(ruleR4("Enter your UPI PIN to receive the amount"))).toEqual(["R4_pin"]);
  });
  it("collect request (Tanglish)", () => {
    expect(codes(ruleR4("collect request accept panni PIN podunga, appo dhaan amount varum"))).toContain("R4_collect");
  });
  it("scan QR to receive", () => {
    expect(codes(ruleR4("Scan this QR code and enter PIN to receive Rs 18,000"))).toContain("R4_pin");
  });
  it("bank warning about PIN is fine", () => {
    expect(ruleR4("SBI never asks for your OTP, PIN or password.")).toEqual([]);
  });
});

describe("R5 phone numbers", () => {
  it("flags an unknown mobile given as contact", () => {
    const text = "contact electricity officer 9000034567 immediately";
    expect(codes(ruleR5(text, detectClaims(text), []))).toEqual(["R5_number"]);
  });
  it("accepts an official helpline (TNEB Minnagam)", () => {
    const text = "EB complaint: call Minnagam 94987 94987";
    expect(ruleR5(text, detectClaims(text), [])).toEqual([]);
  });
  it("ignores toll-free numbers and UPI refs", () => {
    const text = "SBI: debited, UPI ref 634512789012. If not you, call 1800 1234.";
    expect(ruleR5(text, detectClaims(text), [])).toEqual([]);
  });
});

describe("R6 language", () => {
  it("OTP request is critical, OTP warning is not", () => {
    expect(codes(ruleR6("Please share the OTP so we can reverse it"))).toEqual(["R6_otp"]);
    expect(ruleR6("Do not share OTP with anyone.")).toEqual([]);
  });
  it("digital arrest", () => {
    expect(codes(ruleR6("You are under digital arrest."))).toContain("R6_arrest");
  });
  it("one urgent word is only 1 point", () => {
    const f = ruleR6("block card immediately via NetBanking");
    expect(f).toHaveLength(1);
    expect(f[0].points).toBe(1);
  });
  it("Tamil and Tanglish pressure words", () => {
    expect(codes(ruleR6("இன்று இரவு மின் இணைப்பு துண்டிக்கப்படும்"))).toEqual(["R6_pressure"]);
    expect(codes(ruleR6("Inniku night current cut aagum. Udane call pannunga"))).toEqual(["R6_pressure"]);
  });
  it("fee bait and secrecy", () => {
    expect(codes(ruleR6("pay processing fee Rs 9,999"))).toContain("R6_money");
    expect(codes(ruleR6("Appa kitta sollaadheenga"))).toContain("R6_secret");
  });
});

describe("Tamil wording for generic claims", () => {
  it("uses Tamil, not English, for a generic bank in the Tamil text", () => {
    const f = ruleR1("9000005566", detectClaims("உங்கள் வங்கி KYC காலாவதியானது"));
    expect(f[0].ta).toContain("ஒரு வங்கி");
    expect(f[0].ta).not.toContain("a bank");
    expect(f[0].en).toContain("a bank");
  });
});

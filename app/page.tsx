"use client";

import { useState } from "react";

type Lang = "en" | "ta";
type Bi = { en: string; ta: string };
type Finding = { rule: string; code: string; evidence: string; en: string; ta: string; points: number; critical: boolean };
type Result = {
  risk: "HIGH" | "MEDIUM" | "LOW";
  score: number;
  findings: Finding[];
  verdict: Bi;
  summary: Bi & { source: "gemini" | "template" };
  actions: { chakshuDraft: string; helpline: Bi; familyText: Bi };
};

const UI = {
  en: {
    title: "ScamShield",
    lead: "Paste a suspicious SMS or WhatsApp message. You'll see how risky it looks and exactly why.",
    message: "Message text",
    sender: "Sender (optional, e.g. AX-SBIINB-S or a phone number)",
    check: "Check message",
    checking: "Checking...",
    tryOne: "Try an example:",
    risk: { HIGH: "HIGH RISK", MEDIUM: "MEDIUM RISK", LOW: "LOW RISK" },
    why: "Why",
    none: "No warning signs found by the rules.",
    summary: "Summary",
    byAi: "Written by Gemini from the reasons above (it cannot change the risk).",
    byTemplate: "Fixed explanation (AI summary not used).",
    whatNow: "What to do",
    report: "Report on Chakshu (Sanchar Saathi)",
    copyDraft: "Copy report text",
    openChakshu: "Open sancharsaathi.gov.in/sfc",
    lost: "Money already sent?",
    family: "Warn your family",
    copyFamily: "Copy message for family",
    copied: "Copied",
    selectHint: "Text selected. Press Ctrl+C or long-press to copy",
    footer: "Checks run on fixed rules. The optional AI summary never sees your message, only the rule results. Nothing is stored.",
  },
  ta: {
    title: "ScamShield",
    lead: "சந்தேகமான SMS அல்லது WhatsApp செய்தியை இங்கே ஒட்டவும். அது எவ்வளவு ஆபத்தானது, ஏன் என்று காட்டும்.",
    message: "செய்தி",
    sender: "அனுப்புநர் (விருப்பம், எ.கா. AX-SBIINB-S அல்லது ஒரு தொலைபேசி எண்)",
    check: "சரிபார்க்கவும்",
    checking: "சரிபார்க்கிறது...",
    tryOne: "ஒரு எடுத்துக்காட்டு:",
    risk: { HIGH: "அதிக ஆபத்து", MEDIUM: "நடுத்தர ஆபத்து", LOW: "குறைந்த ஆபத்து" },
    why: "ஏன்",
    none: "விதிகளின்படி எச்சரிக்கை அறிகுறிகள் இல்லை.",
    summary: "சுருக்கம்",
    byAi: "மேலே உள்ள காரணங்களிலிருந்து Gemini எழுதியது (ஆபத்து நிலையை அது மாற்ற முடியாது).",
    byTemplate: "நிலையான விளக்கம் (AI சுருக்கம் பயன்படுத்தப்படவில்லை).",
    whatNow: "என்ன செய்ய வேண்டும்",
    report: "சக்ஷு (சஞ்சார் சாத்தி) தளத்தில் புகார்",
    copyDraft: "புகார் உரையை நகலெடு",
    openChakshu: "sancharsaathi.gov.in/sfc திற",
    lost: "ஏற்கனவே பணம் அனுப்பிவிட்டீர்களா?",
    family: "குடும்பத்தினரை எச்சரிக்கவும்",
    copyFamily: "குடும்பத்திற்கான செய்தியை நகலெடு",
    copied: "நகலெடுக்கப்பட்டது",
    selectHint: "உரை தேர்ந்தெடுக்கப்பட்டது. நகலெடுக்க Ctrl+C அழுத்தவும் அல்லது நீண்ட நேரம் அழுத்தவும்",
    footer: "சரிபார்ப்பு நிலையான விதிகளின்படி நடக்கிறது. விருப்ப AI சுருக்கம் உங்கள் செய்தியைப் பார்க்காது, விதி முடிவுகள் மட்டுமே அனுப்பப்படும். எதுவும் சேமிக்கப்படாது.",
  },
};

// Examples taken from the labelled test set (testing/test_messages.jsonl)
const SAMPLES = [
  { label: "EB power cut", sender: "9000023456", text: "Dear consumer, your electricity power will be disconnected tonight at 9.30 pm because previous month bill was not updated. Please contact electricity officer 9000034567 immediately." },
  { label: "UPI PIN", sender: "9000067890", text: "Congrats! You have received Rs 5,000 cashback from PhonePe. Enter your UPI PIN to receive the amount in your account." },
  { label: "Real bank OTP", sender: "AX-HDFCBK-S", text: "OTP for transaction of Rs 1,250.00 at AMAZON on HDFC Bank card XX1234 is 482913. Valid for 5 mins. Do not share OTP with anyone." },
  { label: "Tamil KYC", sender: "9000005566", text: "உங்கள் வங்கி கணக்கு இன்று முடக்கப்படும். KYC புதுப்பிக்க இந்த இணைப்பை கிளிக் செய்யவும்: http://kyc-bank-update.xyz" },
];

/** Copies with the Clipboard API. If that is blocked (old browser, no HTTPS), selects the text so the user can copy it by hand. */
async function copyText(text: string, preId: string): Promise<"copied" | "selected"> {
  try {
    if (!navigator.clipboard) throw new Error("no clipboard");
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    const el = document.getElementById(preId);
    const sel = window.getSelection();
    if (el && sel) {
      const range = document.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    return "selected";
  }
}

export default function Home() {
  const [lang, setLang] = useState<Lang>("en");
  const [text, setText] = useState("");
  const [sender, setSender] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState("");
  const t = UI[lang];

  async function check() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, sender }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else setResult(data);
    } catch {
      setError("Could not reach the server. Check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function doCopy(key: string, value: string) {
    const how = await copyText(value, `${key}-text`);
    setCopied(how === "copied" ? key : `${key}:manual`);
    setTimeout(() => setCopied(""), 4000);
  }

  return (
    <main>
      <div className="row lang" role="group" aria-label="Language">
        <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
        <button type="button" aria-pressed={lang === "ta"} onClick={() => setLang("ta")} lang="ta">தமிழ்</button>
      </div>

      <h1>{t.title}</h1>
      <p className="lead" lang={lang}>{t.lead}</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) check();
        }}
      >
        <label htmlFor="msg">{t.message}</label>
        <textarea id="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} required />
        <label htmlFor="sender">{t.sender}</label>
        <input id="sender" type="text" value={sender} onChange={(e) => setSender(e.target.value)} maxLength={40} autoComplete="off" />
        <div className="row">
          <button type="submit" disabled={loading || !text.trim()}>{loading ? t.checking : t.check}</button>
        </div>
      </form>

      <div className="row samples">
        <span>{t.tryOne}</span>
        {SAMPLES.map((s) => (
          <button
            key={s.label}
            type="button"
            className="secondary"
            onClick={() => {
              setText(s.text);
              setSender(s.sender);
              setResult(null);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {error && <p className="error" role="alert">{error}</p>}

        {result && (
          <section className="card" aria-label="Result" lang={lang}>
            <span className={`badge ${result.risk}`}>{t.risk[result.risk]}</span>
            <p><strong>{result.verdict[lang]}</strong></p>

            <h2>{t.why}</h2>
            {result.findings.length === 0 ? (
              <p>{t.none}</p>
            ) : (
              <ul className="evidence">
                {result.findings.map((f, i) => (
                  <li key={i}>
                    <span className="rule">{f.rule}</span>
                    {f[lang]}
                    <span className="quote" lang="und">&ldquo;{f.evidence}&rdquo;</span>
                  </li>
                ))}
              </ul>
            )}

            <h2>{t.summary}</h2>
            <p>{result.summary[lang]}</p>
            <p className="source">{result.summary.source === "gemini" ? t.byAi : t.byTemplate}</p>

            {result.risk !== "LOW" && (
              <>
                <h2>{t.whatNow}</h2>
                <h3>{t.report}</h3>
                <pre id="draft-text">{result.actions.chakshuDraft}</pre>
                <div className="row">
                  <button type="button" onClick={() => doCopy("draft", result.actions.chakshuDraft)}>
                    {copied === "draft" ? t.copied : copied === "draft:manual" ? t.selectHint : t.copyDraft}
                  </button>
                  <a href="https://sancharsaathi.gov.in/sfc/" target="_blank" rel="noopener noreferrer">{t.openChakshu}</a>
                </div>

                <h3>{t.lost}</h3>
                <p><strong>{result.actions.helpline[lang]}</strong></p>

                <h3>{t.family}</h3>
                <pre id="family-text">{result.actions.familyText[lang]}</pre>
                <div className="row">
                  <button type="button" onClick={() => doCopy("family", result.actions.familyText[lang])}>
                    {copied === "family" ? t.copied : copied === "family:manual" ? t.selectHint : t.copyFamily}
                  </button>
                </div>
              </>
            )}
          </section>
        )}
      </div>

      <footer lang={lang}>{t.footer}</footer>
    </main>
  );
}

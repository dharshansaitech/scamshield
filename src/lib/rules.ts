import data from "../data/brands.json";
import { TEMPLATES, fill } from "./templates";

export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6";

export interface Finding {
  rule: RuleId;
  code: keyof typeof TEMPLATES;
  points: number; // added to the risk score
  critical: boolean; // one critical finding makes the message HIGH on its own
  evidence: string; // the exact text from the message that triggered it
  en: string;
  ta: string;
}

export interface Claim {
  id: string;
  name: string;
  nameTa?: string; // Tamil wording for generic claims ("a bank")
  category: string;
  specific: boolean; // a named brand (SBI) vs a generic claim ("your bank")
}

export interface Link {
  raw: string;
  host: string;
  isIp: boolean;
}

type Brand = (typeof data.brands)[number];
const BRANDS: Brand[] = data.brands;

function make(
  rule: RuleId,
  code: keyof typeof TEMPLATES,
  points: number,
  evidence: string,
  vars: Record<string, string | undefined> = {},
  critical = false,
): Finding {
  const t = TEMPLATES[code];
  return { rule, code, points, critical, evidence, en: fill(t.en, vars), ta: fill(t.ta, { ...vars, brand: vars.brandTa ?? vars.brand }) };
}

// ---------- helpers ----------

export function detectClaims(text: string): Claim[] {
  const out: Claim[] = [];
  for (const b of BRANDS) {
    if (b.keywords.some((k) => new RegExp(k, "i").test(text))) {
      out.push({ id: b.id, name: b.name, category: b.category, specific: true });
    }
  }
  for (const g of data.genericClaims) {
    if (g.keywords.some((k) => new RegExp(k, "i").test(text))) {
      out.push({ id: g.id, name: g.name, nameTa: (g as { nameTa?: string }).nameTa, category: g.category, specific: false });
    }
  }
  return out;
}

const KNOWN_TLDS = new Set(
  "com in org net co xyz top cyou app me ly gy gov info online site link club live shop io ai biz cc tk ml ga cf gq icu vip buzz store click win support".split(" "),
);

const LINK_RE =
  /(https?:\/\/)?(www\.)?((?:\d{1,3}\.){3}\d{1,3}|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24})(\/[^\s]*)?/gi;

export function extractLinks(text: string): Link[] {
  const links: Link[] = [];
  for (const m of text.matchAll(LINK_RE)) {
    const idx = m.index ?? 0;
    const before = idx > 0 ? text[idx - 1] : " ";
    if (before === "@" || /[\w.]/.test(before)) continue; // email / UPI id / middle of a word
    const host = m[3].toLowerCase();
    const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
    const tld = host.split(".").pop() ?? "";
    const looksLikeLink = Boolean(m[1] || m[2] || m[4]) || KNOWN_TLDS.has(tld);
    if (!looksLikeLink) continue;
    if (isIp && !m[1] && !m[4]) continue; // a bare version number like 1.2.3.4
    links.push({ raw: m[0].replace(/[.,)]+$/, ""), host, isIp });
  }
  return links;
}

const TWO_PART_SUFFIXES = new Set([
  "co.in", "gov.in", "bank.in", "org.in", "net.in", "ac.in", "edu.in", "nic.in", "res.in", "firm.in", "gen.in", "ind.in", "co.uk", "com.au",
]);

export function registrableDomain(host: string): string {
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const lastTwo = parts.slice(-2).join(".");
  return TWO_PART_SUFFIXES.has(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
}

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

export function officialBrandFor(host: string): Brand | undefined {
  return BRANDS.find((b) => b.domains.some((d) => hostMatches(host, d)));
}

function inList(host: string, list: string[]): boolean {
  return list.some((d) => hostMatches(host, d));
}

function tokens(host: string): string[] {
  return host.split(/[.-]/).filter(Boolean);
}

function digitsOnly(s: string): string {
  return s.replace(/\D/g, "");
}

const MOBILE_RE = /(?<![\w\d])(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})(?![\d])/g;

const OFFICIAL_NUMBERS = new Set(
  BRANDS.flatMap((b) => b.helplines).map((n) => digitsOnly(n).slice(-10)),
);

// ---------- rules ----------

const CLAIM_CATEGORIES_NEEDING_HEADER = new Set(["bank", "govt", "utility", "telecom"]);

/** R1: claims to be a bank / govt / utility / telecom, but the sender is a mobile number or a header without -S/-T/-G. */
export function ruleR1(sender: string | undefined, claims: Claim[]): Finding[] {
  if (!sender) return [];
  const relevant = claims.filter((c) => CLAIM_CATEGORIES_NEEDING_HEADER.has(c.category));
  if (relevant.length === 0) return [];
  const picked = relevant.find((c) => c.specific) ?? relevant[0];
  const brand = picked.name;
  const brandTa = picked.nameTa;
  const s = sender.trim();
  const compact = s.replace(/[\s-]/g, "");
  if (/^(\+?91)?[6-9]\d{9}$/.test(compact)) {
    return [make("R1", "R1_mobile", 2, s, { brand, brandTa, sender: s })];
  }
  if (/^[A-Z]{2}-[A-Z0-9]{3,9}$/i.test(s)) {
    return [make("R1", "R1_header", 2, s, { brand, brandTa, sender: s })];
  }
  return [];
}

/** R2: link domain is not the official domain of the brand it claims or imitates. */
export function ruleR2(links: Link[], claims: Claim[]): Finding[] {
  const out: Finding[] = [];
  const specific = claims.find((c) => c.specific);
  for (const l of links) {
    if (inList(l.host, data.shorteners) || inList(l.host, data.chatLinks)) continue; // R3 handles these
    if (officialBrandFor(l.host)) continue;
    const toks = tokens(l.host);
    const imitated = BRANDS.find((b) =>
      toks.some((t) => b.domainTokens.some((dt) => t === dt || t.startsWith(dt))),
    );
    if (imitated) {
      out.push(make("R2", "R2_fake", 3, l.raw, { domain: l.host, brand: imitated.name, official: imitated.domains[0] }, true));
      continue;
    }
    if (specific) {
      const b = BRANDS.find((x) => x.id === specific.id)!;
      out.push(make("R2", "R2_fake", 3, l.raw, { domain: l.host, brand: b.name, official: b.domains[0] }));
      continue;
    }
    if (l.isIp) continue;
    const bait = toks.find((t) => data.baitTokens.includes(t));
    if (bait) out.push(make("R2", "R2_bait", 2, l.raw, { domain: l.host, word: bait }));
  }
  return out;
}

/** R3: shortened link, raw IP link, private chat link, or .apk download. */
export function ruleR3(links: Link[]): Finding[] {
  const out: Finding[] = [];
  for (const l of links) {
    if (/apk/i.test(l.raw)) out.push(make("R3", "R3_apk", 2, l.raw));
    if (l.isIp) out.push(make("R3", "R3_hidden", 2, l.raw, { domain: l.host }));
    else if (inList(l.host, data.shorteners)) out.push(make("R3", "R3_hidden", 1, l.raw, { domain: l.host }));
    else if (inList(l.host, data.chatLinks)) out.push(make("R3", "R3_chat", 1, l.raw, { domain: l.host }));
  }
  return out;
}

/** R4: UPI tricks - PIN to receive money, collect request, scan QR to receive. */
export function ruleR4(text: string): Finding[] {
  const out: Finding[] = [];
  const collect = text.match(/collect\s+request/i);
  if (collect) out.push(make("R4", "R4_collect", 4, collect[0], {}, true));
  const pin =
    text.match(/\bpin\b[^.!?]{0,40}?\b(to\s+receive|receive|varum|get\s+the\s+(amount|money))/i) ??
    text.match(/\b(receive|varum)\b[^.!?]{0,40}?\bpin\b/i) ??
    text.match(/scan[^.!?]{0,30}qr[^.!?]{0,60}?receive/i);
  if (pin) out.push(make("R4", "R4_pin", 4, pin[0], {}, true));
  return out;
}

/** R5: a mobile number given as a contact that is not on any official helpline list. */
export function ruleR5(text: string, claims: Claim[], links: Link[]): Finding[] {
  let clean = text;
  for (const l of links) clean = clean.replace(l.raw, " ");
  const out: Finding[] = [];
  const pickedClaim = claims.find((c) => c.specific) ?? claims[0];
  const brand = pickedClaim?.name;
  const brandTa = pickedClaim?.nameTa;
  for (const m of clean.matchAll(MOBILE_RE)) {
    const num = digitsOnly(m[1]);
    if (OFFICIAL_NUMBERS.has(num)) continue;
    const idx = m.index ?? 0;
    const around = clean.slice(Math.max(0, idx - 40), idx + m[0].length + 30);
    const contactWords = /call|contact|whatsapp|officer|number|அழைக்க|எண்/i.test(around);
    if (!brand && !contactWords) continue;
    out.push(make("R5", "R5_number", 2, m[0].trim(), { number: m[0].trim(), brand: brand ?? "any company", brandTa: brandTa ?? (brand ? undefined : "எந்த நிறுவனம்") }));
  }
  return out;
}

const PRESSURE = [
  /blocked today/i, /will be (blocked|suspended|deactivated|disconnected|returned)/i, /\bsuspended\b/i,
  /\btonight\b/i, /within \d+ (hours|hrs|mins?|minutes)/i, /in \d+ hours/i, /\bimmediately\b/i,
  /last warning/i, /legal action/i, /arrest warrant/i, /(pending|incomplete) e-?kyc|kyc (is )?pending|pending kyc|update kyc/i,
  /update pan|pan update/i, /permanent(ly)? block/i, /expires? today/i, /limited (seats|time)/i, /\burgent\b/i,
  /முடக்கப்படும்/, /துண்டிக்கப்படும்/, /உடனே/, /இன்று இரவு/, /இப்போதே/, /KYC புதுப்பிக்க/,
  /\budane\b/i, /current cut/i, /block aagum/i, /inniku night/i, /urgent ah/i,
];

const MONEY = [
  /(processing|clearance|registration) fee/i, /pay [^.]{0,20}fee/i, /you have won|\bwon rs|lottery/i, /பரிசு வென்றீர்கள்/,
  /refund [^.]{0,30}(approved|failed)|refund of rs/i, /guaranteed [^.]{0,20}returns?|\d+% returns/i,
  /earn rs|earn [^.]{0,20}daily|daily [^.]{0,20}earn/i, /part time job|no experience needed/i,
  /task bonus|free bonus|first task/i, /instant loan|without documents/i,
];

const SECRET = [/appa kitta sollaadheenga/i, /amma kitta sollaadheenga/i, /don'?t tell (anyone|your family|your parents)/i, /keep (this|it) secret/i, /யாரிடமும் சொல்ல வேண்டாம்/];

/** R6: urgency/threat language, OTP requests, "digital arrest", fee/easy-money bait, secrecy. */
export function ruleR6(text: string): Finding[] {
  const out: Finding[] = [];

  const otp = /(share|send|tell|give|forward)\s+(me\s+)?(the\s+|your\s+|that\s+)?otp/i.exec(text);
  if (otp) {
    const before = text.slice(Math.max(0, otp.index - 15), otp.index).toLowerCase();
    if (!/\b(not|never|don'?t|dont)\b/.test(before)) out.push(make("R6", "R6_otp", 4, otp[0], {}, true));
  }

  const arrest = text.match(/digital arrest|டிஜிட்டல் கைது/i);
  if (arrest) out.push(make("R6", "R6_arrest", 4, arrest[0], {}, true));

  const money = MONEY.map((r) => text.match(r)?.[0]).find(Boolean);
  if (money) out.push(make("R6", "R6_money", 2, money, { phrase: money }));

  const secret = SECRET.map((r) => text.match(r)?.[0]).find(Boolean);
  if (secret) out.push(make("R6", "R6_secret", 2, secret, { phrase: secret }));

  const phrases = [...new Set(PRESSURE.map((r) => text.match(r)?.[0]).filter((x): x is string => Boolean(x)))];
  if (phrases.length > 0) {
    const shown = phrases.slice(0, 2).join('", "');
    // one urgent word alone is weak (real fraud alerts say "immediately" too), so cap at 1 point for one phrase
    out.push(make("R6", "R6_pressure", Math.min(2, phrases.length), shown, { phrase: shown }));
  }
  return out;
}

export function runRules(text: string, sender?: string): { findings: Finding[]; claims: Claim[]; links: Link[] } {
  const claims = detectClaims(text);
  const links = extractLinks(text);
  const findings = [
    ...ruleR1(sender, claims),
    ...ruleR2(links, claims),
    ...ruleR3(links),
    ...ruleR4(text),
    ...ruleR5(text, claims, links),
    ...ruleR6(text),
  ];
  return { findings, claims, links };
}

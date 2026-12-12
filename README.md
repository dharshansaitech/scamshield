# ScamShield

Live: https://scamshield-tn.vercel.app

ScamShield checks a suspicious SMS or WhatsApp message and tells you, in English or Tamil, why it looks like a scam. It is meant for people who get "KYC expiring" or "electricity will be cut tonight" messages and are not sure what to do.

## What it does

- You paste a message (and the sender, if you have it) and press Check.
- Six fixed rules look at it:
  - R1: sender is a normal mobile number or a wrong header, but the message claims to be a bank or company
  - R2: link domain imitates a known brand, or uses bait words like "kyc" or "refund"
  - R3: hidden or risky links (shorteners, raw IP addresses, .apk files, WhatsApp/Telegram links)
  - R4: asks for a UPI PIN, or uses "collect request" tricks
  - R5: asks you to call a mobile number for "customer care"
  - R6: urgency, threats, OTP requests, "digital arrest", easy-money or fee bait
- The rules add up to a score and a risk level (LOW / MEDIUM / HIGH). The same message always gets the same result.
- The result card shows the risk, the evidence from the message, and a plain explanation in English and Tamil.
- For MEDIUM and HIGH there are next steps: a report draft for Chakshu (Sanchar Saathi) you can copy, the 1930 cyber-crime helpline advice if money was already sent, and a short warning text to send to family.
- The family warning text masks phone, account and OTP numbers, since it gets forwarded. The Chakshu draft keeps the message as it is (the report needs the scammer's number and link) and reminds you to remove your own OTP or account number.
- Nothing is stored. The server log only records the risk level and rule codes.

### About the optional AI summary

If `GEMINI_API_KEY` is set, MEDIUM and LOW results can get a short Gemini summary. Gemini never sees the message. It only gets the risk level, the rule codes and my fixed template sentences (with blanks not filled in), so a scammer cannot put instructions in the message to steer it. HIGH results always use the fixed text. The reply is thrown away and the fixed text is used if it is late (6 s), does not contain the risk word, or says anything reassuring ("safe", "genuine") or tells the user to pay, call, click or visit something, in English or Tamil. Without a key the app works the same, with fixed text only.

## Run it

Needs Node 20 or newer.

```
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run eval       # runs the rules on testing/test_messages.jsonl and writes testing/eval_results.md
npm run build
```

Optional: copy `.env.example` to `.env.local` and add your own Gemini key.

## Eval numbers

From `npm run eval` on 12 Dec 2026 (rules only, no AI), on 44 hand-written test messages (27 scam, 17 genuine):

| Counted as scam | Precision | Recall | Accuracy | False positives |
|---|---|---|---|---|
| MEDIUM or HIGH | 100.0% | 96.3% (26/27) | 97.7% | 0 of 17 |
| HIGH only | 100.0% | 85.2% (23/27) | 90.9% | 0 of 17 |

The one miss is a friendly "wrong number" opener with no link, no number and no ask, which these rules cannot catch. The set is small and was hand-written before the event, so treat these numbers as a sanity check, not real-world accuracy. Full table: `../../testing/eval_results.md`.

## Limitations

- Rules only know the brands and patterns in `src/data/brands.json`. New scam styles will get through.
- Slow scams that start with normal chat (wrong number, investment groups) are mostly missed.
- No screenshot or image reading. You have to paste text.
- Risk weights were set by hand on the same small test set, so the eval numbers are probably a bit optimistic.
- The Tamil text still needs a proofread by a native reader.
- It is not a replacement for reporting. It only helps people decide and gives them the right report links.

## AI assistance

I used Claude (Anthropic) as a coding assistant for parts of the code, tests and this README. I checked the results by running the tests, the build and the eval script.

The test messages and brand/helpline list were prepared before the event as data. All code was written on 12 Dec 2026 during the event.

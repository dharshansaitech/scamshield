// Fixed explanation lines. Most come from research/explanation_templates.md (reviewed before the event).
// Lines marked NEW were written on event day and still need a Tamil proofread.

export type Lang = "en" | "ta";
export type Risk = "HIGH" | "MEDIUM" | "LOW";

type T = { en: string; ta: string };

export const TEMPLATES: Record<string, T> = {
  R1_mobile: {
    en: "Says it's from {brand}, but it came from an ordinary mobile number ({sender}). Real bank and government SMS come from a short sender name ending in -S, -T or -G.",
    ta: "இது {brand}-இலிருந்து வந்ததாக சொல்கிறது, ஆனால் சாதாரண மொபைல் எண்ணிலிருந்து ({sender}) வந்துள்ளது. உண்மையான வங்கி மற்றும் அரசு SMS-கள் -S, -T அல்லது -G என முடியும் பெயரில் வரும்.",
  },
  // NEW
  R1_header: {
    en: "Says it's from {brand}, but the sender name ({sender}) does not end in -S, -T or -G like real bank and government SMS do.",
    ta: "இது {brand}-இலிருந்து வந்ததாக சொல்கிறது, ஆனால் அனுப்புநர் பெயர் ({sender}) -S, -T அல்லது -G என முடியவில்லை. உண்மையான வங்கி மற்றும் அரசு SMS-கள் அப்படி முடியும்.",
  },
  R2_fake: {
    en: "The link goes to {domain}, which is not {brand}'s official website ({official}).",
    ta: "இந்த இணைப்பு {domain} என்ற தளத்திற்கு செல்கிறது. இது {brand}-இன் அதிகாரப்பூர்வ தளம் ({official}) அல்ல.",
  },
  // NEW
  R2_bait: {
    en: "The link goes to {domain}. Its name uses words like \"{word}\" to look official, but it is not a known official website.",
    ta: "இந்த இணைப்பு {domain} என்ற தளத்திற்கு செல்கிறது. அதிகாரப்பூர்வமாக தோன்ற \"{word}\" போன்ற சொற்களை பயன்படுத்துகிறது, ஆனால் இது அதிகாரப்பூர்வ தளம் அல்ல.",
  },
  R3_hidden: {
    en: "The link is shortened or hidden ({domain}), so you can't see where it really goes.",
    ta: "இந்த இணைப்பு சுருக்கப்பட்டு அல்லது மறைக்கப்பட்டுள்ளது ({domain}). அது உண்மையில் எங்கே செல்கிறது என்று தெரியாது.",
  },
  // NEW
  R3_chat: {
    en: "The link takes you to a private WhatsApp or Telegram chat ({domain}). Scammers move people to chats where nobody checks them.",
    ta: "இந்த இணைப்பு ஒரு தனிப்பட்ட WhatsApp அல்லது Telegram உரையாடலுக்கு ({domain}) அழைத்துச் செல்கிறது. யாரும் கண்காணிக்காத இடத்திற்கு மோசடிக்காரர்கள் அழைப்பார்கள்.",
  },
  R3_apk: {
    en: "It asks you to install an app file (.apk) from a link. Only install apps from the Play Store.",
    ta: "இணைப்பிலிருந்து ஒரு செயலி கோப்பை (.apk) நிறுவச் சொல்கிறது. Play Store-இலிருந்து மட்டுமே செயலிகளை நிறுவவும்.",
  },
  R4_pin: {
    en: "You never need to enter your UPI PIN to RECEIVE money. A PIN is only for sending money.",
    ta: "பணம் பெற UPI PIN தேவையே இல்லை. PIN பணம் அனுப்ப மட்டுமே.",
  },
  R4_collect: {
    en: "A \"collect request\" takes money out of your account. Don't approve it if you're expecting to receive money.",
    ta: "\"Collect request\" உங்கள் கணக்கிலிருந்து பணத்தை எடுக்கும். பணம் வர வேண்டும் என்றால் அதை ஏற்க வேண்டாம்.",
  },
  R5_number: {
    en: "The phone number in the message ({number}) is not {brand}'s official helpline.",
    ta: "இந்த செய்தியில் உள்ள எண் ({number}) {brand}-இன் அதிகாரப்பூர்வ உதவி எண் அல்ல.",
  },
  R6_pressure: {
    en: "It's rushing or scaring you (\"{phrase}\"). Scammers create panic so you act without thinking.",
    ta: "இது உங்களை அவசரப்படுத்துகிறது அல்லது பயமுறுத்துகிறது (\"{phrase}\"). யோசிக்காமல் செயல்பட வைக்கவே மோசடிக்காரர்கள் பதற்றம் உண்டாக்குகிறார்கள்.",
  },
  R6_otp: {
    en: "It asks for an OTP. No bank, company or officer will ever ask for your OTP.",
    ta: "இது OTP கேட்கிறது. எந்த வங்கியும் அதிகாரியும் உங்கள் OTP-ஐ ஒருபோதும் கேட்க மாட்டார்கள்.",
  },
  R6_arrest: {
    en: "There is no such thing as \"digital arrest\". Police don't arrest people over video calls.",
    ta: "\"டிஜிட்டல் கைது\" என்று எதுவும் இல்லை. காவல்துறை வீடியோ அழைப்பில் யாரையும் கைது செய்யாது.",
  },
  // NEW
  R6_money: {
    en: "It promises easy money or asks you to pay a fee first (\"{phrase}\"). Real prizes, jobs and refunds never ask for a fee.",
    ta: "இது எளிதான பணம் தருவதாக சொல்கிறது அல்லது முதலில் கட்டணம் கேட்கிறது (\"{phrase}\"). உண்மையான பரிசு, வேலை, பணத்திருப்பம் எதற்கும் கட்டணம் கேட்க மாட்டார்கள்.",
  },
  // NEW
  R6_secret: {
    en: "It asks you to keep this secret (\"{phrase}\"). Scammers do this so family can't stop you.",
    ta: "இதை ரகசியமாக வைக்கச் சொல்கிறது (\"{phrase}\"). குடும்பத்தினர் தடுக்கக் கூடாது என்பதற்காகவே மோசடிக்காரர்கள் இப்படிச் சொல்வார்கள்.",
  },
};

export const VERDICT: Record<Risk, T> = {
  HIGH: {
    en: "Very likely a scam. Don't click, call, pay or share anything.",
    ta: "இது பெரும்பாலும் மோசடி. எதையும் கிளிக் செய்யவோ, அழைக்கவோ, பணம் அனுப்பவோ, பகிரவோ வேண்டாம்.",
  },
  MEDIUM: {
    en: "Be careful. Check directly with the company using their official app or number.",
    ta: "கவனமாக இருங்கள். நிறுவனத்தின் அதிகாரப்பூர்வ செயலி அல்லது எண் மூலம் நேரடியாக சரிபார்க்கவும்.",
  },
  LOW: {
    en: "No warning signs found. This doesn't guarantee it's safe.",
    ta: "எச்சரிக்கை அறிகுறிகள் எதுவும் இல்லை. இருந்தாலும் இது முழுமையாக பாதுகாப்பானது என்று உறுதி இல்லை.",
  },
};

export const ACTIONS = {
  report: {
    en: "Report this message on Sanchar Saathi (Chakshu): sancharsaathi.gov.in/sfc",
    ta: "இந்த செய்தியை சஞ்சார் சாத்தி (சக்ஷு) தளத்தில் புகார் செய்யவும்: sancharsaathi.gov.in/sfc",
  },
  moneyLost: {
    en: "Already lost money? Call 1930 immediately or report at cybercrime.gov.in",
    ta: "ஏற்கனவே பணம் இழந்தீர்களா? உடனே 1930-ஐ அழைக்கவும் அல்லது cybercrime.gov.in-இல் புகார் செய்யவும்.",
  },
  family: {
    en: "Got this message — ScamShield says it's likely a scam. Please don't click it.",
    ta: "இந்த செய்தி வந்தது — இது மோசடியாக இருக்கலாம் என்று ScamShield சொல்கிறது. கிளிக் செய்ய வேண்டாம்.",
  },
};

export function fill(s: string, vars: Record<string, string | undefined>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

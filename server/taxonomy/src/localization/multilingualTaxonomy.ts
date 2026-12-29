import { SUPPORTED_LANGUAGES } from '../../../../packages/i18n-heritage/dist/index.js';
import type { LocalizedTaxonomyEntry, TaxonomyNode } from '../contracts/types.js';

/**
 * Curated terminology overlays keyed by canonical taxonomy node ID and ISO/BCP-47
 * language code. Only vetted business terminology is marked `verified_terminology`;
 * common Indian entrepreneurial loanwords / transliterations are marked
 * `common_transliteration`; all missing translations fall back transparently to
 * the English canonical label (`english_fallback`).
 */
const VERIFIED_TAXONOMY_LOCALIZATIONS: Record<
  string,
  Record<string, Omit<LocalizedTaxonomyEntry, 'languageCode'>>
> = {
  'vep.sec.agriculture': {
    hi: { label: 'कृषि एवं संबद्ध क्षेत्र', status: 'verified_terminology' },
    ta: { label: 'வேளாண்மை மற்றும் சார்ந்த துறைகள்', status: 'verified_terminology' },
    mr: { label: 'कृषी आणि संलग्न क्षेत्रे', status: 'common_transliteration' },
    gu: { label: 'કૃષિ અને સંલગ્ન ક્ષેત્રો', status: 'common_transliteration' },
  },
  'vep.sec.food_beverage': {
    hi: { label: 'खाद्य एवं पेय प्रसंस्करण', status: 'verified_terminology' },
    ta: { label: 'உணவு மற்றும் பானம் பதப்படுத்தல்', status: 'verified_terminology' },
  },
  'vep.sec.textiles_leather': {
    hi: { label: 'वस्त्र, परिधान एवं चर्म उद्योग', status: 'verified_terminology' },
    ta: { label: 'ஜவுளி, ஆடை மற்றும் தோல் தொழில்', status: 'verified_terminology' },
    gu: { label: 'કાપડ અને વસ્ત્ર ઉદ્યોગ', status: 'common_transliteration' },
  },
  'vep.sec.manufacturing': {
    hi: { label: 'विनिर्माण एवं औद्योगिक उत्पादन', status: 'verified_terminology' },
    ta: { label: 'உற்பத்தி மற்றும் தொழில்துறை', status: 'verified_terminology' },
  },
  'vep.sec.trade_commerce': {
    hi: { label: 'व्यापार, खुदरा, थोक एवं ई-कॉमर्स', status: 'verified_terminology' },
    ta: { label: 'வணிகம், சில்லறை மற்றும் மொத்த விற்பனை', status: 'verified_terminology' },
  },
  'vep.sec.logistics': {
    hi: { label: 'परिवहन, भंडारण एवं रसद', status: 'verified_terminology' },
    ta: { label: 'போக்குவரத்து மற்றும் சரக்கு சேமிப்பு', status: 'verified_terminology' },
  },
  'vep.sec.finance_professional': {
    hi: { label: 'वित्तीय एवं व्यावसायिक सेवाएं', status: 'verified_terminology' },
    ta: { label: 'நிதி மற்றும் தொழில்முறை சேவைகள்', status: 'verified_terminology' },
  },
  'vep.sec.it_digital': {
    hi: { label: 'सूचना प्रौद्योगिकी एवं सॉफ्टवेयर', status: 'verified_terminology' },
    ta: { label: 'தகவல் தொழில்நுட்பம் மற்றும் மென்பொருள்', status: 'verified_terminology' },
  },
  'vep.act.dairy_farming': {
    hi: { label: 'डेयरी पालन एवं दुग्ध उत्पादन', transliteration: 'Dairy Palan', status: 'verified_terminology' },
    ta: { label: 'பால் பண்ணை தொழில்', status: 'verified_terminology' },
  },
  'vep.act.bakery_confectionery': {
    hi: { label: 'बेकरी एवं कन्फेक्शनरी निर्माण', transliteration: 'Bakery Udyog', status: 'common_transliteration' },
    ta: { label: 'பேக்கரி மற்றும் இனிப்பு தயாரிப்பு', status: 'verified_terminology' },
  },
  'vep.act.wholesale_grocery': {
    hi: { label: 'थोक किराना एवं खाद्य सामग्री व्यापार', transliteration: 'Thok Kirana Vyapar', status: 'common_transliteration' },
    ta: { label: 'மொத்த மளிகை வணிகம்', status: 'verified_terminology' },
  },
  'vep.act.retail_grocery_kirana': {
    hi: { label: 'किराना एवं दैनिक उपभोग खुदरा दुकान', transliteration: 'Kirana Dukaan', status: 'common_transliteration' },
    ta: { label: 'மளிகை சில்லறை கடை', status: 'verified_terminology' },
  },
  'vep.act.handloom_weaving': {
    hi: { label: 'हथकरघा बुनाई एवं हस्तशिल्प', transliteration: 'Hathkargha Bunkar', status: 'verified_terminology' },
    ta: { label: 'கைத்தறி நெசவு தொழில்', status: 'verified_terminology' },
  },
  'vep.act.custom_software_saas': {
    hi: { label: 'सॉफ्टवेयर विकास एवं डिजिटल उत्पाद', status: 'verified_terminology' },
    ta: { label: 'மென்பொருள் உருவாக்கம்', status: 'verified_terminology' },
  },
};

export function listSupportedTaxonomyLanguages() {
  return SUPPORTED_LANGUAGES;
}

export function normalizeLanguageCode(rawLocale: string | null | undefined): string {
  const clean = (rawLocale ?? 'en-IN').trim().toLowerCase();
  if (!clean || clean === 'en' || clean.startsWith('en-')) return 'en-IN';
  const base = clean.split('-')[0] ?? 'en';
  const match = SUPPORTED_LANGUAGES.find(
    (l) => l.code.toLowerCase() === clean || l.code.toLowerCase() === base,
  );
  return match ? match.code : 'en-IN';
}

/**
 * Resolves a localized label for a canonical taxonomy node without ever fabricating
 * unverified official translations. Falls back cleanly to English canonical label.
 */
export function resolveLocalizedTaxonomyLabel(
  node: Pick<TaxonomyNode, 'id' | 'canonicalName' | 'description'>,
  rawLocale?: string,
): LocalizedTaxonomyEntry {
  const langCode = normalizeLanguageCode(rawLocale);
  if (langCode === 'en-IN') {
    return {
      languageCode: 'en-IN',
      label: node.canonicalName,
      description: node.description,
      status: 'verified_terminology',
    };
  }

  const perNode = VERIFIED_TAXONOMY_LOCALIZATIONS[node.id];
  const entry = perNode?.[langCode] ?? perNode?.[langCode.split('-')[0] ?? ''];
  if (entry) {
    return {
      languageCode: langCode,
      label: entry.label,
      description: entry.description ?? node.description,
      transliteration: entry.transliteration,
      status: entry.status,
    };
  }

  return {
    languageCode: langCode,
    label: node.canonicalName,
    description: node.description,
    status: 'english_fallback',
  };
}

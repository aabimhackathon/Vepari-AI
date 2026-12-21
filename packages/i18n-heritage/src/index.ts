export const VEPARI_HERITAGE_PALETTE = {
  deepBrown: '#3B2F2A',
  heritageGold: '#C8A96B',
  antiqueBronzeText: '#7D622D',
  oliveGreen: '#5A6B4F',
  terracotta: '#B45B4A',
  warmBeige: '#F2E8D6',
  ivoryWhite: '#FAF7F2',
  darkCanvas: '#1F1815',
  darkSurface: '#2B221E',
  darkText: '#F2E8D6',
} as const;

export const VEPARI_TYPOGRAPHY = {
  editorialEnglish: "'Lora', Georgia, serif",
  wordmarkDisplay: "'Cinzel', Georgia, serif",
  tamilPrimary: "'Noto Sans Tamil', 'Nirmala UI', 'Noto Sans', sans-serif",
  monoTabular: "'IBM Plex Mono', monospace",
} as const;

export interface SupportedLanguage {
  readonly code: string;
  readonly englishName: string;
  readonly nativeName: string;
  readonly direction: 'ltr' | 'rtl';
  readonly verificationTier: 1 | 2 | 3;
}

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  { code: 'en-IN', englishName: 'English (India)', nativeName: 'English', direction: 'ltr', verificationTier: 1 },
  { code: 'ta', englishName: 'Tamil', nativeName: 'தமிழ்', direction: 'ltr', verificationTier: 1 },
  { code: 'hi', englishName: 'Hindi', nativeName: 'हिन्दी', direction: 'ltr', verificationTier: 2 },
  { code: 'bn', englishName: 'Bengali', nativeName: 'বাংলা', direction: 'ltr', verificationTier: 2 },
  { code: 'te', englishName: 'Telugu', nativeName: 'తెలుగు', direction: 'ltr', verificationTier: 2 },
  { code: 'mr', englishName: 'Marathi', nativeName: 'मराठी', direction: 'ltr', verificationTier: 2 },
  { code: 'gu', englishName: 'Gujarati', nativeName: 'ગુજરાતી', direction: 'ltr', verificationTier: 2 },
  { code: 'kn', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', direction: 'ltr', verificationTier: 2 },
  { code: 'ml', englishName: 'Malayalam', nativeName: 'മലയാളം', direction: 'ltr', verificationTier: 2 },
  { code: 'or', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', direction: 'ltr', verificationTier: 2 },
  { code: 'pa', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', direction: 'ltr', verificationTier: 2 },
  { code: 'as', englishName: 'Assamese', nativeName: 'অসমীয়া', direction: 'ltr', verificationTier: 3 },
  { code: 'ur', englishName: 'Urdu', nativeName: 'اردو', direction: 'rtl', verificationTier: 2 },
  { code: 'ks', englishName: 'Kashmiri', nativeName: 'کٲشُر', direction: 'rtl', verificationTier: 3 },
  { code: 'sd', englishName: 'Sindhi', nativeName: 'سنڌي', direction: 'rtl', verificationTier: 3 },
  { code: 'kok', englishName: 'Konkani', nativeName: 'कोंकणी', direction: 'ltr', verificationTier: 3 },
  { code: 'mai', englishName: 'Maithili', nativeName: 'मैथिली', direction: 'ltr', verificationTier: 3 },
  { code: 'mni', englishName: 'Manipuri', nativeName: 'ꯃꯩꯇꯩꯂꯣꯟ', direction: 'ltr', verificationTier: 3 },
  { code: 'ne', englishName: 'Nepali', nativeName: 'नेपाली', direction: 'ltr', verificationTier: 3 },
  { code: 'sa', englishName: 'Sanskrit', nativeName: 'संस्कृतम्', direction: 'ltr', verificationTier: 3 },
  { code: 'brx', englishName: 'Bodo', nativeName: 'बरʼ', direction: 'ltr', verificationTier: 3 },
  { code: 'doi', englishName: 'Dogri', nativeName: 'डोगरी', direction: 'ltr', verificationTier: 3 },
  { code: 'sat', englishName: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', direction: 'ltr', verificationTier: 3 },
] as const;

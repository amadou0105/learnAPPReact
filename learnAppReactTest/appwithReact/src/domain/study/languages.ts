export const STUDY_LANGUAGE_OPTIONS = [
  { code: "en-US", label: "Anglais", rtl: false },
  { code: "fr-FR", label: "Francais", rtl: false },
  { code: "es-ES", label: "Espagnol", rtl: false },
  { code: "nl-NL", label: "Neerlandais", rtl: false },
  { code: "ar-SA", label: "Arabe", rtl: true },
  { code: "de-DE", label: "Allemand", rtl: false },
  { code: "it-IT", label: "Italien", rtl: false },
  { code: "pt-BR", label: "Portugais", rtl: false },
  { code: "ru-RU", label: "Russe", rtl: false },
  { code: "tr-TR", label: "Turc", rtl: false },
  { code: "ja-JP", label: "Japonais", rtl: false },
  { code: "ko-KR", label: "Coreen", rtl: false },
  { code: "zh-CN", label: "Chinois", rtl: false }
] as const;

export type SupportedStudyLanguageCode = (typeof STUDY_LANGUAGE_OPTIONS)[number]["code"];

const LANGUAGE_BY_CODE = new Map(
  STUDY_LANGUAGE_OPTIONS.map((language) => [language.code, language])
);

function normalizeLanguageCode(value: string) {
  return value.toLowerCase().replace(/_/g, "-");
}

export function isSupportedStudyLanguageCode(value: unknown): value is SupportedStudyLanguageCode {
  return typeof value === "string" && LANGUAGE_BY_CODE.has(value as SupportedStudyLanguageCode);
}

export function getStudyLanguageDirection(languageCode?: SupportedStudyLanguageCode) {
  return languageCode && LANGUAGE_BY_CODE.get(languageCode)?.rtl ? "rtl" : "auto";
}

export function detectStudyLanguageCode(text: string): SupportedStudyLanguageCode {
  const normalized = text.trim().toLowerCase();

  if (!normalized) {
    return "en-US";
  }

  if (/[\u0600-\u06ff]/.test(normalized)) {
    return "ar-SA";
  }

  if (/[\u3040-\u30ff]/.test(normalized)) {
    return "ja-JP";
  }

  if (/[\uac00-\ud7af]/.test(normalized)) {
    return "ko-KR";
  }

  if (/[\u0400-\u04ff]/.test(normalized)) {
    return "ru-RU";
  }

  if (/[\u4e00-\u9fff]/.test(normalized)) {
    return "zh-CN";
  }

  if (/[ğışçöü]/.test(normalized) || /\b(bir|ve|icin|degil|hangi|kelime)\b/.test(normalized)) {
    return "tr-TR";
  }

  if (/[äöüß]/.test(normalized) || /\b(der|die|das|und|nicht|ist|ein|eine)\b/.test(normalized)) {
    return "de-DE";
  }

  if (/[ãõ]/.test(normalized) || /\b(uma|voce|com|para|nao|que|como)\b/.test(normalized)) {
    return "pt-BR";
  }

  if (/[ñ¡¿]/.test(normalized) || /\b(el|la|los|las|una|uno|para|con|como|que)\b/.test(normalized)) {
    return "es-ES";
  }

  if (/[éèêëàâîïôùûüçœ]/.test(normalized) || /\b(le|la|les|des|une|pour|avec|est|dans|chapitre)\b/.test(normalized)) {
    return "fr-FR";
  }

  if (/\b(de|het|een|ik|jij|wij|niet|met|voor)\b/.test(normalized)) {
    return "nl-NL";
  }

  if (/\b(il|lo|gli|che|con|per|una|uno|sono|ciao)\b/.test(normalized)) {
    return "it-IT";
  }

  return "en-US";
}

export function resolveStudyLanguageCode(text: string, languageCode?: SupportedStudyLanguageCode) {
  return languageCode ?? detectStudyLanguageCode(text);
}

export function findBestSpeechVoice(
  voices: SpeechSynthesisVoice[],
  languageCode: SupportedStudyLanguageCode
) {
  const normalizedTarget = normalizeLanguageCode(languageCode);
  const targetBase = normalizedTarget.split("-")[0];

  return (
    voices.find((voice) => normalizeLanguageCode(voice.lang) === normalizedTarget) ??
    voices.find((voice) => normalizeLanguageCode(voice.lang).startsWith(`${targetBase}-`)) ??
    voices.find((voice) => normalizeLanguageCode(voice.lang) === targetBase)
  );
}

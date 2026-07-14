export const LANGUAGE_OPTIONS = [
  { code: "eng", label: "English" },
  { code: "cmn", label: "中文（普通话）" },
  { code: "jpn", label: "日本語" },
  { code: "kor", label: "한국어" },
  { code: "fra", label: "Français" },
  { code: "deu", label: "Deutsch" },
  { code: "spa", label: "Español" },
  { code: "rus", label: "Русский" },
] as const;

export const SUPPORTED_LANGUAGE_CODES = LANGUAGE_OPTIONS.map(option => option.code);

export function getLanguageLabel(code: string): string {
  return LANGUAGE_OPTIONS.find(option => option.code === code)?.label ?? code;
}

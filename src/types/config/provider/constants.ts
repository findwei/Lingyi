/* ──────────────────────────────
   Provider type constants
   ────────────────────────────── */

export const NON_API_TRANSLATE_PROVIDERS = [
  "google-translate",
  "microsoft-translate",
] as const;

export const PURE_TRANSLATE_PROVIDERS = [
  ...NON_API_TRANSLATE_PROVIDERS,
  "deeplx",
  "deepl",
] as const;

export const NON_CUSTOM_LLM_PROVIDER_TYPES = [
  "openai",
  "azure",
  "deepseek",
  "google",
  "anthropic",
  "xai",
  "bedrock",
  "groq",
  "deepinfra",
  "mistral",
  "togetherai",
  "cohere",
  "fireworks",
  "cerebras",
  "replicate",
  "perplexity",
  "vercel",
  "alibaba",
  "moonshotai",
  "huggingface",
] as const;

export const CUSTOM_LLM_PROVIDER_TYPES = [
  "atlascloud",
  "siliconflow",
  "tensdaq",
  "volcengine",
  "openai-compatible",
  "openrouter",
  "minimax",
  "mimo",
  "ollama",
] as const;

export const LLM_PROVIDER_TYPES = [
  ...NON_CUSTOM_LLM_PROVIDER_TYPES,
  ...CUSTOM_LLM_PROVIDER_TYPES,
] as const;

export const PURE_API_PROVIDER_TYPES = ["deeplx", "deepl"] as const;

export const API_PROVIDER_TYPES = [
  ...LLM_PROVIDER_TYPES,
  ...PURE_API_PROVIDER_TYPES,
] as const;

export const TRANSLATE_PROVIDER_TYPES = [
  ...API_PROVIDER_TYPES,
  ...NON_API_TRANSLATE_PROVIDERS,
] as const;

export const TOP_LEVEL_REASONING_PROVIDER_TYPES = [
  "openai",
  "deepseek",
  "google",
  "anthropic",
  "xai",
  "bedrock",
  "groq",
  "fireworks",
] as const;

export const AI_SDK_REASONING_VALUES = ["none", "auto", "force"] as const;

// ── type aliases ──
export type NonAPIProviderTypes = (typeof NON_API_TRANSLATE_PROVIDERS)[number];
export type PureTranslateProviderTypes = (typeof PURE_TRANSLATE_PROVIDERS)[number];
export type NonCustomLLMProviderTypes = (typeof NON_CUSTOM_LLM_PROVIDER_TYPES)[number];
export type CustomLLMProviderTypes = (typeof CUSTOM_LLM_PROVIDER_TYPES)[number];
export type LLMProviderTypes = (typeof LLM_PROVIDER_TYPES)[number];
export type PureAPIProviderTypes = (typeof PURE_API_PROVIDER_TYPES)[number];
export type APIProviderTypes = (typeof API_PROVIDER_TYPES)[number];
export type TranslateProviderTypes = (typeof TRANSLATE_PROVIDER_TYPES)[number];
export type TopLevelReasoningProviderTypes = (typeof TOP_LEVEL_REASONING_PROVIDER_TYPES)[number];
export type AllProviderTypes = TranslateProviderTypes;
export type AIReasoningValue = (typeof AI_SDK_REASONING_VALUES)[number];

// ── type guards ──
const NON_CUSTOM_LLM_SET = new Set<string>(NON_CUSTOM_LLM_PROVIDER_TYPES);
const CUSTOM_LLM_SET = new Set<string>(CUSTOM_LLM_PROVIDER_TYPES);
const LLM_SET = new Set<string>(LLM_PROVIDER_TYPES);
const API_SET = new Set<string>(API_PROVIDER_TYPES);
const TRANSLATE_SET = new Set<string>(TRANSLATE_PROVIDER_TYPES);
const PURE_API_SET = new Set<string>(PURE_API_PROVIDER_TYPES);
const PURE_TRANSLATE_SET = new Set<string>(PURE_TRANSLATE_PROVIDERS);
const TOP_REASONING_SET = new Set<string>(TOP_LEVEL_REASONING_PROVIDER_TYPES);

export function isNonAPIProvider(p: string): p is NonAPIProviderTypes { return (NON_API_TRANSLATE_PROVIDERS as readonly string[]).includes(p); }
export function isLLMProvider(p: string): p is LLMProviderTypes { return LLM_SET.has(p); }
export function isNonCustomLLMProvider(p: string): p is NonCustomLLMProviderTypes { return NON_CUSTOM_LLM_SET.has(p); }
export function isCustomLLMProvider(p: string): p is CustomLLMProviderTypes { return CUSTOM_LLM_SET.has(p); }
export function isAPIProvider(p: string): p is APIProviderTypes { return API_SET.has(p); }
export function isPureAPIProvider(p: string): p is PureAPIProviderTypes { return PURE_API_SET.has(p); }
export function isTranslateProvider(p: string): p is TranslateProviderTypes { return TRANSLATE_SET.has(p); }
export function isPureTranslateProvider(p: string): p is PureTranslateProviderTypes { return PURE_TRANSLATE_SET.has(p); }
export function supportsTopLevelReasoning(p: string): p is TopLevelReasoningProviderTypes { return TOP_REASONING_SET.has(p); }

import type { Config } from "@/types/config/config";

export const CONFIG_STORAGE_KEY = "config";
export const CONFIG_SCHEMA_VERSION = 2;

/** OpenRouter 默认配置 — 使用官方免费模型路由，不内置用户密钥。 */
export const DEFAULT_OPENROUTER_PROVIDER = {
  id: "openrouter-default",
  name: "OpenRouter（免费模型）",
  description: "使用 OpenRouter 的免费模型路由",
  enabled: true,
  provider: "openrouter",
  baseURL: "https://openrouter.ai/api/v1",
  model: { model: "openrouter/free", isCustomModel: false, customModel: null },
} as const;

/**
 * 默认提示词模板 — 灵译内置翻译 prompt
 */
export const DEFAULT_TRANSLATE_PROMPTS_CONFIG = {
  promptId: "default",
  patterns: [
    {
      name: "默认翻译",
      id: "default",
      systemPrompt: "You are a professional translator. Translate the following text accurately and naturally, preserving the original meaning, tone, and style. Do not add any explanations, notes, or additional content beyond the translation itself.",
      prompt: "Translate the following text to {{targetLang}}:\n\n{{text}}",
    },
  ],
};

/**
 * 默认配置 — 首次安装时的初始状态
 */
export const DEFAULT_CONFIG: Config = {
  language: {
    sourceCode: "auto",
    targetCode: "cmn",
    level: "intermediate",
  },
  providersConfig: [
    DEFAULT_OPENROUTER_PROVIDER,
    {
      id: "openai-default", name: "OpenAI", description: "OpenAI GPT models", enabled: true,
      provider: "openai",
      model: { model: "gpt-4o-mini", isCustomModel: false, customModel: null },
      reasoning: "none",
    },
    {
      id: "deepseek-default", name: "DeepSeek", description: "DeepSeek models", enabled: true,
      provider: "deepseek",
      model: { model: "deepseek-chat", isCustomModel: false, customModel: null },
      reasoning: "none",
    },
    {
      id: "anthropic-default", name: "Anthropic", description: "Claude models", enabled: true,
      provider: "anthropic",
      model: { model: "claude-haiku-4-5", isCustomModel: false, customModel: null },
      reasoning: "none",
    },
    {
      id: "google-default", name: "Gemini", description: "Google Gemini models", enabled: true,
      provider: "google",
      model: { model: "gemini-2.0-flash", isCustomModel: false, customModel: null },
      reasoning: "none",
    },
  ],
  translate: {
    enabled: true,
    providerId: "openrouter-default",
    mode: "bilingual",
    displayMode: "bilingual",
    minTextLength: 1,
    modeShortcut: "",
    node: { enabled: false, hotkey: "ctrl" },
    page: {
      range: "main",
      autoTranslate: false,
      autoTranslatePatterns: [],
      neverAutoTranslatePatterns: [],
      autoTranslateRules: [],
      autoTranslateLanguages: [],
      shortcut: "",
      preload: { margin: 300, threshold: 0.1 },
      minCharactersPerNode: 3,
      minWordsPerNode: 1,
      enableTargetLanguageSkip: true,
      skipLanguages: [],
    },
    enableAIContentAware: false,
    customPromptsConfig: {
      promptId: "default",
      patterns: [
        {
          name: "Default",
          id: "default",
          systemPrompt: "You are a professional translator. Translate the following text accurately and naturally.",
          prompt: "Translate the following text to {{targetLang}}:\n\n{{text}}",
        },
      ],
    },
    requestQueueConfig: { capacity: 30, rate: 8 },
    batchQueueConfig: { maxCharactersPerBatch: 2000, maxItemsPerBatch: 5 },
    translationNodeStyle: { preset: "default", isCustom: false, customCSS: null },
  },
  languageDetection: { mode: "basic" },
  floatingButton: {
    enabled: true,
    position: 0.66,
    side: "right",
    disabledFloatingButtonPatterns: [],
    clickAction: "translate",
    locked: false,
  },
  selectionToolbar: {
    enabled: false,
    disabledSelectionToolbarPatterns: [],
    opacity: 100,
    features: {
      translate: { enabled: true, providerId: "openrouter-default", shortcut: "", autoTranslate: true },
      speak: { enabled: true, autoPlay: true },
    },
    customActions: [],
  },
  inputTranslation: {
    enabled: true,
    providerId: "openrouter-default",
    fromLang: "targetCode",
    toLang: "sourceCode",
    enableCycle: false,
    timeThreshold: 300,
  },
  contextMenu: { enabled: true },
  siteControl: {
    mode: "blacklist",
    blacklistPatterns: [],
    whitelistPatterns: [],
  },
  sideContent: { width: 400 },
  sideButton: {
    enabled: true,
    position: "20px",
    action: "translatePage",
    disabledFloatingButtonPatterns: [],
    side: "right",
  },
  betaExperience: { enabled: false },
};

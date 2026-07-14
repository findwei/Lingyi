import { z } from "zod";
import { langCodeISO6393Schema } from "./provider/schemas";
import { pageTranslationShortcutSchema } from "./feature-configs";

const HOTKEYS = ["ctrl", "alt", "shift", "ctrl+shift", "alt+shift"] as const;

export const TRANSLATION_MODES = ["bilingual", "translationOnly"] as const;
export const translationModeSchema = z.enum(TRANSLATION_MODES);
export type TranslationMode = z.infer<typeof translationModeSchema>;

export const pageTranslateRangeSchema = z.enum(["main", "all"]);
export type PageTranslateRange = z.infer<typeof pageTranslateRangeSchema>;

// ── 翻译 Prompt 模板 ──
export const translatePromptObjSchema = z.object({
  name: z.string().min(1),
  id: z.string().min(1),
  systemPrompt: z.string(),
  prompt: z.string(),
});
export type TranslatePromptObj = z.infer<typeof translatePromptObjSchema>;

export const customPromptsConfigSchema = z.object({
  promptId: z.string().nullable(),
  patterns: z.array(translatePromptObjSchema),
});

// ── 请求队列 ──
// rate 表示每秒令牌生成数；capacity 表示最大并发数和 burst 容量。
export const requestQueueConfigSchema = z.object({
  capacity: z.number().min(1),
  rate: z.number().min(1),
});
export type RequestQueueConfig = z.infer<typeof requestQueueConfigSchema>;

// ── 批处理 ──
export const batchQueueConfigSchema = z.object({
  maxCharactersPerBatch: z.number().min(1),
  maxItemsPerBatch: z.number().min(1),
});
export type BatchQueueConfig = z.infer<typeof batchQueueConfigSchema>;

// ── 预加载 ──
export const preloadConfigSchema = z.object({
  margin: z.number().min(0),
  threshold: z.number().min(0).max(1),
});
export type PreloadConfig = z.infer<typeof preloadConfigSchema>;

// ── 翻译节点样式 ──
export const TRANSLATION_NODE_STYLE = ["default", "underline", "dashed", "faded", "bordered", "highlight"] as const;
export const translationNodeStylePresetSchema = z.enum(TRANSLATION_NODE_STYLE);

export const translationNodeStyleConfigSchema = z.object({
  preset: translationNodeStylePresetSchema,
  isCustom: z.boolean(),
  customCSS: z.string().max(8192).nullable(),
});
export type TranslationNodeStyleConfig = z.infer<typeof translationNodeStyleConfigSchema>;

// ── 自动翻译规则 ──
export const autoTranslateRuleSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean(),
  pattern: z.string().min(1),
  languages: z.array(langCodeISO6393Schema),
  action: z.enum(["always", "never"]),
});
export type AutoTranslateRule = z.infer<typeof autoTranslateRuleSchema>;

// ── Translate 配置 ──
export const translateConfigSchema = z.object({
  enabled: z.boolean(),
  providerId: z.string(),
  mode: translationModeSchema,
  displayMode: z.enum(["bilingual", "translationOnly"]),
  minTextLength: z.number().min(1),
  modeShortcut: pageTranslationShortcutSchema,
  node: z.object({
    enabled: z.boolean(),
    hotkey: z.enum(HOTKEYS),
  }),
  page: z.object({
    range: pageTranslateRangeSchema,
    autoTranslate: z.boolean(),
    autoTranslatePatterns: z.array(z.string()),
    neverAutoTranslatePatterns: z.array(z.string()),
    autoTranslateRules: z.array(autoTranslateRuleSchema),
    autoTranslateLanguages: z.array(langCodeISO6393Schema),
    shortcut: pageTranslationShortcutSchema,
    preload: preloadConfigSchema,
    minCharactersPerNode: z.number().min(1),
    minWordsPerNode: z.number().min(1),
    enableTargetLanguageSkip: z.boolean(),
    skipLanguages: z.array(langCodeISO6393Schema),
  }),
  enableAIContentAware: z.boolean(),
  customPromptsConfig: customPromptsConfigSchema,
  requestQueueConfig: requestQueueConfigSchema,
  batchQueueConfig: batchQueueConfigSchema,
  translationNodeStyle: translationNodeStyleConfigSchema,
});

export type TranslateConfig = z.infer<typeof translateConfigSchema>;

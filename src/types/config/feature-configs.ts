import { z } from "zod";
import { langCodeISO6393Schema } from "./provider/schemas";

// ── Language ──
export const languageSchema = z.object({
  sourceCode: langCodeISO6393Schema.or(z.literal("auto")),
  targetCode: langCodeISO6393Schema,
  level: z.enum(["beginner", "intermediate", "advanced"]),
});
export type Language = z.infer<typeof languageSchema>;

// ── Language Detection ──
export const languageDetectionConfigSchema = z.object({
  mode: z.enum(["basic", "llm"]),
  providerId: z.string().optional(),
});
export type LanguageDetectionConfig = z.infer<typeof languageDetectionConfigSchema>;

// ── Floating Dock ──
export const floatingButtonSchema = z.object({
  enabled: z.boolean(),
  position: z.number().min(0).max(1),
  side: z.enum(["left", "right"]),
  disabledFloatingButtonPatterns: z.array(z.string()),
  clickAction: z.string(),
  locked: z.boolean(),
});
export type FloatingButtonConfig = z.infer<typeof floatingButtonSchema>;

// ── Quick Select ──
export const pageTranslationShortcutSchema = z.string();

export const selectionToolbarSchema = z.object({
  enabled: z.boolean(),
  disabledSelectionToolbarPatterns: z.array(z.string()),
  opacity: z.number().min(0).max(100),
  features: z.object({
    translate: z.object({
      enabled: z.boolean(),
      providerId: z.string(),
      shortcut: pageTranslationShortcutSchema,
      autoTranslate: z.boolean(),
    }),
    speak: z.object({
      enabled: z.boolean(),
      autoPlay: z.boolean(),
    }),
  }),
  customActions: z.array(z.any()),
});
export type SelectionToolbarConfig = z.infer<typeof selectionToolbarSchema>;

// ── Writing Assist ──
export const inputTranslationSchema = z.object({
  enabled: z.boolean(),
  providerId: z.string(),
  fromLang: z.union([z.literal("sourceCode"), z.literal("targetCode"), langCodeISO6393Schema]),
  toLang: z.union([z.literal("sourceCode"), z.literal("targetCode"), langCodeISO6393Schema]),
  enableCycle: z.boolean(),
  timeThreshold: z.number().min(100).max(1000),
});
export type InputTranslationConfig = z.infer<typeof inputTranslationSchema>;

// ── Context Menu ──
export const contextMenuSchema = z.object({ enabled: z.boolean() });
export type ContextMenuConfig = z.infer<typeof contextMenuSchema>;

// ── Site Control ──
export const siteControlSchema = z.object({
  mode: z.enum(["blacklist", "whitelist"]),
  blacklistPatterns: z.array(z.string()),
  whitelistPatterns: z.array(z.string()),
});
export type SiteControlConfig = z.infer<typeof siteControlSchema>;

// ── Side Content ──
export const sideContentSchema = z.object({ width: z.number() });
export type SideContentConfig = z.infer<typeof sideContentSchema>;

// ── Floating Dock Legacy Config ──
export const sideButtonSchema = z.object({
  enabled: z.boolean(),
  position: z.string(),
  action: z.string(),
  disabledFloatingButtonPatterns: z.array(z.string()),
  side: z.enum(["left", "right"]),
});
export type SideButtonConfig = z.infer<typeof sideButtonSchema>;

// ── Beta Experience ──
export const betaExperienceSchema = z.object({ enabled: z.boolean() });
export type BetaExperienceConfig = z.infer<typeof betaExperienceSchema>;

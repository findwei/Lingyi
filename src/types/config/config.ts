import { z } from "zod";
import { languageSchema, languageDetectionConfigSchema, floatingButtonSchema, selectionToolbarSchema, inputTranslationSchema, contextMenuSchema, siteControlSchema, sideContentSchema, sideButtonSchema, betaExperienceSchema } from "./feature-configs";
import { providersConfigSchema } from "./provider/schemas";
import { translateConfigSchema } from "./translate";

/**
 * 灵译 顶级配置 Schema
 * 所有配置由 Zod v4 校验，类型从 Schema 推导
 * 默认值通过 DEFAULT_CONFIG 常量管理，不在 Schema 层设置
 */
export const configSchema = z.object({
  language: languageSchema,
  providersConfig: providersConfigSchema,
  translate: translateConfigSchema,
  languageDetection: languageDetectionConfigSchema,
  floatingButton: floatingButtonSchema,
  selectionToolbar: selectionToolbarSchema,
  inputTranslation: inputTranslationSchema,
  contextMenu: contextMenuSchema,
  siteControl: siteControlSchema,
  sideContent: sideContentSchema,
  sideButton: sideButtonSchema,
  betaExperience: betaExperienceSchema,
});

export type Config = z.infer<typeof configSchema>;

import { z } from "zod";
import type { ReactNode } from "react";
import { AI_SDK_REASONING_VALUES } from "./constants";
import type { APIProviderTypes, CustomLLMProviderTypes, LLMProviderTypes, NonCustomLLMProviderTypes, PureAPIProviderTypes } from "./constants";

// ── ISO 639-3 ──
export const langCodeISO6393Schema = z.string();

// ── Sponsor config ──
export const providerSponsorConfigSchema = z.object({
  sponsoring: z.boolean(),
  referUrl: z.string(),
});
export type ProviderSponsorConfig = z.infer<typeof providerSponsorConfigSchema>;

// ── Model config ──
export const llmModelConfigSchema = z.object({
  model: z.string(),
  isCustomModel: z.boolean(),
  customModel: z.string().nullable(),
});
export type LLMProviderModelsConfig = z.infer<typeof llmModelConfigSchema>;
export type LLMProviderModels = LLMProviderModelsConfig;

// ── Base Schemas ──
export const baseProviderConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  enabled: z.boolean(),
});

export const baseAPIProviderConfigSchema = baseProviderConfigSchema.extend({
  apiKey: z.string().optional(),
  baseURL: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  providerOptions: z.record(z.string(), z.any()).optional(),
  headers: z.record(z.string(), z.any()).optional(),
});

export const baseCustomLLMProviderConfigSchema = baseAPIProviderConfigSchema.extend({
  baseURL: z.string(),
});

// ── 引入 provider-specific settings（单一定义源）──
import { azureProviderSpecificSettingsSchema, bedrockProviderSpecificSettingsSchema } from "./provider-specific-settings";

// ── 构建 discriminated union ──
function providerSchema<T extends string, Extra extends z.ZodRawShape = {}>(p: T, extra: Extra = {} as Extra) {
  return baseProviderConfigSchema.extend({ provider: z.literal(p), ...extra });
}

function apiProviderSchema<T extends string, Extra extends z.ZodRawShape = {}>(p: T, extra: Extra = {} as Extra) {
  return baseAPIProviderConfigSchema.extend({ provider: z.literal(p), ...extra });
}

function customLLMSchema<T extends string, Extra extends z.ZodRawShape = {}>(p: T, extra: Extra = {} as Extra) {
  return baseCustomLLMProviderConfigSchema.extend({ provider: z.literal(p), ...extra });
}

const reasoningOpt = {
  reasoning: z.enum(AI_SDK_REASONING_VALUES).optional(),
};

const modelOpt = () => ({
  model: llmModelConfigSchema,
});

// ── All provider schemas ──
export const providerConfigSchemaList = [
  // Non-API providers
  providerSchema("google-translate", { apiKey: z.string().optional() }),
  providerSchema("microsoft-translate"),

  // LLM — Custom (require baseURL)
  customLLMSchema("atlascloud", modelOpt()),
  customLLMSchema("siliconflow", modelOpt()),
  customLLMSchema("tensdaq", modelOpt()),
  customLLMSchema("volcengine", modelOpt()),
  customLLMSchema("openai-compatible", { ...modelOpt() }),
  customLLMSchema("openrouter", modelOpt()),
  customLLMSchema("minimax", modelOpt()),
  customLLMSchema("mimo", modelOpt()),

  // LLM — Standard
  apiProviderSchema("openai", { ...modelOpt(), ...reasoningOpt }),
  apiProviderSchema("azure", { ...modelOpt(), providerSpecificSettings: azureProviderSpecificSettingsSchema }),
  apiProviderSchema("deepseek", { ...modelOpt(), ...reasoningOpt }),
  apiProviderSchema("google", { ...modelOpt(), ...reasoningOpt }),
  apiProviderSchema("anthropic", { ...modelOpt(), ...reasoningOpt }),
  apiProviderSchema("xai", { ...modelOpt(), ...reasoningOpt }),
  apiProviderSchema("bedrock", { ...modelOpt(), providerSpecificSettings: bedrockProviderSpecificSettingsSchema, ...reasoningOpt }),
  apiProviderSchema("groq", { ...modelOpt(), ...reasoningOpt }),
  apiProviderSchema("deepinfra", modelOpt()),
  apiProviderSchema("mistral", modelOpt()),
  apiProviderSchema("togetherai", modelOpt()),
  apiProviderSchema("cohere", modelOpt()),
  apiProviderSchema("fireworks", { ...modelOpt(), ...reasoningOpt }),
  apiProviderSchema("cerebras", modelOpt()),
  apiProviderSchema("replicate", modelOpt()),
  apiProviderSchema("perplexity", modelOpt()),
  apiProviderSchema("vercel", modelOpt()),
  apiProviderSchema("ollama", modelOpt()),
  apiProviderSchema("alibaba", modelOpt()),
  apiProviderSchema("moonshotai", modelOpt()),
  apiProviderSchema("huggingface", modelOpt()),

  // Pure API (non-LLM)
  apiProviderSchema("deeplx"),
  apiProviderSchema("deepl"),
] as const;

export const providerConfigItemSchema = z.discriminatedUnion("provider", providerConfigSchemaList);

export const providersConfigSchema = z.array(providerConfigItemSchema).superRefine((providers, ctx) => {
  const idSet = new Set<string>();
  providers.forEach((p, i) => {
    if (idSet.has(p.id)) ctx.addIssue({ code: "custom", message: `Duplicate provider id "${p.id}"`, path: [i, "id"] });
    idSet.add(p.id);
  });

  const nameSet = new Set<string>();
  providers.forEach((p, i) => {
    if (nameSet.has(p.name)) ctx.addIssue({ code: "custom", message: `Duplicate provider name "${p.name}"`, path: [i, "name"] });
    nameSet.add(p.name);
  });
});

export type ProvidersConfig = z.infer<typeof providersConfigSchema>;
export type ProviderConfig = ProvidersConfig[number];

/* Subtypes (type-level aliases from discriminated union) */
export type NonAPIProviderConfig = Extract<ProviderConfig, { provider: "google-translate" | "microsoft-translate" }>;
export type APIProviderConfig = Extract<ProviderConfig, { provider: APIProviderTypes }>;
export type LLMProviderConfig = Extract<ProviderConfig, { provider: LLMProviderTypes }> & { model: LLMProviderModelsConfig };
export type TranslateProviderConfig = ProviderConfig;
export type CustomLLMProviderConfig = Extract<ProviderConfig, { provider: CustomLLMProviderTypes }>;
export type NonCustomLLMProviderConfig = Extract<ProviderConfig, { provider: NonCustomLLMProviderTypes }>;
export type PureAPIProviderConfig = Extract<ProviderConfig, { provider: PureAPIProviderTypes }>;

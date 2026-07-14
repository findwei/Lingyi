import { z } from "zod";

/**
 * Azure / Bedrock 等 provider 的专属设置
 * 此文件为占位——具体字段在 schemas.ts 中按 provider 定义
 */
export const azureProviderSpecificSettingsSchema = z.object({
  apiMode: z.enum(["responses", "chat"]).optional(),
  apiVersion: z.string().optional(),
}).optional();

export const bedrockProviderSpecificSettingsSchema = z.object({
  region: z.string(),
});

export type AzureApiMode = "responses" | "chat";
export const DEFAULT_AZURE_API_MODE: AzureApiMode = "responses";

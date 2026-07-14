/**
 * 解析模型 ID
 *
 * 如果 providerConfig.model.isCustomModel 为 true，返回 customModel
 * 否则返回 model.model
 */
export function resolveModelId(
  modelConfig: { isCustomModel: boolean; customModel: string | null; model: string } | undefined
): string | null {
  if (!modelConfig) return null;
  return modelConfig.isCustomModel ? modelConfig.customModel : modelConfig.model;
}

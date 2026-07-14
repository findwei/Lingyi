/**
 * 错误消息提取
 * 从 AI SDK 错误对象中提取可读的错误消息
 */
export function extractAISDKErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error";
}

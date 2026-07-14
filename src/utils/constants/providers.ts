import type { LLMProviderModels, ProviderSponsorConfig } from "@/types/config/provider/schemas";
import type { AllProviderTypes } from "@/types/config/provider/constants";

export interface ProviderDisplayItem {
  logo: string;
  name: string;
  website: string;
  sponsor?: ProviderSponsorConfig;
}

/** 每个 LLM provider 的默认模型 */
export const DEFAULT_LLM_PROVIDER_MODELS: Record<string, LLMProviderModels> = {
  atlascloud: { model: "deepseek-ai/deepseek-v3", isCustomModel: false, customModel: null },
  siliconflow: { model: "Qwen/Qwen3-Next-80B-A3B-Instruct", isCustomModel: true, customModel: null },
  tensdaq: { model: "Qwen3-30B-A3B-Instruct-2507", isCustomModel: true, customModel: null },
  "openai-compatible": { model: "use-custom-model", isCustomModel: true, customModel: null },
  openrouter: { model: "x-ai/grok-4-fast:free", isCustomModel: false, customModel: null },
  minimax: { model: "MiniMax-M2.7", isCustomModel: false, customModel: null },
  openai: { model: "gpt-4o-mini", isCustomModel: false, customModel: null },
  azure: { model: "gpt-4o-mini", isCustomModel: false, customModel: null },
  deepseek: { model: "deepseek-chat", isCustomModel: false, customModel: null },
  google: { model: "gemini-2.0-flash", isCustomModel: false, customModel: null },
  anthropic: { model: "claude-haiku-4-5", isCustomModel: false, customModel: null },
  xai: { model: "grok-2", isCustomModel: false, customModel: null },
  bedrock: { model: "us.amazon.nova-micro-v1:0", isCustomModel: false, customModel: null },
  groq: { model: "llama-3.1-8b-instant", isCustomModel: false, customModel: null },
  deepinfra: { model: "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo", isCustomModel: false, customModel: null },
  mistral: { model: "mistral-small", isCustomModel: false, customModel: null },
  togetherai: { model: "deepseek-ai/DeepSeek-V3", isCustomModel: false, customModel: null },
  cohere: { model: "command-r7b-12-2024", isCustomModel: false, customModel: null },
  fireworks: { model: "accounts/fireworks/models/llama-v3p2-3b-instruct", isCustomModel: false, customModel: null },
  cerebras: { model: "llama3.1-8b", isCustomModel: false, customModel: null },
  replicate: { model: "meta/meta-llama-3.1-70b-instruct", isCustomModel: false, customModel: null },
  perplexity: { model: "sonar", isCustomModel: false, customModel: null },
  vercel: { model: "v0-1.5-md", isCustomModel: false, customModel: null },
  ollama: { model: "gemma3:4b", isCustomModel: false, customModel: null },
  volcengine: { model: "doubao-seed-1-6-flash-250828", isCustomModel: true, customModel: null },
  alibaba: { model: "qwen3.5-flash", isCustomModel: false, customModel: null },
  moonshotai: { model: "kimi-k2-turbo", isCustomModel: false, customModel: null },
  huggingface: { model: "meta-llama/Llama-3.1-8B-Instruct", isCustomModel: false, customModel: null },
};

/** 所有 provider 的显示信息 */
export const PROVIDER_ITEMS: Record<string, ProviderDisplayItem> = {
  "google-translate": { logo: "/assets/logo/google-translate.png", name: "Google Translate", website: "https://translate.google.com" },
  "microsoft-translate": { logo: "/assets/logo/microsoft-translate.png", name: "Microsoft Translator", website: "https://translator.microsoft.com" },
  openai: { logo: "/assets/logo/openai.png", name: "OpenAI", website: "https://platform.openai.com" },
  anthropic: { logo: "/assets/logo/anthropic.png", name: "Anthropic", website: "https://console.anthropic.com" },
  deepseek: { logo: "/assets/logo/deepseek.png", name: "DeepSeek", website: "https://platform.deepseek.com" },
  google: { logo: "/assets/logo/google.png", name: "Gemini", website: "https://aistudio.google.com" },
  azure: { logo: "/assets/logo/azure.png", name: "Azure OpenAI", website: "https://azure.microsoft.com/products/ai-services/openai-service" },
  xai: { logo: "/assets/logo/xai.png", name: "Grok", website: "https://x.ai/api" },
  bedrock: { logo: "/assets/logo/bedrock.png", name: "Amazon Bedrock", website: "https://aws.amazon.com/bedrock/" },
  groq: { logo: "/assets/logo/groq.png", name: "Groq", website: "https://groq.com" },
  deepinfra: { logo: "/assets/logo/deepinfra.png", name: "DeepInfra", website: "https://deepinfra.com" },
  mistral: { logo: "/assets/logo/mistral.png", name: "Mistral AI", website: "https://mistral.ai" },
  togetherai: { logo: "/assets/logo/togetherai.png", name: "Together.ai", website: "https://together.ai" },
  cohere: { logo: "/assets/logo/cohere.png", name: "Cohere", website: "https://cohere.com" },
  fireworks: { logo: "/assets/logo/fireworks.ico", name: "Fireworks AI", website: "https://fireworks.ai" },
  cerebras: { logo: "/assets/logo/cerebras.png", name: "Cerebras", website: "https://cerebras.ai" },
  replicate: { logo: "/assets/logo/replicate.png", name: "Replicate", website: "https://replicate.com" },
  perplexity: { logo: "/assets/logo/perplexity.png", name: "Perplexity", website: "https://perplexity.ai" },
  vercel: { logo: "/assets/logo/vercel.png", name: "Vercel", website: "https://vercel.com" },
  ollama: { logo: "/assets/logo/ollama.png", name: "Ollama", website: "https://ollama.ai" },
  atlascloud: { logo: "/assets/logo/atlascloud.ico", name: "Atlas Cloud", website: "https://api.atlascloud.ai" },
  siliconflow: { logo: "/assets/logo/siliconflow.png", name: "SiliconFlow", website: "https://siliconflow.cn/" },
  tensdaq: { logo: "/assets/logo/tensdaq.png", name: "Tensdaq", website: "https://dashboard.x-aio.com/" },
  volcengine: { logo: "/assets/logo/volcengine.png", name: "Volcengine", website: "https://www.volcengine.com/product/doubao" },
  openrouter: { logo: "/assets/logo/openrouter.png", name: "OpenRouter", website: "https://openrouter.ai/" },
  minimax: { logo: "/assets/logo/minimax.png", name: "MiniMax", website: "https://platform.minimax.io" },
  "openai-compatible": { logo: "/assets/logo/openai-compatible.png", name: "Custom Provider", website: "" },
  alibaba: { logo: "/assets/logo/alibaba.png", name: "Alibaba Cloud", website: "https://modelstudio.alibabacloud.com/" },
  moonshotai: { logo: "/assets/logo/moonshotai.png", name: "Moonshot AI", website: "https://platform.moonshot.cn/" },
  huggingface: { logo: "/assets/logo/huggingface.png", name: "Hugging Face", website: "https://huggingface.co/" },
  deeplx: { logo: "/assets/logo/deeplx.ico", name: "DeepLX", website: "https://deeplx.owo.network/" },
  deepl: { logo: "/assets/logo/deepl.png", name: "DeepL", website: "https://www.deepl.com/pro-api" },
};

/** Provider Base URL 占位提示 */
export const PROVIDER_BASE_URL_PLACEHOLDERS: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  deepseek: "https://api.deepseek.com",
  google: "https://generativelanguage.googleapis.com/v1beta",
  azure: "https://<resource>.services.ai.azure.com/openai",
  xai: "https://api.x.ai/v1",
  groq: "https://api.groq.com/openai/v1",
  deepinfra: "https://api.deepinfra.com/v1",
  mistral: "https://api.mistral.ai/v1",
  togetherai: "https://api.together.xyz/v1",
  cohere: "https://api.cohere.com/v2",
  fireworks: "https://api.fireworks.ai/inference/v1",
  cerebras: "https://api.cerebras.ai/v1",
  replicate: "https://api.replicate.com/v1",
  perplexity: "https://api.perplexity.ai",
  vercel: "https://api.v0.dev/v1",
  ollama: "http://127.0.0.1:11434/",
  openrouter: "https://openrouter.ai/api/v1",
  atlascloud: "https://api.atlascloud.ai/v1",
  siliconflow: "https://api.siliconflow.cn/v1",
  tensdaq: "https://tensdaq-api.x-aio.com/v1",
  volcengine: "https://ark.cn-beijing.volces.com/api/v3",
  minimax: "https://api.minimax.io/v1",
  "openai-compatible": "https://api.example.com/v1",
  alibaba: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  moonshotai: "https://api.moonshot.ai/v1",
  huggingface: "https://router.huggingface.co/v1",
  deeplx: "https://api.deeplx.org/{{apiKey}}/translate",
};

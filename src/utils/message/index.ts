/**
 * 灵译 消息通信层
 *
 * 基于 @webext-core/messaging 封装类型安全的消息通道。
 * Background ↔ Content Script 通过消息通信，不在 DOM 中传递 API Key。
 */
import { defineExtensionMessaging } from "@webext-core/messaging";
import type { TranslateProviderConfig } from "@/types/config/provider";
import type { LanguageDetectionResult } from "@/utils/content/language-detection";

/** 所有消息类型及 payload 映射 */
interface ProtocolMap {
  /** 打开网页 */
  openPage: (data: { url: string; active?: boolean }) => void;
  /** 打开设置页 */
  openOptionsPage: (data?: { section?: string }) => void;
  /** 加入翻译请求队列（非流式） */
  enqueueTranslateRequest: (data: {
    text: string;
    langConfig: { sourceCode: string; targetCode: string };
    providerConfig: TranslateProviderConfig;
    context?: Record<string, string>;
    hash?: string;
    scheduleAt?: number;
  }) => Promise<string>;
  /** Background 文本生成（划词翻译等） */
  backgroundGenerateText: (data: {
    providerId: string;
    prompt: string;
    system?: string;
  }) => Promise<{ text: string }>;
  /** 缓存当前 tab 的页面语言检测结果 */
  setTabLanguageDetection: (data: {
    url: string;
    result: LanguageDetectionResult;
  }) => void;
  /** 读取当前 tab 的页面语言检测结果 */
  getTabLanguageDetection: (data?: { url?: string }) => Promise<LanguageDetectionResult | null>;
  /** 清除翻译缓存 */
  clearAllTranslationRelatedCache: () => void;
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();

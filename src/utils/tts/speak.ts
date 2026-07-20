/**
 * TTS 朗读工具模块
 *
 * 封装浏览器 SpeechSynthesis API，提供语音匹配、朗读、停止等功能。
 * 用于划词翻译朗读翻译结果。
 */

import { logger } from "@/utils/logger";

/**
 * 检查当前浏览器是否支持 TTS
 */
export function isTTSSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * 查询是否正在朗读
 */
export function isSpeaking(): boolean {
  if (!isTTSSupported()) return false;
  return window.speechSynthesis.speaking || window.speechSynthesis.pending;
}

/**
 * 停止当前朗读
 */
export function stopSpeaking(): void {
  if (!isTTSSupported()) return;
  window.speechSynthesis.cancel();
}

/**
 * 根据语言代码匹配最佳语音
 *
 * 匹配策略：
 * 1. 精确匹配（lang 完全一致，如 zh-CN → zh-CN）
 * 2. 主语言匹配（如 zh → zh-TW, zh-HK 等，取第一个）
 * 3. 回退到浏览器默认语音
 */
function matchVoice(lang: string): SpeechSynthesisVoice | null {
  if (!isTTSSupported()) return null;

  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  const normalizedLang = lang.toLowerCase().replace("_", "-");

  // 精确匹配
  const exactMatch = voices.find(v => v.lang.toLowerCase() === normalizedLang);
  if (exactMatch) return exactMatch;

  // 主语言前缀匹配（如 zh → zh-CN, zh-TW）
  const primaryLang = normalizedLang.split("-")[0];
  const prefixMatch = voices.find(v => v.lang.toLowerCase().startsWith(primaryLang));
  if (prefixMatch) return prefixMatch;

  // 回退：使用 default 语音
  return voices.find(v => v.default) ?? voices[0] ?? null;
}

/**
 * 朗读文本
 *
 * @param text - 要朗读的文本
 * @param lang - 目标语言代码（ISO 639-3 或 BCP 47，如 "cmn", "zh", "en"）
 * @param onEnd - 朗读完成回调
 * @param onError - 朗读出错回调
 */
export function speakText(
  text: string,
  lang: string,
  onEnd?: () => void,
  onError?: (error: unknown) => void,
): void {
  if (!isTTSSupported()) {
    logger.warn("[TTS] 当前浏览器不支持 SpeechSynthesis");
    onEnd?.();
    return;
  }

  // 取消正在进行的朗读
  stopSpeaking();

  const handleVoicesChanged = () => {
    // voices 加载完成后重新触发朗读（仅首次）
    window.speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
    if (window.speechSynthesis.getVoices().length > 0) {
      doSpeak(text, lang, onEnd, onError);
    }
  };

  // 如果 voices 还没加载，等待加载事件
  if (window.speechSynthesis.getVoices().length === 0) {
    window.speechSynthesis.addEventListener("voiceschanged", handleVoicesChanged);
    // 设置超时，避免永远等待
    setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
      doSpeak(text, lang, onEnd, onError);
    }, 1000);
  } else {
    doSpeak(text, lang, onEnd, onError);
  }
}

/**
 * 实际执行朗读的内部函数
 */
function doSpeak(
  text: string,
  lang: string,
  onEnd?: () => void,
  onError?: (error: unknown) => void,
): void {
  if (!isTTSSupported()) return;

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = matchVoice(lang);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    // 无匹配语音时使用传入的语言代码
    utterance.lang = normalizeLangForTTS(lang);
  }

  utterance.rate = 1.0;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  utterance.onend = () => {
    onEnd?.();
  };

  utterance.onerror = (event) => {
    // 忽略被 cancel 触发的 "interrupted" 错误
    if (event.error === "interrupted" || event.error === "canceled") {
      return;
    }
    logger.error("[TTS] 朗读失败:", event.error);
    onError?.(event.error);
  };

  try {
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    logger.error("[TTS] 朗读异常:", error);
    onError?.(error);
  }
}

/**
 * 将 ISO 639-3 语言代码转换为 SpeechSynthesis 可识别的 BCP 47 格式
 *
 * 常见映射：
 * - cmn → zh-CN
 * - eng → en-US
 * - jpn → ja-JP
 * - kor → ko-KR
 * - fra → fr-FR
 * - deu → de-DE
 * - spa → es-ES
 * - rus → ru-RU
 */
function normalizeLangForTTS(lang: string): string {
  const iso639ToBCP47: Record<string, string> = {
    cmn: "zh-CN",
    zho: "zh-CN",
    eng: "en-US",
    jpn: "ja-JP",
    kor: "ko-KR",
    fra: "fr-FR",
    deu: "de-DE",
    spa: "es-ES",
    rus: "ru-RU",
    por: "pt-BR",
    ita: "it-IT",
    ara: "ar-SA",
    hin: "hi-IN",
    tha: "th-TH",
    vie: "vi-VN",
    nld: "nl-NL",
    pol: "pl-PL",
    tur: "tr-TR",
    ukr: "uk-UA",
    ces: "cs-CZ",
    swe: "sv-SE",
    ron: "ro-RO",
    dan: "da-DK",
    fin: "fi-FI",
    nor: "nb-NO",
    hun: "hu-HU",
    ell: "el-GR",
    heb: "he-IL",
    ind: "id-ID",
    msa: "ms-MY",
  };

  const normalized = lang.toLowerCase();
  // 如果已经是 BCP 47 格式（包含 -），直接返回
  if (normalized.includes("-")) return normalized;
  // 查找映射表
  return iso639ToBCP47[normalized] ?? normalized;
}

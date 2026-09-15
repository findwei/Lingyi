import { useEffect, useMemo, useState } from "react";
import { useAtom } from "jotai";
import { Icon } from "@/components/icon";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { Select, SelectItem, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { getLanguageLabel } from "@/utils/constants/languages";
import { OPENROUTER_KEYS_URL } from "@/utils/constants/providers";
import { getConfidentDetectedLanguageCode } from "@/utils/content/language-detection";
import type { LanguageDetectionResult } from "@/utils/content/language-detection";
import { isOpenRouterSetupRequired } from "@/utils/providers/provider-readiness";
import { browser } from "#imports";

type PageLanguageDetectionResponse =
  | { ok: true; result: LanguageDetectionResult }
  | { ok: false; error?: string };

type PopupLanguageDetectionState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "detected"; result: LanguageDetectionResult }
  | { status: "unavailable" };

/**
 * 灵译 Popup — Frosted Glass 快捷控制面板
 *
 * 设计原则：
 * - 背景光团 + glass-2 主面板，形成可见磨砂折射
 * - Header / 控件 / Footer 分层，避免普通表单感
 * - 关键状态（双语对照）用玻璃胶囊卡片承载
 */
export default function App() {
  const [language, setLanguage] = useAtom(configFieldsAtomMap.language);
  const [translate, setTranslate] = useAtom(configFieldsAtomMap.translate);
  const [providersConfig] = useAtom(configFieldsAtomMap.providersConfig);
  const [pageLanguageDetection, setPageLanguageDetection] = useState<PopupLanguageDetectionState>({ status: "idle" });

  const selectedProvider = useMemo(
    () => providersConfig.find((provider) => provider.id === translate.providerId),
    [providersConfig, translate.providerId],
  );
  const needsOpenRouterSetup = isOpenRouterSetupRequired(selectedProvider);

  useEffect(() => {
    if (language.sourceCode !== "auto") {
      setPageLanguageDetection({ status: "idle" });
      return;
    }

    let cancelled = false;

    async function detectActiveTabLanguage() {
      setPageLanguageDetection({ status: "loading" });

      try {
        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) {
          if (!cancelled) setPageLanguageDetection({ status: "unavailable" });
          return;
        }

        const response = await browser.tabs.sendMessage(tab.id, { type: "detectPageLanguage" }) as PageLanguageDetectionResponse | undefined;
        if (cancelled) return;

        if (response?.ok) {
          setPageLanguageDetection({ status: "detected", result: response.result });
          return;
        }

        setPageLanguageDetection({ status: "unavailable" });
      } catch {
        if (!cancelled) setPageLanguageDetection({ status: "unavailable" });
      }
    }

    void detectActiveTabLanguage();

    return () => {
      cancelled = true;
    };
  }, [language.sourceCode]);

  const pageLanguageHint = useMemo(() => {
    if (language.sourceCode !== "auto" || pageLanguageDetection.status === "idle") return null;
    if (pageLanguageDetection.status === "loading") return "正在检测当前页面语言…";
    if (pageLanguageDetection.status === "unavailable") return "当前页面：无法检测";

    const detectedCode = getConfidentDetectedLanguageCode(pageLanguageDetection.result);
    return detectedCode ? `当前页面：${getLanguageLabel(detectedCode)}` : "当前页面：未识别";
  }, [language.sourceCode, pageLanguageDetection]);

  const handleOpenOptions = async (section?: string) => {
    const route = section ? `#/${section}` : "";
    await browser.tabs.create({ url: browser.runtime.getURL(`/options.html${route}`) });
  };

  const handleOpenOpenRouterKeys = async () => {
    await browser.tabs.create({ url: OPENROUTER_KEYS_URL });
  };

  return (
    <div className="popup-shell relative w-[320px] overflow-hidden bg-transparent">
      <div className="frosted-wallpaper" aria-hidden="true" />
      <div
        className="relative z-10 overflow-hidden border border-white/35 bg-white/18 text-[var(--color-text-primary)] shadow-[var(--shadow-glass-lg)] backdrop-blur-[36px]"
        style={{ animation: "popup-focus-in 250ms var(--ease-spring) both" }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_0%,rgba(255,255,255,0.52),transparent_38%),linear-gradient(135deg,rgba(255,255,255,0.24),rgba(255,255,255,0.06))]" />

        {/* Header */}
        <div className="relative px-4 pt-4 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[linear-gradient(135deg,#007AFF,#5E5CE6)] shadow-[0_10px_24px_rgba(0,122,255,0.28),inset_0_1px_0_rgba(255,255,255,0.36)]">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-[16px] font-semibold leading-tight tracking-tight">灵译</h1>
              <p className="mt-0.5 text-[11px] leading-tight text-[var(--color-text-secondary)]">懂语境的浏览器翻译助手</p>
            </div>
          </div>
        </div>

        <div className="relative mx-3 h-px bg-white/28" />

        {needsOpenRouterSetup && (
          <div className="relative mx-3 mt-3 rounded-[16px] border border-amber-300/55 bg-amber-100/28 p-3 text-amber-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.32)] backdrop-blur-[20px] dark:border-amber-200/25 dark:bg-amber-950/20 dark:text-amber-50">
            <div className="flex items-start gap-2.5">
              <Icon name="tabler:key" size={17} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300" />
              <div className="min-w-0">
                <div className="text-[12px] font-semibold">先配置 OpenRouter</div>
                <p className="mt-1 text-[10px] leading-relaxed opacity-80">
                  默认模型是 <code>openrouter/free</code>。填写自己的 API Key 后即可开始翻译；免费模型仍可能有额度、速率和可用性限制。
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleOpenOptions("provider-studio")}
                    className="rounded-full bg-amber-500/85 px-2.5 py-1 text-[10px] font-medium text-white transition-colors hover:bg-amber-500"
                  >
                    去设置 API Key
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenOpenRouterKeys()}
                    className="rounded-full border border-current/25 px-2.5 py-1 text-[10px] font-medium transition-colors hover:bg-white/20"
                  >
                    获取 Key
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Language */}
        <div className="relative px-3 py-3 space-y-2.5">
          <div className="rounded-[16px] border border-white/28 bg-white/12 p-3 backdrop-blur-[20px] shadow-[inset_0_1px_0_rgba(255,255,255,0.26)]">
            <div className="flex items-center justify-between gap-3 min-h-[34px]">
              <Label className="text-[12px] text-[var(--color-text-secondary)]">源语言</Label>
              <Select value={language.sourceCode} onValueChange={(v) => setLanguage({ ...language, sourceCode: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">自动检测</SelectItem>
                  <SelectItem value="eng">English</SelectItem>
                  <SelectItem value="cmn">中文</SelectItem>
                  <SelectItem value="jpn">日本語</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {pageLanguageHint && (
              <div className="mt-1 text-right text-[10px] leading-tight text-[var(--color-text-tertiary)]">
                {pageLanguageHint}
              </div>
            )}
            <div className="my-2 h-px bg-white/18" />
            <div className="flex items-center justify-between gap-3 min-h-[34px]">
              <Label className="text-[12px] text-[var(--color-text-secondary)]">目标语言</Label>
              <Select value={language.targetCode} onValueChange={(v) => setLanguage({ ...language, targetCode: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cmn">中文</SelectItem>
                  <SelectItem value="eng">English</SelectItem>
                  <SelectItem value="jpn">日本語</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-[16px] border border-white/28 bg-white/12 px-3 py-2.5 backdrop-blur-[20px] shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]">
            <div>
              <div className="text-[13px] font-medium">双语对照</div>
              <div className="text-[10px] text-[var(--color-text-tertiary)]">原文与译文同时显示</div>
            </div>
            <Switch
              checked={translate.displayMode === "bilingual"}
              onCheckedChange={(v) => {
                const mode = v ? "bilingual" : "translationOnly";
                setTranslate({ ...translate, mode, displayMode: mode });
              }}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="relative px-3 pb-3 pt-1 space-y-2.5">
          <button
            type="button"
            onClick={() => void handleOpenOptions()}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-white/30 bg-white/14 text-[13px] font-medium text-[var(--color-text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-[16px] transition-all duration-200 hover:bg-white/24 hover:shadow-[0_8px_22px_rgba(0,122,255,0.12),inset_0_1px_0_rgba(255,255,255,0.38)] active:scale-[0.98]"
          >
            <Icon name="tabler:settings" size={14} />
            打开设置
          </button>
          <div className="text-center text-[10px] text-[var(--color-text-tertiary)]">
            灵译 v0.1.2
          </div>
        </div>
      </div>
    </div>
  );
}

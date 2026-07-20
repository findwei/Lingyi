import { useAtom } from "jotai";
import { Icon } from "@/components/icon";
import { useTheme } from "@/components/providers/theme-provider";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { PageLayout } from "../../components/page-layout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { LANGUAGE_OPTIONS } from "@/utils/constants/languages";

const MODE_ICONS: Record<string, string> = {
  system: "tabler:device-desktop",
  light: "tabler:sun",
  dark: "tabler:moon",
};

export function GeneralPage() {
  const { themeMode, setThemeMode } = useTheme();
  const [siteControl, setSiteControl] = useAtom(configFieldsAtomMap.siteControl);
  const [language, setLanguage] = useAtom(configFieldsAtomMap.language);
  const [languageDetection, setLanguageDetection] = useAtom(configFieldsAtomMap.languageDetection);
  const [betaExperience, setBetaExperience] = useAtom(configFieldsAtomMap.betaExperience);
  const [providersConfig] = useAtom(configFieldsAtomMap.providersConfig);
  const [translate, setTranslate] = useAtom(configFieldsAtomMap.translate);
  const [selectionToolbar, setSelectionToolbar] = useAtom(configFieldsAtomMap.selectionToolbar);
  const [inputTranslation, setInputTranslation] = useAtom(configFieldsAtomMap.inputTranslation);

  const enabledProviders = providersConfig.filter((p) => p.enabled);

  const renderProviderSelect = (
    label: string,
    currentProviderId: string,
    onChange: (providerId: string) => void,
  ) => {
    const current = providersConfig.find((p) => p.id === currentProviderId);
    const isInvalid = currentProviderId !== "" && (!current || !current.enabled);

    return (
      <ConfigRow label={label}>
        <div className="flex items-center gap-2">
          <Select value={isInvalid ? "" : currentProviderId} onValueChange={onChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue>
                {isInvalid ? (
                  <span className="text-destructive">当前服务商不可用</span>
                ) : (
                  current?.name ?? "选择服务商"
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {enabledProviders.length === 0 && (
                <div className="px-2 py-3 text-[12px] text-muted-foreground text-center">
                  没有已启用的服务商
                </div>
              )}
              {enabledProviders.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isInvalid && (
            <span className="text-[11px] text-destructive">已禁用或已删除</span>
          )}
        </div>
      </ConfigRow>
    );
  };

  return (
    <PageLayout title="通用设置" description="语言、外观、翻译服务商">
      {/* 翻译语言 */}
      <ConfigCard title="翻译语言" description="设置默认的源语言和目标语言">
        <ConfigRow label="源语言">
          <Select
            value={language.sourceCode}
            onValueChange={(v) => setLanguage({ ...language, sourceCode: v })}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">自动检测</SelectItem>
              {LANGUAGE_OPTIONS.map((option) => (
                <SelectItem key={option.code} value={option.code}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ConfigRow>
        <ConfigRow label="目标语言">
          <Select
            value={language.targetCode}
            onValueChange={(v) => setLanguage({ ...language, targetCode: v })}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {LANGUAGE_OPTIONS.map((option) => (
                <SelectItem key={option.code} value={option.code}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ConfigRow>
        <ConfigRow label="检测模式">
          <Select
            value={languageDetection.mode}
            onValueChange={(mode) => setLanguageDetection({ ...languageDetection, mode: mode as "basic" | "llm" })}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="basic">本地检测（推荐）</SelectItem>
              <SelectItem value="llm">LLM 检测</SelectItem>
            </SelectContent>
          </Select>
        </ConfigRow>
        {languageDetection.mode === "llm" && (
          <ConfigRow label="检测服务商">
            <Select
              value={languageDetection.providerId ?? ""}
              onValueChange={(providerId) => setLanguageDetection({ ...languageDetection, providerId })}
            >
              <SelectTrigger><SelectValue placeholder="选择服务商" /></SelectTrigger>
              <SelectContent>
                {enabledProviders.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </ConfigRow>
        )}
      </ConfigCard>

      {/* 翻译服务商 */}
      <ConfigCard
        title="翻译服务商"
        description="为不同的翻译场景独立选择已启用的服务商。每个场景可以使用不同的免费或 AI 服务商。"
      >
        {renderProviderSelect(
          "网页翻译",
          translate.providerId,
          (providerId) => setTranslate({ ...translate, providerId }),
        )}
        {renderProviderSelect(
          "划词翻译",
          selectionToolbar.features.translate.providerId,
          (providerId) =>
            setSelectionToolbar({
              ...selectionToolbar,
              features: {
                ...selectionToolbar.features,
                translate: {
                  ...selectionToolbar.features.translate,
                  providerId,
                },
              },
            }),
        )}
        {renderProviderSelect(
          "输入框翻译",
          inputTranslation.providerId,
          (providerId) => setInputTranslation({ ...inputTranslation, providerId }),
        )}
      </ConfigCard>

      {/* 外观 */}
      <ConfigCard title="外观" description="选择主题模式">
        <ConfigRow label="主题">
          <Select value={themeMode} onValueChange={(v) => setThemeMode(v as "system" | "light" | "dark")}>
            <SelectTrigger className="w-[140px]">
              <SelectValue>
                <span className="flex items-center gap-1.5">
                  <Icon name={MODE_ICONS[themeMode] || "tabler:device-desktop"} size={14} />
                  {themeMode === "system" ? "跟随系统" : themeMode === "light" ? "浅色" : "深色"}
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">
                <span className="flex items-center gap-1.5"><Icon name={MODE_ICONS.system} size={14} />跟随系统</span>
              </SelectItem>
              <SelectItem value="light">
                <span className="flex items-center gap-1.5"><Icon name={MODE_ICONS.light} size={14} />浅色</span>
              </SelectItem>
              <SelectItem value="dark">
                <span className="flex items-center gap-1.5"><Icon name={MODE_ICONS.dark} size={14} />深色</span>
              </SelectItem>
            </SelectContent>
          </Select>
        </ConfigRow>
      </ConfigCard>

      {/* 站点控制 */}
      <ConfigCard title="站点控制" description="设置哪些网站启用或禁用翻译">
        <ConfigRow>
          <RadioGroup
            value={siteControl.mode}
            onValueChange={(v) => setSiteControl({ ...siteControl, mode: v as "blacklist" | "whitelist" })}
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="blacklist" id="mode-blacklist" />
              <Label htmlFor="mode-blacklist" className="text-[13px]">黑名单（默认翻译）</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="whitelist" id="mode-whitelist" />
              <Label htmlFor="mode-whitelist" className="text-[13px]">白名单（仅翻译指定）</Label>
            </div>
          </RadioGroup>
        </ConfigRow>
      </ConfigCard>

      {/* Beta 体验 */}
      {/* <ConfigCard title="实验功能" description="提前体验开发中的新功能">
        <ConfigRow label="启用实验功能">
          <Switch
            checked={betaExperience.enabled}
            onCheckedChange={(checked) => setBetaExperience({ enabled: checked })}
          />
        </ConfigRow>
      </ConfigCard> */}
    </PageLayout>
  );
}

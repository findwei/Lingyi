import { useAtom } from "jotai";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { PageLayout } from "../../components/page-layout";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Select, SelectItem, SelectContent, SelectValue, SelectTrigger } from "@/components/ui/select";
import { TRANSLATION_NODE_STYLE } from "@/types/config/translate";
import { LANGUAGE_OPTIONS } from "@/utils/constants/languages";

export function TranslationPage() {
  const [translate, setTranslate] = useAtom(configFieldsAtomMap.translate);
  const [providersConfig] = useAtom(configFieldsAtomMap.providersConfig);

  const enabledProviders = providersConfig.filter((p: any) => p.enabled);

  // 检查当前选中的 provider 是否是 Google Translate 或 Microsoft Translator
  const currentProvider = providersConfig.find((p: any) => p.id === translate.providerId);
  const isNonAPIProvider = currentProvider?.provider === "google-translate" || currentProvider?.provider === "microsoft-translate";

  const updateTranslate = (partial: Record<string, unknown>) => {
    setTranslate({ ...translate, ...partial } as any);
  };

  const updateDisplayMode = (mode: "bilingual" | "translationOnly") => {
    updateTranslate({ mode, displayMode: mode });
  };

  const togglePageLanguage = (field: "autoTranslateLanguages" | "skipLanguages", code: string) => {
    const current = translate.page[field];
    const next = current.includes(code)
      ? current.filter((item) => item !== code)
      : [...current, code];
    updateTranslate({ page: { ...translate.page, [field]: next } });
  };

  return (
    <PageLayout title="阅读翻译" description="页面阅读翻译、双语样式、快捷键与 Prompt">

      {/* 翻译模式 */}
      <ConfigCard title="翻译模式" description="选择双语对照或仅显示译文">
        <ConfigRow>
          <RadioGroup value={translate.displayMode} onValueChange={(v) => updateDisplayMode(v as "bilingual" | "translationOnly")}>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="bilingual" id="mode-bi" />
              <Label htmlFor="mode-bi">双语对照</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="translationOnly" id="mode-to" />
              <Label htmlFor="mode-to">仅译文</Label>
            </div>
          </RadioGroup>
        </ConfigRow>
      </ConfigCard>

      {/* 翻译范围 */}
      <ConfigCard title="翻译范围" description="控制翻译页面的哪些区域">
        <ConfigRow>
          <RadioGroup value={translate.page.range} onValueChange={(v) => updateTranslate({ page: { ...translate.page, range: v } })}>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="main" id="range-main" />
              <Label htmlFor="range-main">仅主要内容</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="all" id="range-all" />
              <Label htmlFor="range-all">整个页面</Label>
            </div>
          </RadioGroup>
        </ConfigRow>
      </ConfigCard>

      {/* 自动翻译 */}
      <ConfigCard title="自动阅读翻译" description="打开页面时自动翻译，无需手动点击悬浮操作坞">
        <ConfigRow label="启用自动翻译">
          <Switch checked={translate.page.autoTranslate}
            onCheckedChange={(v) => updateTranslate({ page: { ...translate.page, autoTranslate: v } })} />
        </ConfigRow>
        <ConfigRow label="自动翻译语言">
          <div className="flex flex-wrap gap-2">
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.code}
                type="button"
                className={`rounded-full border px-2.5 py-1 text-[12px] ${translate.page.autoTranslateLanguages.includes(option.code) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
                onClick={() => togglePageLanguage("autoTranslateLanguages", option.code)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </ConfigRow>
      </ConfigCard>

      {/* 翻译 Provider */}
      <ConfigCard title="阅读引擎" description="选择用于页面阅读翻译的模型或免费引擎">
        <ConfigRow label="翻译引擎">
          <Select value={translate.providerId} onValueChange={(v) => updateTranslate({ providerId: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {enabledProviders.map((p: any) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ConfigRow>
      </ConfigCard>

      {/* AI 内容感知 */}
      <ConfigCard title="AI 内容感知翻译" description="提取页面上下文信息，让 AI 翻译更准确">
        <ConfigRow label="启用内容感知">
          <Switch checked={translate.enableAIContentAware}
            onCheckedChange={(v) => updateTranslate({ enableAIContentAware: v })} />
        </ConfigRow>
      </ConfigCard>

      {/* 翻译节点样式 */}
      <ConfigCard title="翻译节点样式" description="设置页面翻译文本的外观">
        <ConfigRow label="样式预设">
          <Select
            value={translate.translationNodeStyle.preset}
            onValueChange={(v) => updateTranslate({ translationNodeStyle: { ...translate.translationNodeStyle, preset: v } })}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TRANSLATION_NODE_STYLE.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ConfigRow>
        <ConfigRow label="自定义 CSS">
          <Switch
            checked={translate.translationNodeStyle.isCustom}
            onCheckedChange={(v) => updateTranslate({ translationNodeStyle: { ...translate.translationNodeStyle, isCustom: v } })}
          />
        </ConfigRow>
        {translate.translationNodeStyle.isCustom && (
          <ConfigRow label="CSS 代码">
            <textarea
              className="flex w-full rounded-[10px] border border-border/70 bg-background/50 px-3 py-1.5 text-[13px] text-foreground placeholder:text-muted-foreground/55 transition-all duration-150 focus:outline-none focus:border-primary/60 focus:bg-background focus:ring-[3px] focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-40 min-h-[80px] resize-y font-mono"
              placeholder="输入自定义 CSS，如：color: #333; font-style: italic;"
              value={translate.translationNodeStyle.customCSS ?? ""}
              onChange={(e) => updateTranslate({ translationNodeStyle: { ...translate.translationNodeStyle, customCSS: e.target.value || null } })}
            />
          </ConfigRow>
        )}
      </ConfigCard>

      {/* 请求控制 */}
      <ConfigCard title="请求控制" description="调整并发数和每秒请求速率，避免触发 API 限流">
        {isNonAPIProvider && (
          <div className="mb-4 rounded-md bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 p-3 text-sm text-blue-800 dark:text-blue-200">
            <strong>提示：</strong>当前使用的 {currentProvider?.name} ，
            此配置不可修改。使用模型或其他 API 服务商可自定义并发数和每秒请求速率。
          </div>
        )}
        <ConfigRow label="并发请求数">
          <Input type="number" min={1} className="w-[100px]"
            value={isNonAPIProvider ? 3 : translate.requestQueueConfig.capacity}
            disabled={isNonAPIProvider}
            onChange={(e) => updateTranslate({ requestQueueConfig: { ...translate.requestQueueConfig, capacity: Number(e.target.value) } })} />
        </ConfigRow>
        <ConfigRow label="每秒请求数">
          <Input type="number" min={1} className="w-[100px]"
            value={isNonAPIProvider ? 2 : translate.requestQueueConfig.rate}
            disabled={isNonAPIProvider}
            onChange={(e) => updateTranslate({ requestQueueConfig: { ...translate.requestQueueConfig, rate: Number(e.target.value) } })} />
        </ConfigRow>
      </ConfigCard>

      {/* 批处理 */}
      <ConfigCard title="批处理" description="合并多个翻译请求以减少 API 调用">
        <ConfigRow label="最大字符数/批">
          <Input type="number" min={1} className="w-[100px]"
            value={translate.batchQueueConfig.maxCharactersPerBatch}
            onChange={(e) => updateTranslate({ batchQueueConfig: { ...translate.batchQueueConfig, maxCharactersPerBatch: Number(e.target.value) } })} />
        </ConfigRow>
        <ConfigRow label="最大条目/批">
          <Input type="number" min={1} className="w-[100px]"
            value={translate.batchQueueConfig.maxItemsPerBatch}
            onChange={(e) => updateTranslate({ batchQueueConfig: { ...translate.batchQueueConfig, maxItemsPerBatch: Number(e.target.value) } })} />
        </ConfigRow>
      </ConfigCard>

      {/* 段落过滤 */}
      <ConfigCard title="段落过滤" description="跳过过短的文本">
        <ConfigRow label="最少字符数">
          <Input type="number" min={1} className="w-[100px]"
            value={translate.page.minCharactersPerNode}
            onChange={(e) => updateTranslate({ page: { ...translate.page, minCharactersPerNode: Number(e.target.value) } })} />
        </ConfigRow>
        <ConfigRow label="最少词数">
          <Input type="number" min={1} className="w-[100px]"
            value={translate.page.minWordsPerNode}
            onChange={(e) => updateTranslate({ page: { ...translate.page, minWordsPerNode: Number(e.target.value) } })} />
        </ConfigRow>
      </ConfigCard>

      {/* 跳过的语言 */}
      <ConfigCard title="跳过语言" description="页面语言或段落语言匹配时跳过翻译">
        <ConfigRow label="目标语言 = 页面语言时跳过">
          <Switch checked={translate.page.enableTargetLanguageSkip}
            onCheckedChange={(v) => updateTranslate({ page: { ...translate.page, enableTargetLanguageSkip: v } })} />
        </ConfigRow>
        <ConfigRow label="跳过指定语言">
          <div className="flex flex-wrap gap-2">
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.code}
                type="button"
                className={`rounded-full border px-2.5 py-1 text-[12px] ${translate.page.skipLanguages.includes(option.code) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
                onClick={() => togglePageLanguage("skipLanguages", option.code)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </ConfigRow>
      </ConfigCard>
    </PageLayout>
  );
}

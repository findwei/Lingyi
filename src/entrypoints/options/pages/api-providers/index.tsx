import { useAtom, useSetAtom } from "jotai";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { PROVIDER_ITEMS, DEFAULT_LLM_PROVIDER_MODELS, PROVIDER_BASE_URL_PLACEHOLDERS } from "@/utils/constants/providers";
import { PageLayout } from "../../components/page-layout";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { EntityEditorLayout, EntityListRail } from "../../components/entity-editor-layout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { TranslateProviderTypes } from "@/types/config/provider";
import { browser } from "#imports";

// Provider 分组
const PROVIDER_GROUPS: Record<string, { title: string; types: readonly string[] }> = {
  builtInProviders: {
    title: "内置 AI Provider",
    types: ["openai", "anthropic", "deepseek", "google", "azure", "xai", "bedrock", "groq", "deepinfra", "mistral", "togetherai", "cohere", "fireworks", "cerebras", "replicate", "perplexity", "vercel", "alibaba", "moonshotai", "huggingface"],
  },
  openaiCompatibleProviders: {
    title: "OpenAI 兼容 Provider",
    types: ["openrouter", "siliconflow", "atlascloud", "tensdaq", "volcengine", "minimax", "mimo", "ollama", "openai-compatible"],
  },
  freeTranslationProviders: {
    title: "免费免密翻译",
    types: ["microsoft-translate", "google-translate"],
  },
  pureTranslationProviders: {
    title: "纯翻译引擎",
    types: ["deeplx", "deepl"],
  },
};

function generateProviderId(type: string): string {
  return `${type}-${Date.now()}`;
}

export function ApiProvidersPage() {
  const [providersConfig, setProvidersConfig] = useAtom(configFieldsAtomMap.providersConfig);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const handleAddProvider = (providerType: TranslateProviderTypes) => {
    const items = PROVIDER_ITEMS[providerType];
    const defaultModel = DEFAULT_LLM_PROVIDER_MODELS[providerType];
    const newProvider: any = {
      id: generateProviderId(providerType),
      name: items?.name ?? providerType,
      enabled: true,
      provider: providerType,
    };

    if (defaultModel) {
      newProvider.model = { ...defaultModel };
      const placeholder = PROVIDER_BASE_URL_PLACEHOLDERS[providerType];
      if (placeholder) newProvider.baseURL = placeholder;
    }

    void setProvidersConfig([...providersConfig, newProvider]);
    setSelectedProviderId(newProvider.id);
    setIsAddOpen(false);
  };

  const selectedProvider = providersConfig.find((p: any) => p.id === selectedProviderId);

  const handleToggleEnabled = (id: string, enabled: boolean) => {
    void setProvidersConfig(
      providersConfig.map((p: any) => p.id === id ? { ...p, enabled } : p),
    );
  };

  const handleDelete = (id: string) => {
    void setProvidersConfig(providersConfig.filter((p: any) => p.id !== id));
    if (selectedProviderId === id) setSelectedProviderId(null);
  };

  const handleUpdateProvider = (id: string, updates: Record<string, unknown>) => {
    void setProvidersConfig(
      providersConfig.map((p: any) => p.id === id ? { ...p, ...updates } : p),
    );
  };

  return (
    <PageLayout title="模型与引擎" description="管理免费翻译引擎、AI Provider 与自定义兼容接口">
      <EntityEditorLayout
        list={
          <div className="space-y-2">
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="w-full">
                  <Icon name="tabler:plus" size={14} className="mr-1.5" />
                  添加引擎
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>添加引擎</DialogTitle>
                </DialogHeader>
                {Object.entries(PROVIDER_GROUPS).map(([key, group]) => (
                  <div key={key} className="mb-4">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">{group.title}</h4>
                    <div className="grid grid-cols-5 gap-1">
                      {group.types.map((type) => {
                        const info = PROVIDER_ITEMS[type];
                        return (
                          <button
                            key={type}
                            type="button"
                            className="provider-picker-item h-auto p-2.5 flex flex-col items-center gap-0.5 rounded-[10px] border border-transparent text-xs"
                            onClick={() => handleAddProvider(type as TranslateProviderTypes)}
                          >
                            {info?.logo ? (
                              <img
                                src={browser.runtime.getURL(info.logo as never)}
                                alt={info.name}
                                className="w-8 h-8 object-contain mb-0.5"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center mb-0.5">
                                <Icon name="tabler:api" size={16} />
                              </div>
                            )}
                            <span className="relative z-10 font-medium text-[12px]">{info?.name ?? type}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </DialogContent>
            </Dialog>

            <EntityListRail>
              {[...providersConfig].reverse().map((provider: any) => (
                <div
                  key={provider.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedProviderId(provider.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedProviderId(provider.id);
                    }
                  }}
                  data-active={selectedProviderId === provider.id ? "true" : "false"}
                  className="provider-rail-item w-full px-3.5 py-2.5 flex items-center justify-between text-left cursor-default"
                >
                  <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                    {(() => {
                      const info = PROVIDER_ITEMS[provider.provider];
                      return info?.logo ? (
                        <img
                          src={browser.runtime.getURL(info.logo as never)}
                          alt={info.name}
                          className="provider-logo w-5 h-5 object-contain shrink-0"
                        />
                      ) : (
                        <div className="provider-logo w-5 h-5 rounded bg-white/16 backdrop-blur-[10px] flex items-center justify-center shrink-0">
                          <Icon name="tabler:api" size={12} />
                        </div>
                      );
                    })()}
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium truncate">{provider.name}</div>
                      <div className="text-[11px] text-muted-foreground">{provider.provider}</div>
                    </div>
                  </div>
                  <Switch
                    checked={provider.enabled}
                    onCheckedChange={(v) => handleToggleEnabled(provider.id, v)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              ))}
            </EntityListRail>
          </div>
        }
        editor={
          selectedProvider ? (
            <ConfigCard
              title={selectedProvider.name}
              description={`类型: ${selectedProvider.provider}`}
            >
              <ConfigRow label="名称">
                <Input
                  className="w-[200px]"
                  value={selectedProvider.name}
                  onChange={(e) => handleUpdateProvider(selectedProvider.id, { name: e.target.value })}
                />
              </ConfigRow>

              {selectedProvider.provider === "microsoft-translate" && (
                <ConfigRow>
                  <p className="text-[12px] leading-relaxed text-muted-foreground">
                    该服务免 API Key，使用网页端公开翻译接口，适合基础翻译；高频使用可能被限流或临时不可用。
                  </p>
                </ConfigRow>
              )}

              {("google-translate" === selectedProvider.provider) && (
                <>
                  <ConfigRow label="API Key">
                    <Input
                      type="password"
                      className="w-[240px]"
                      placeholder="留空则使用内置公开 Key"
                      value={(selectedProvider as any).apiKey ?? ""}
                      onChange={(e) => handleUpdateProvider(selectedProvider.id, { apiKey: e.target.value || undefined })}
                    />
                  </ConfigRow>
                  <ConfigRow>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      该服务免 API Key，使用网页端公开翻译接口。留空则使用内置公开 Key；如遇限流可自行填入从 Google Translate 网页版提取的最新 Key。<br />
                      查找方法：打开 https://translate.google.com，在 DevTools Network 面板搜索 "translateHtml"。
                    </p>
                  </ConfigRow>
                </>
              )}

              {!("google-translate" === selectedProvider.provider || "microsoft-translate" === selectedProvider.provider) && (
                <ConfigRow label="API Key">
                  <Input
                    type="password"
                    className="w-[240px]"
                    placeholder="输入 API Key..."
                    value={(selectedProvider as any).apiKey ?? ""}
                    onChange={(e) => handleUpdateProvider(selectedProvider.id, { apiKey: e.target.value || undefined })}
                  />
                </ConfigRow>
              )}

              {"baseURL" in selectedProvider && (
                <ConfigRow label="Base URL">
                  <Input
                    className="w-[280px]"
                    placeholder={PROVIDER_BASE_URL_PLACEHOLDERS[selectedProvider.provider] ?? ""}
                    value={(selectedProvider as any).baseURL ?? ""}
                    onChange={(e) => handleUpdateProvider(selectedProvider.id, { baseURL: e.target.value || undefined })}
                  />
                </ConfigRow>
              )}

              {"model" in selectedProvider && (
                <ConfigRow label="Model" vertical>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Switch
                      checked={(selectedProvider as any).model?.isCustomModel ?? false}
                      onCheckedChange={(v) => handleUpdateProvider(selectedProvider.id, {
                        model: { ...(selectedProvider as any).model, isCustomModel: v, customModel: v ? ((selectedProvider as any).model?.customModel ?? (selectedProvider as any).model?.model ?? "") : null },
                      })}
                    />
                    <span className="text-[12px] text-muted-foreground">自定义模型 ID</span>
                  </div>
                  {(selectedProvider as any).model?.isCustomModel ? (
                    <Input
                      className="w-full"
                      placeholder="输入模型 ID..."
                      value={(selectedProvider as any).model?.customModel ?? ""}
                      onChange={(e) => handleUpdateProvider(selectedProvider.id, {
                        model: { ...(selectedProvider as any).model, customModel: e.target.value },
                      })}
                    />
                  ) : (
                    <Input
                      className="w-full"
                      placeholder={`默认: ${(selectedProvider as any).model?.model ?? ""}`}
                      value={(selectedProvider as any).model?.model ?? ""}
                      onChange={(e) => handleUpdateProvider(selectedProvider.id, {
                        model: { ...(selectedProvider as any).model, model: e.target.value },
                      })}
                    />
                  )}
                </ConfigRow>
              )}

              <ConfigRow>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDelete(selectedProvider.id)}
                >
                  <Icon name="tabler:trash" size={14} className="mr-1.5" />
                  删除引擎
                </Button>
              </ConfigRow>
            </ConfigCard>
          ) : (
            <div className="flex items-center justify-center h-48 text-[13px] text-muted-foreground grouped-inset">
              选择一个引擎进行编辑
            </div>
          )
        }
      />
    </PageLayout>
  );
}

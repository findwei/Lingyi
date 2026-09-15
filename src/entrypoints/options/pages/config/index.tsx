import { useRef, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Icon } from "@/components/icon";
import { configAtom, writeConfigAtom } from "@/utils/atoms/config";
import { DEFAULT_CONFIG, CONFIG_SCHEMA_VERSION } from "@/utils/constants/config";
import { migrateConfig } from "@/utils/config/migration";
import { storage } from "#imports";
import type { ConfigMeta } from "@/types/config/meta";
import { PageLayout } from "../../components/page-layout";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { Button } from "@/components/ui/button";

export function ConfigPage() {
  const setConfig = useSetAtom(writeConfigAtom);
  const currentConfig = useAtomValue(configAtom);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [importMessage, setImportMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(currentConfig, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "lingyi-config.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // 重置 input 以支持重复选择同一文件
    if (e.target) e.target.value = "";

    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      // 简单校验：确保是配置对象（需包 含核心字段）
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("文件格式不正确：不是有效的配置对象");
      }
      if (!parsed.providersConfig || !parsed.translate || !parsed.language) {
        throw new Error("文件格式不正确：缺少核心配置字段（providersConfig, translate, language）");
      }

      await setConfig(() => migrateConfig(parsed));
      await storage.setMeta<ConfigMeta>("local:config", {
        schemaVersion: CONFIG_SCHEMA_VERSION,
        lastModifiedAt: Date.now(),
      });

      setImportMessage({ type: "success", text: "配置导入成功" });
      setTimeout(() => setImportMessage(null), 3000);
    } catch (err) {
      const message = err instanceof SyntaxError
        ? "文件格式错误：无法解析 JSON"
        : (err as Error).message;
      setImportMessage({ type: "error", text: message });
      setTimeout(() => setImportMessage(null), 5000);
    }
  };

  const handleReset = async () => {
    void setConfig(() => structuredClone(DEFAULT_CONFIG));
    // 同步更新 meta，确保下次 initializeConfig 不会重复执行迁移
    await storage.setMeta<ConfigMeta>("local:config", {
      schemaVersion: CONFIG_SCHEMA_VERSION,
      lastModifiedAt: Date.now(),
    });
    setResetConfirm(false);
  };

  return (
    <PageLayout title="配置管理" description="备份、恢复和重置配置">
      <ConfigCard title="导出配置" description="将当前配置导出为 JSON 文件">
        <ConfigRow>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Icon name="tabler:download" size={14} className="mr-1.5" />
            导出配置
          </Button>
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="导入配置" description="从 JSON 文件恢复配置，会覆盖当前所有设置">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportFile}
        />
        <ConfigRow>
          <Button variant="outline" size="sm" onClick={handleImportClick}>
            <Icon name="tabler:upload" size={14} className="mr-1.5" />
            导入配置
          </Button>
        </ConfigRow>
        {importMessage && (
          <ConfigRow>
            <p className={`text-[12px] leading-relaxed ${importMessage.type === "success" ? "text-green-600" : "text-destructive"}`}>
              {importMessage.text}
            </p>
          </ConfigRow>
        )}
      </ConfigCard>

      <ConfigCard title="重置配置" description="恢复为默认设置，此操作不可撤销">
        {resetConfirm ? (
          <ConfigRow vertical label="确认要重置所有配置吗？所有 API Key 和个人设置将被清除。">
            <div className="flex gap-2">
              <Button variant="destructive" size="sm" onClick={handleReset}>确认重置</Button>
              <Button variant="outline" size="sm" onClick={() => setResetConfirm(false)}>取消</Button>
            </div>
          </ConfigRow>
        ) : (
          <ConfigRow>
            <Button variant="outline" size="sm" className="text-destructive" onClick={() => setResetConfirm(true)}>
              <Icon name="tabler:alert-triangle" size={14} className="mr-1.5" />
              重置为默认配置
            </Button>
          </ConfigRow>
        )}
      </ConfigCard>

      <ConfigCard title="关于灵译" description="灵译 (Lingyi) — AI 驱动的浏览器翻译插件">
        <ConfigRow vertical>
          <div className="text-[12px] text-muted-foreground space-y-0.5">
            <p>版本: 0.1.2</p>
            <p>技术栈: WXT + React 19 + Vercel AI SDK</p>
            <p>支持 25+ AI Provider</p>
          </div>
        </ConfigRow>
      </ConfigCard>
    </PageLayout>
  );
}

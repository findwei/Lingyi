import { useAtom } from "jotai";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { PageLayout } from "../../components/page-layout";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export function SelectionToolbarPage() {
  const [selectionToolbar, setSelectionToolbar] = useAtom(configFieldsAtomMap.selectionToolbar);
  const quickSelectConfig = selectionToolbar;

  return (
    <PageLayout title="划选查译" description="选中文本后弹出的 Lingyi 查译浮层">
      <ConfigCard title="启用">
        <ConfigRow label="选中文本时显示划选查译浮层">
          <Switch checked={quickSelectConfig.enabled}
            onCheckedChange={(v) => setSelectionToolbar({ ...selectionToolbar, enabled: v })} />
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="功能开关">
        <ConfigRow label="翻译">
          <Switch checked={selectionToolbar.features.translate.enabled}
            onCheckedChange={(v) => setSelectionToolbar({
              ...selectionToolbar,
              features: { ...selectionToolbar.features, translate: { ...selectionToolbar.features.translate, enabled: v } },
            })} />
        </ConfigRow>
        {selectionToolbar.features.translate.enabled && (
          <ConfigRow label="自动翻译">
            <Switch checked={selectionToolbar.features.translate.autoTranslate}
              onCheckedChange={(v) => setSelectionToolbar({
                ...selectionToolbar,
                features: { ...selectionToolbar.features, translate: { ...selectionToolbar.features.translate, autoTranslate: v } },
              })} />
          </ConfigRow>
        )}
        <ConfigRow label="朗读">
          <Switch checked={selectionToolbar.features.speak.enabled}
            onCheckedChange={(v) => setSelectionToolbar({
              ...selectionToolbar,
              features: { ...selectionToolbar.features, speak: { ...selectionToolbar.features.speak, enabled: v } },
            })} />
        </ConfigRow>
        {selectionToolbar.features.speak.enabled && (
          <ConfigRow label="自动朗读">
            <Switch checked={selectionToolbar.features.speak.autoPlay}
              onCheckedChange={(v) => setSelectionToolbar({
                ...selectionToolbar,
                features: { ...selectionToolbar.features, speak: { ...selectionToolbar.features.speak, autoPlay: v } },
              })} />
          </ConfigRow>
        )}
      </ConfigCard>

      <ConfigCard title="透明度" description="划选查译浮层背景透明度">
        <ConfigRow label={`透明度 (${selectionToolbar.opacity}%)`} vertical>
          <input type="range" min={0} max={100} value={selectionToolbar.opacity}
            onChange={(e) => setSelectionToolbar({ ...selectionToolbar, opacity: Number(e.target.value) })}
            className="w-full accent-primary" />
        </ConfigRow>
      </ConfigCard>
    </PageLayout>
  );
}

import { useAtom } from "jotai";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { PageLayout } from "../../components/page-layout";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { Switch } from "@/components/ui/switch";

export function ContextMenuPage() {
  const [contextMenu, setContextMenu] = useAtom(configFieldsAtomMap.contextMenu);

  return (
    <PageLayout title="右键菜单" description="选中文本右键翻译">
      <ConfigCard title="启用右键翻译">
        <ConfigRow label="选中文本后在右键菜单显示翻译选项">
          <Switch checked={contextMenu.enabled}
            onCheckedChange={(v) => setContextMenu({ enabled: v })} />
        </ConfigRow>
      </ConfigCard>
    </PageLayout>
  );
}

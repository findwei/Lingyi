import { useAtom } from "jotai";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { PageLayout } from "../../components/page-layout";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectItem, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

export function InputTranslationPage() {
  const [inputTranslation, setInputTranslation] = useAtom(configFieldsAtomMap.inputTranslation);
  const writingAssistConfig = inputTranslation;

  return (
    <PageLayout title="写作辅助" description="在网页输入框中连续按空格触发即时翻译与改写">
      <ConfigCard title="启用">
        <ConfigRow label="输入框三空格触发写作辅助">
          <Switch checked={writingAssistConfig.enabled}
            onCheckedChange={(v) => setInputTranslation({ ...inputTranslation, enabled: v })} />
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="翻译方向">
        <ConfigRow label="源语言">
          <Select value={inputTranslation.fromLang} onValueChange={(v) => setInputTranslation({ ...inputTranslation, fromLang: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="sourceCode">配置的源语言</SelectItem>
              <SelectItem value="targetCode">配置的目标语言</SelectItem>
              <SelectItem value="eng">English</SelectItem>
              <SelectItem value="cmn">中文</SelectItem>
              <SelectItem value="jpn">日本語</SelectItem>
            </SelectContent>
          </Select>
        </ConfigRow>
        <ConfigRow label="目标语言">
          <Select value={inputTranslation.toLang} onValueChange={(v) => setInputTranslation({ ...inputTranslation, toLang: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="sourceCode">配置的源语言</SelectItem>
              <SelectItem value="targetCode">配置的目标语言</SelectItem>
              <SelectItem value="eng">English</SelectItem>
              <SelectItem value="cmn">中文</SelectItem>
            </SelectContent>
          </Select>
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="触发阈值" description="连续空格的检测间隔">
        <ConfigRow label="触发间隔 (ms)">
          <Input type="number" min={100} max={1000} className="w-[100px]"
            value={inputTranslation.timeThreshold}
            onChange={(e) => setInputTranslation({ ...inputTranslation, timeThreshold: Number(e.target.value) })} />
        </ConfigRow>
      </ConfigCard>
    </PageLayout>
  );
}

import { useAtom } from "jotai";
import { configFieldsAtomMap } from "@/utils/atoms/config";
import { PageLayout } from "../../components/page-layout";
import { ConfigCard, ConfigRow } from "../../components/config-card";
import { Switch } from "@/components/ui/switch";
import { Select, SelectItem, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

export function FloatingButtonPage() {
  const [floatingButton, setFloatingButton] = useAtom(configFieldsAtomMap.floatingButton);

  const patternsText = floatingButton.disabledFloatingButtonPatterns.join("\n");

  return (
    <PageLayout title="悬浮操作坞" description="把页面侧边按钮升级为灵译玻璃操作坞：翻译页面，也能快速回到设置。">
      <ConfigCard title="启用">
        <ConfigRow label="在页面上显示悬浮操作坞">
          <Switch checked={floatingButton.enabled}
            onCheckedChange={(v) => setFloatingButton({ ...floatingButton, enabled: v })} />
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="外观预览" description="悬浮操作坞会在网页中使用独立 Shadow DOM，不受页面样式影响。">
        <ConfigRow label="玻璃操作坞" vertical>
          <div className="rounded-[18px] border border-separator bg-grouped-bg p-4">
            <div className="mx-auto flex w-fit items-center gap-1.5 rounded-full border border-white/50 bg-white/75 p-1 shadow-[0_14px_34px_rgba(0,0,0,0.12),0_6px_18px_rgba(0,122,255,0.18)] backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/75">
              <button type="button" aria-label="打开悬浮操作坞设置" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-muted shadow-sm dark:bg-white/10">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 15.5A3.5 3.5 0 1 0 12 8a3.5 3.5 0 0 0 0 7.5Z" />
                  <path d="M19.43 12.98c.04-.32.07-.65.07-.98s-.02-.66-.07-.98l2.11-1.65a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.6-.22l-2.49 1a7.28 7.28 0 0 0-1.7-.98L14.5 2.42A.5.5 0 0 0 14 2h-4a.5.5 0 0 0-.5.42L9.13 5.07c-.6.24-1.18.57-1.7.98l-2.49-1a.5.5 0 0 0-.6.22l-2 3.46a.5.5 0 0 0 .12.64l2.11 1.65c-.04.32-.07.65-.07.98s.02.66.07.98l-2.11 1.65a.5.5 0 0 0-.12.64l2 3.46c.13.22.39.31.62.22l2.47-1c.52.4 1.1.73 1.7.98l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.6-.25 1.18-.58 1.7-.98l2.47 1c.23.09.49 0 .62-.22l2-3.46a.5.5 0 0 0-.12-.64l-2.11-1.65Z" />
                </svg>
              </button>
              <span className="px-1 text-[12px] font-semibold tracking-[-0.01em] text-foreground">翻译页面</span>
              <button type="button" aria-label="翻译页面" className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 via-blue-500 to-blue-700 text-white shadow-[0_5px_16px_rgba(0,122,255,0.34)]">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                  <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04z" />
                  <path d="M18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12Zm-2.62 7 1.62-4.33L19.12 17h-3.24Z" />
                </svg>
              </button>
            </div>
            <p className="mt-3 text-center text-[12px] text-muted">悬停或键盘聚焦时展开；右侧蓝色为主翻译动作，左侧齿轮打开此设置页。</p>
          </div>
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="位置" description="操作坞会贴近页面边缘，并向页面内部展开。">
        <ConfigRow label="左右侧">
          <Select value={floatingButton.side} onValueChange={(v) => setFloatingButton({ ...floatingButton, side: v as "left" | "right" })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="left">左侧</SelectItem>
              <SelectItem value="right">右侧</SelectItem>
            </SelectContent>
          </Select>
        </ConfigRow>
        <ConfigRow label={`垂直位置 (${Math.round(floatingButton.position * 100)}%)`} vertical>
          <input type="range" min={0} max={100}
            value={Math.round(floatingButton.position * 100)}
            onChange={(e) => setFloatingButton({ ...floatingButton, position: Number(e.target.value) / 100 })}
            className="w-full accent-primary" />
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="行为" description="操作坞目前提供两个动作：翻译页面和打开悬浮操作坞设置。">
        <ConfigRow label="主按钮动作">
          <Select value={floatingButton.clickAction} onValueChange={(v) => setFloatingButton({ ...floatingButton, clickAction: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="translate">翻译当前页面</SelectItem>
            </SelectContent>
          </Select>
        </ConfigRow>
      </ConfigCard>

      <ConfigCard title="隐藏规则" description="每行一个正则表达式，匹配的网址不会显示悬浮操作坞。">
        <ConfigRow label="禁用网址模式" vertical>
          <textarea
            value={patternsText}
            onChange={(e) => setFloatingButton({
              ...floatingButton,
              disabledFloatingButtonPatterns: e.target.value.split("\n").map(v => v.trim()).filter(Boolean),
            })}
            placeholder="例如：^https://mail\.example\.com"
            className="min-h-24 w-full rounded-[10px] border border-border/70 bg-background/50 px-3 py-2.5 text-[13px] outline-none transition-all duration-150 focus:border-primary/60 focus:ring-[3px] focus:ring-primary/15 placeholder:text-muted-foreground/50"
          />
        </ConfigRow>
      </ConfigCard>
    </PageLayout>
  );
}

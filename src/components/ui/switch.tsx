import * as RadixSwitch from "@radix-ui/react-switch";
import { cn } from "@/utils/styles/utils";

/**
 * Apple / iOS 风格 Toggle 开关
 * - 柔和 track 色彩
 * - 白色 thumb 带微阴影
 * - 平滑过渡
 */
interface SwitchProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  onClick?: (e: React.MouseEvent) => void;
}

export function Switch({ id, checked, onCheckedChange, disabled, onClick }: SwitchProps) {
  return (
    <RadixSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "lingyi-switch relative inline-flex h-[24px] w-[44px] shrink-0 cursor-pointer items-center rounded-full",
        "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/20",
        "disabled:cursor-not-allowed disabled:opacity-40",
        checked ? "is-on" : "is-off",
      )}
    >
      <span className="lingyi-switch-glow" aria-hidden="true" />
      <RadixSwitch.Thumb
        className={cn(
          "lingyi-switch-thumb pointer-events-none relative block h-[20px] w-[20px] rounded-full",
          checked ? "translate-x-[22px]" : "translate-x-[2px]",
        )}
      >
        <span className="lingyi-switch-thumb-shine" aria-hidden="true" />
      </RadixSwitch.Thumb>
    </RadixSwitch.Root>
  );
}

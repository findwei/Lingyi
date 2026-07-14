import type { ReactNode } from "react";
import * as RadixSelect from "@radix-ui/react-select";
import { Icon } from "@/components/icon";
import { cn } from "@/utils/styles/utils";

interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
  id?: string;
}

/**
 * Apple 风格下拉选择器
 * - 中等圆角、细边框
 * - 弹出面板大圆角 + overlay shadow
 */
export function Select({ value, onValueChange, children, id }: SelectProps) {
  return (
    <RadixSelect.Root value={value} onValueChange={onValueChange}>
      <RadixSelect.Trigger
        id={id}
        className={cn(
          "inline-flex h-[28px] items-center gap-1.5 rounded-[10px] border border-white/35",
          "bg-white/14 backdrop-blur-[18px] px-3 text-[13px] text-[var(--color-text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]",
          "transition-all duration-150",
          "focus:outline-none focus:border-primary/60 focus:ring-[3px] focus:ring-primary/15",
          "disabled:cursor-not-allowed disabled:opacity-40",
        )}
      >
        <RadixSelect.Value />
        <RadixSelect.Icon>
          <Icon name="tabler:chevron-down" size={12} className="opacity-35" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          className={cn(
            "relative z-50 min-w-[8rem] overflow-hidden rounded-[14px]",
            "border border-white/35 glass-2 text-[var(--color-text-primary)]",
            "shadow-[0_16px_40px_-10px_rgba(0,0,0,0.10),0_4px_12px_-4px_rgba(0,0,0,0.06)]",
            "backdrop-blur-xl",
          )}
          sideOffset={4}
        >
          <RadixSelect.Viewport className="p-1.5">{children}</RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}

export function SelectItem({ value, children }: { value: string; children: ReactNode }) {
  return (
    <RadixSelect.Item
      value={value}
      className={cn(
        "relative flex w-full cursor-pointer select-none items-center rounded-[8px]",
        "py-1.5 pl-7 pr-2.5 text-[13px] outline-none",
        "focus:bg-primary/8 focus:text-foreground",
        "data-[state=checked]:text-primary data-[state=checked]:font-medium",
        "data-[disabled]:opacity-40",
        "transition-colors duration-100",
      )}
    >
      <RadixSelect.ItemIndicator className="absolute left-2">
        <Icon name="tabler:check" size={13} />
      </RadixSelect.ItemIndicator>
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
    </RadixSelect.Item>
  );
}

export function SelectValue({ children, placeholder }: { children?: ReactNode; placeholder?: string }) {
  return <span className="truncate">{children ?? placeholder ?? "选择..."}</span>;
}

export function SelectContent({ children }: { children: ReactNode }) { return children; }
export function SelectGroup({ children }: { children: ReactNode }) { return <>{children}</>; }
export function SelectTrigger({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return <>{children}</>;
}

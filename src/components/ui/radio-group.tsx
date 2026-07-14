import type { ReactNode } from "react";
import * as RadixRadioGroup from "@radix-ui/react-radio-group";
import { cn } from "@/utils/styles/utils";

interface RadioGroupProps {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
  className?: string;
}

/**
 * Apple 风格单选组
 * - 圆形 radio 带蓝色选中态
 * - 白色 inner dot
 */
export function RadioGroup({ value, onValueChange, children, className }: RadioGroupProps) {
  return (
    <RadixRadioGroup.Root value={value} onValueChange={onValueChange} className={cn("flex gap-5", className)}>
      {children}
    </RadixRadioGroup.Root>
  );
}

export function RadioGroupItem({ value, id, disabled }: { value: string; id?: string; disabled?: boolean }) {
  return (
    <RadixRadioGroup.Item
      value={value}
      id={id}
      disabled={disabled}
      className={cn(
        "aspect-square h-[18px] w-[18px] rounded-full",
        "border border-border/80",
        "bg-background",
        "transition-all duration-150",
        "focus:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/20",
        "disabled:cursor-not-allowed disabled:opacity-40",
        "data-[state=checked]:border-primary data-[state=checked]:bg-primary",
      )}
    >
      <RadixRadioGroup.Indicator className="flex items-center justify-center">
        <div className="h-[7px] w-[7px] rounded-full bg-white shadow-sm" />
      </RadixRadioGroup.Indicator>
    </RadixRadioGroup.Item>
  );
}

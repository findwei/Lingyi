import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/utils/styles/utils";

/**
 * Apple 风格输入框
 * - 中等圆角（10px），细边框
 * - 焦点时蓝色 ring
 * - 舒适高度
 */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-[28px] w-full rounded-[10px] border border-white/35",
        "bg-white/14 backdrop-blur-[18px] px-3 py-1.5 text-[13px] text-[var(--color-text-primary)]",
        "placeholder:text-muted-foreground/55",
        "transition-all duration-150",
        "focus:outline-none focus:border-primary/60 focus:bg-white/22",
        "focus:ring-[3px] focus:ring-primary/15",
        "disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

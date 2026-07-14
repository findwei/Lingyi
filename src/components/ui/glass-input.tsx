/**
 * GlassInput — 光晕扩散输入框
 *
 * focus-visible 时 accent 色光晕从 0→8px 扩散 300ms。
 * 可选 leftIcon / clearable。
 */
import { type ReactNode, forwardRef } from "react";
import { cn } from "@/utils/styles/utils";

export interface GlassInputProps
  extends Omit<React.ComponentPropsWithoutRef<"input">, "size"> {
  leftIcon?: ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  size?: "sm" | "md" | "lg";
}

const SIZE_MAP: Record<string, string> = {
  sm: "h-9 px-3 text-xs",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

export const GlassInput = forwardRef<HTMLInputElement, GlassInputProps>(
  (
    {
      leftIcon,
      clearable = false,
      onClear,
      size = "md",
      className,
      value,
      ...rest
    },
    ref,
  ) => {
    const hasValue = typeof value === "string" && value.length > 0;

    return (
      <div className="relative inline-flex items-center w-full">
        {leftIcon && (
          <span className="absolute left-0 flex items-center pl-3 text-[var(--color-text-tertiary)] pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          value={value}
          className={cn(
            "w-full rounded-lg",
            "bg-[var(--color-surface-2)]",
            "border border-[var(--color-glass-border-light)]",
            "outline-0.5 outline-[var(--color-glass-border-dark)] -outline-offset-0.5",
            "text-[var(--color-text-primary)]",
            "placeholder:text-[var(--color-text-tertiary)]",
            "transition-all duration-[var(--duration-normal)]",
            "focus:bg-[var(--color-surface-3)]",
            "focus:shadow-[var(--shadow-glass-lg)]",
            "focus-visible:animate-[focus-glow_300ms_ease-out] focus-visible:outline-none",
            SIZE_MAP[size],
            leftIcon && "pl-10",
            clearable && hasValue && "pr-10",
            className,
          )}
          {...rest}
        />
        {clearable && hasValue && onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="清除"
            className="absolute right-0 flex items-center pr-3 text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)] transition-colors"
          >
            ✕
          </button>
        )}
      </div>
    );
  },
);
GlassInput.displayName = "GlassInput";

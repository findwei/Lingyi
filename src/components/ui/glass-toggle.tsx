/**
 * GlassToggle — 弹性轨道开关
 *
 * thumb bounce 滑动 400ms + 轨道高光跟随。
 * 可选 statusDot（ON 时左侧 accent 色圆点）和 label。
 */
import { forwardRef, useId } from "react";
import { motion } from "framer-motion";
import { useSafeTransition, TRANSITIONS } from "@/lib/motion";
import { cn } from "@/utils/styles/utils";

export interface GlassToggleProps {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  disabled?: boolean;
  /** ON 时左侧 accent 色圆点 */
  statusDot?: boolean;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}

const SIZE_MAP = {
  sm: { track: "w-9 h-5", thumb: "w-3.5 h-3.5", dx: 14 },
  md: { track: "w-11 h-6", thumb: "w-[18px] h-[18px]", dx: 18 },
};

export const GlassToggle = forwardRef<HTMLButtonElement, GlassToggleProps>(
  (
    {
      checked,
      onCheckedChange,
      disabled = false,
      statusDot = true,
      label,
      size = "md",
      className,
    },
    ref,
  ) => {
    const id = useId();
    const { track, thumb, dx } = SIZE_MAP[size];
    const bt = useSafeTransition(TRANSITIONS.bounce);

    const toggle = () => {
      if (!disabled) onCheckedChange(!checked);
    };
    const onKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        toggle();
      }
    };

    return (
      <div className={cn("flex items-center gap-2", className)}>
        {statusDot && (
          <span
            aria-hidden="true"
            className={cn(
              "w-2 h-2 rounded-full transition-colors duration-[var(--duration-normal)]",
              checked
                ? "bg-[var(--color-accent)] shadow-[0_0_6px_var(--color-accent)]"
                : "bg-[var(--color-text-tertiary)]",
            )}
          />
        )}
        <button
          ref={ref}
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          disabled={disabled}
          onClick={toggle}
          onKeyDown={onKeyDown}
          className={cn(
            "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-[var(--duration-normal)]",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
            "disabled:opacity-40 disabled:cursor-not-allowed",
            track,
            checked
              ? "bg-[var(--color-accent)]"
              : "bg-[var(--color-surface-2)] border border-[var(--color-glass-border-light)]",
          )}
        >
          {/* 轨道高光 */}
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-full pointer-events-none"
            animate={{ opacity: checked ? 1 : 0 }}
            transition={{ duration: 0.2 }}
            style={{
              background:
                "linear-gradient(90deg, hsla(0,0%,100%,0.2), hsla(0,0%,100%,0.05))",
            }}
          />
          {/* thumb bounce */}
          <motion.span
            className={cn(
              "absolute rounded-full bg-white shadow-md border border-black/5",
              thumb,
            )}
            animate={{ x: checked ? dx : 2 }}
            transition={bt}
            style={{ left: 0 }}
          />
        </button>
        {label && (
          <label
            htmlFor={id}
            className={cn(
              "text-sm cursor-pointer select-none text-[var(--color-text-primary)]",
              disabled && "cursor-not-allowed",
            )}
          >
            {label}
          </label>
        )}
      </div>
    );
  },
);
GlassToggle.displayName = "GlassToggle";

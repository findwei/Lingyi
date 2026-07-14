/**
 * GlassButton — 磨砂玻璃按钮
 *
 * press 内凹 + ripple 涟漪 + 三级 variant。
 * variant: primary(品牌蓝) / glass(磨砂玻璃) / ghost(透明)
 */
import {
  type ReactNode,
  forwardRef,
  useCallback,
  useRef,
  useState,
} from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { useSafeTransition, TRANSITIONS } from "@/lib/motion";
import { cn } from "@/utils/styles/utils";

// ─── Props ────────────────────────────────────────

export interface GlassButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: "primary" | "glass" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  /** 点击时显示涟漪扩散动画 */
  ripple?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children: ReactNode;
}

// ─── 映射 ─────────────────────────────────────────

const VARIANT_MAP: Record<string, string> = {
  primary:
    "bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] active:bg-[var(--color-accent-active)] shadow-[var(--shadow-glass-md)]",
  glass:
    "glass-1 rounded-lg text-[var(--color-text-primary)] hover:shadow-[var(--shadow-glass-lg)]",
  ghost:
    "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-1)]",
};

const SIZE_MAP: Record<string, string> = {
  sm: "h-9 px-3 text-xs gap-1.5 rounded-md",
  md: "h-11 px-4 text-sm gap-2 rounded-lg",
  lg: "h-12 px-6 text-base gap-2.5 rounded-xl",
};

interface RippleState {
  x: number;
  y: number;
  id: number;
}

// ─── 组件 ─────────────────────────────────────────

export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(
  (
    {
      variant = "glass",
      size = "md",
      disabled = false,
      fullWidth = false,
      ripple = true,
      leftIcon,
      rightIcon,
      className,
      children,
      onMouseDown,
      ...rest
    },
    ref,
  ) => {
    const [ripples, setRipples] = useState<RippleState[]>([]);
    const idRef = useRef(0);
    const t = useSafeTransition(TRANSITIONS.spring);

    const handleMouseDown = useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        onMouseDown?.(e as never);
        if (!ripple || disabled) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const id = ++idRef.current;
        setRipples((prev) => [
          ...prev,
          { x: e.clientX - rect.left, y: e.clientY - rect.top, id },
        ]);
        setTimeout(
          () => setRipples((prev) => prev.filter((r) => r.id !== id)),
          600,
        );
      },
      [ripple, disabled, onMouseDown],
    );

    return (
      <motion.button
        ref={ref}
        disabled={disabled}
        className={cn(
          "relative inline-flex items-center justify-center font-medium select-none overflow-hidden",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
          "disabled:opacity-40 disabled:cursor-not-allowed",
          VARIANT_MAP[variant],
          SIZE_MAP[size],
          fullWidth && "w-full",
          className,
        )}
        whileHover={disabled ? undefined : { scale: 1.02 }}
        whileTap={disabled ? undefined : { scale: 0.97 }}
        transition={{
          ...t,
          ...(t?.duration === 0
            ? {}
            : { type: "tween", duration: 0.08 }),
        }}
        onMouseDown={handleMouseDown}
        {...rest}
      >
        {/* ripple 层 */}
        {ripples.map((r) => (
          <span
            key={r.id}
            aria-hidden="true"
            className="absolute rounded-full pointer-events-none"
            style={{
              left: r.x - 4,
              top: r.y - 4,
              width: 8,
              height: 8,
              background:
                variant === "primary"
                  ? "hsla(255,255,255,0.3)"
                  : "hsla(255,255,255,0.25)",
              animation: "ripple 600ms ease-out forwards",
            }}
          />
        ))}
        {/* 内容 */}
        <span className="relative z-10 flex items-center gap-[inherit]">
          {leftIcon}
          {children}
          {rightIcon}
        </span>
      </motion.button>
    );
  },
);
GlassButton.displayName = "GlassButton";

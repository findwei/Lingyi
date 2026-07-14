/**
 * GlassCard — 磨砂玻璃卡片容器
 *
 * Frosted Glass 基础组件。双层边框（亮边 border + 暗边 outline）
 * 模拟玻璃厚度；hover 凝结（blur+2px + scale 1.01）；
 * press 按下（scale 0.97 + 内凹阴影）。
 */
import { type ReactNode, forwardRef } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { useSafeTransition } from "@/lib/motion";
import { cn } from "@/utils/styles/utils";

// ─── Props ────────────────────────────────────────

export interface GlassCardProps
  extends Omit<HTMLMotionProps<"div">, "children"> {
  /** 玻璃等级：1=轻(提示), 2=标准(卡片), 3=厚重(弹窗内容), 4=遮罩 */
  level?: 1 | 2 | 3 | 4;
  /** hover 凝结：blur+2px + scale(1.01) */
  hoverable?: boolean;
  /** press 按下：scale(0.97) + 内凹阴影 */
  clickable?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
  children: ReactNode;
}

// ─── 映射表 ──────────────────────────────────────

const LEVEL_MAP: Record<number, string> = {
  1: "glass-1 rounded-lg",
  2: "glass-2 rounded-xl",
  3: "glass-3 rounded-xl",
  4: "bg-white/90 dark:bg-black/80 backdrop-blur-[40px] rounded-xl",
};

const PADDING_MAP = { none: "", sm: "p-3", md: "p-6", lg: "p-8" };

// ─── 组件 ─────────────────────────────────────────

export const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(
  (
    {
      level = 2,
      hoverable = false,
      clickable = false,
      padding = "md",
      className,
      children,
      ...rest
    },
    ref,
  ) => {
    const t = useSafeTransition({
      type: "spring",
      duration: 0.25,
      bounce: 0,
    });

    return (
      <motion.div
        ref={ref}
        className={cn(LEVEL_MAP[level], PADDING_MAP[padding], className)}
        whileHover={hoverable ? { scale: 1.01 } : undefined}
        whileTap={
          clickable
            ? {
                scale: 0.97,
                boxShadow: "inset 0 2px 6px hsla(0,0%,0%,0.08)",
              }
            : undefined
        }
        transition={t}
        // ── 无障碍 ──
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
        onKeyDown={
          clickable
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  (e.target as HTMLElement).click();
                }
              }
            : undefined
        }
        {...rest}
      >
        {children}
      </motion.div>
    );
  },
);
GlassCard.displayName = "GlassCard";

// ─── 便捷子组件 ──────────────────────────────────

export function GlassCardTitle({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"h3">) {
  return (
    <h3
      className={cn(
        "text-base font-semibold text-[var(--color-text-primary)] dark:text-[var(--color-text-primary)]",
        className,
      )}
      {...props}
    />
  );
}

export function GlassCardDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"p">) {
  return (
    <p
      className={cn(
        "text-sm text-[var(--color-text-secondary)] dark:text-[var(--color-text-secondary)]",
        className,
      )}
      {...props}
    />
  );
}

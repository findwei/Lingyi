import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/utils/styles/utils";

/**
 * Apple 风格按钮
 * - primary: 品牌蓝胶囊按钮（主 CTA）
 * - outline: 细边框胶囊按钮（次级操作）
 * - ghost: 无边框文字按钮（轻量操作）
 * - destructive: 红色危险操作
 *
 * 设计原则：
 * - 全胶囊形状 (rounded-full)
 * - 一张卡片上通常只保留一个主按钮
 * - 标签保持短句
 */
const variants = {
  primary:
    "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] hover:brightness-110 active:brightness-95 active:scale-[0.98]",
  outline:
    "border border-border/70 bg-transparent text-foreground hover:bg-accent/80 active:scale-[0.98]",
  ghost:
    "text-foreground hover:bg-accent/70 active:bg-accent",
  destructive:
    "bg-destructive text-destructive-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] hover:brightness-110 active:scale-[0.98]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: "sm" | "md" | "icon";
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const sizeClasses = {
      sm: "h-7 px-4 text-xs rounded-full",
      md: "h-8 px-5 text-[13px] rounded-full font-medium",
      icon: "h-8 w-8 rounded-full",
    };
    return (
      <Comp
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center",
          "transition-all duration-180",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-offset-1",
          "disabled:pointer-events-none disabled:opacity-40",
          "cursor-default select-none",
          sizeClasses[size],
          variants[variant],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

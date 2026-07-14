import type { ReactNode } from "react";
import { cn } from "@/utils/styles/utils";

interface ConfigCardProps {
  id?: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Apple 风格配置卡片
 * - 分组标题：清晰、不全部大写
 * - 大圆角卡片：18px 圆角 + 细边框 + 微阴影
 * - 子项用 separator-line 分隔
 * - 卡片内部减少多余分割线
 */
export function ConfigCard({ id, title, description, children, className }: ConfigCardProps) {
  return (
    <section id={id} className={cn("space-y-3", className)}>
      {/* Section header */}
      <div className="px-1">
        <h3 className="text-[13px] font-semibold text-foreground/85">
          {title}
        </h3>
        {description && (
          <p className="text-[12px] text-muted-foreground mt-0.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {/* Card body */}
      <div className="grouped-inset divide-y divide-separator/60">
        {children}
      </div>
    </section>
  );
}

/**
 * 配置行 — ConfigCard 内部的行布局
 * - 水平: label + control（两端对齐）
 * - 垂直: label 在上, control 在下
 */
export function ConfigRow({
  label,
  children,
  vertical = false,
}: {
  label?: ReactNode;
  children: ReactNode;
  vertical?: boolean;
}) {
  if (vertical || !label) {
    return (
      <div className="px-4 py-3">
        {label && (
          <div className="text-[13px] text-foreground mb-2">{label}</div>
        )}
        {children}
      </div>
    );
  }
  return (
    <div className="px-4 py-2.5 flex items-center justify-between gap-4 min-h-[40px]">
      <span className="text-[13px] text-foreground shrink-0">{label}</span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

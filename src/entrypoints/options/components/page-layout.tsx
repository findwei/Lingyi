import type { ReactNode } from "react";

interface PageLayoutProps {
  title: string;
  description?: string;
  children: ReactNode;
}

/**
 * Apple 风格页面布局
 * - 顶部大标题 + 次级描述
 * - 内容区居中滚动，max-w 限制行宽
 * - 大留白，区块之间有呼吸感
 */
export function PageLayout({ title, description, children }: PageLayoutProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* 页面标题区 — 大标题 + 留白 */}
      <div className="px-8 pt-10 pb-6">
        <h2 className="text-[28px] font-bold tracking-[-0.02em] leading-tight text-foreground">
          {title}
        </h2>
        {description && (
          <p className="text-[14px] text-muted-foreground mt-1.5 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {/* 内容区 — 居中滚动 */}
      <div className="flex-1 px-8 pb-12 overflow-y-auto">
        <div className="max-w-[680px] space-y-8">
          {children}
        </div>
      </div>
    </div>
  );
}

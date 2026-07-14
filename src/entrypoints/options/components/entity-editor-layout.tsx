import type { ReactNode } from "react";
import { cn } from "@/utils/styles/utils";

interface EntityEditorLayoutProps {
  list: ReactNode;
  editor: ReactNode;
  className?: string;
}

/**
 * Apple 风格列表-详情双栏布局
 * - 参考系统偏好设置（如 Network / Printer 设置面板）
 * - 左侧列表 + 右侧编辑面板
 */
export function EntityEditorLayout({ list, editor, className }: EntityEditorLayoutProps) {
  return (
    <div className={cn("flex gap-6", className)}>
      <div className="w-[260px] shrink-0">{list}</div>
      <div className="flex-1 min-w-0">{editor}</div>
    </div>
  );
}

interface EntityListRailProps {
  children: ReactNode;
}

/**
 * Apple 风格列表轨道
 * - 大圆角、细边框、微阴影
 */
export function EntityListRail({ children }: EntityListRailProps) {
  return (
    <div className="grouped-inset divide-y divide-separator/60 overflow-hidden">
      {children}
    </div>
  );
}

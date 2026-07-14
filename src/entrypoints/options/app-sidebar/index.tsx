import { useState, useMemo, useRef, useEffect } from "react";
import { Icon } from "@/components/icon";
import { useLocation, useNavigate } from "react-router";
import { NAV_ITEMS } from "./nav-items";

/**
 * Apple 风格侧边栏
 * - 毛玻璃效果（vibrancy）
 * - 轻、薄、安静（~44px 高度感）
 * - 可折叠（存储偏好到 localStorage）
 * - 搜索栏（Cmd/Ctrl+K 聚焦）
 */
export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("lingyi-sidebar-collapsed") === "1"; } catch { return false; }
  });
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem("lingyi-sidebar-collapsed", next ? "1" : "0"); } catch {
      // localStorage may be unavailable in restricted extension contexts.
    }
  };

  // 过滤导航项
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter((item) => item.label.toLowerCase().includes(q));
  }, [search]);

  // Cmd/Ctrl+K 聚焦搜索
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <aside
      className={`glass-1 shrink-0 flex flex-col border-r border-[var(--color-glass-border-light)]/60 transition-all duration-200 ease-out ${collapsed ? "w-[52px]" : "w-[220px]"}`}
    >
      {/* 标题行 — 轻量品牌标识 */}
      <div className={`flex items-center ${collapsed ? "justify-center px-1" : "px-4"} pt-4 pb-2`}>
        {!collapsed && (
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            {/* 品牌图标 */}
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-primary shadow-[0_1px_3px_rgba(0,122,255,0.25)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-[13px] font-semibold leading-tight tracking-tight truncate">灵译</h1>
              <p className="text-[10px] text-muted-foreground leading-tight">Lingyi</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-[var(--color-text-secondary)] hover:bg-white/18 hover:text-[var(--color-text-primary)] transition-colors"
          title={collapsed ? "展开侧边栏" : "收起侧边栏"}
        >
          <Icon name={collapsed ? "tabler:chevron-right" : "tabler:chevron-left"} size={14} />
        </button>
      </div>

      {/* 搜索栏 */}
      {!collapsed && (
        <div className="px-3 py-1.5">
          <div className="relative">
            <Icon
              name="tabler:search"
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/50 pointer-events-none"
            />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索设置..."
              className="w-full h-[28px] pl-7 pr-7 rounded-[8px] border border-white/35 bg-white/16 backdrop-blur-[18px] text-[12px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-accent)]/55 focus:ring-[3px] focus:ring-[var(--color-accent)]/15 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-4 w-4 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground text-[10px] leading-none"
              >
                ×
              </button>
            )}
            {!search && (
              <kbd className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-muted-foreground/40 pointer-events-none">
                ⌘K
              </kbd>
            )}
          </div>
        </div>
      )}

      {/* 导航项 */}
      <nav
        className={`flex-1 ${collapsed ? "px-1.5" : "px-3"} py-1.5 space-y-[2px] overflow-y-auto overflow-x-hidden`}
      >
        {filteredItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path !== "/" && location.pathname.startsWith(item.path));
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              title={collapsed ? item.label : undefined}
              data-active={isActive ? "true" : "false"}
              className={`sidebar-nav-item flex items-center ${collapsed ? "justify-center px-0" : "gap-2.5 px-3"} w-full py-[6px] rounded-[8px] text-[13px] leading-tight`}
            >
              <Icon name={item.icon} size={16} className="relative z-10" />
              {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
            </button>
          );
        })}
        {!collapsed && search && filteredItems.length === 0 && (
          <div className="px-3 py-4 text-[12px] text-muted-foreground text-center">
            无匹配结果
          </div>
        )}
      </nav>

      {/* 底部版本 */}
      {!collapsed && (
        <div className="px-4 py-2.5 border-t border-sidebar-border/50">
          <span className="text-[10px] text-muted-foreground/70">v0.1.0</span>
        </div>
      )}
    </aside>
  );
}

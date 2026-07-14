import type { ComponentType, ReactNode } from "react";

export interface NavItem {
  path: string;
  label: string;
  icon: string;
}

export const NAV_ITEMS: NavItem[] = [
  { path: "/", label: "通用", icon: "tabler:settings" },
  { path: "/provider-studio", label: "模型与引擎", icon: "tabler:api" },
  { path: "/reading", label: "阅读翻译", icon: "tabler:language" },
  { path: "/floating-dock", label: "悬浮操作坞", icon: "tabler:hand-click" },
  { path: "/quick-select", label: "划选查译", icon: "tabler:pointer" },
  { path: "/context-menu", label: "右键菜单", icon: "tabler:menu-2" },
  { path: "/writing-assist", label: "写作辅助", icon: "tabler:keyboard" },
  { path: "/config", label: "配置", icon: "tabler:file-settings" },
];

export const LEGACY_ROUTE_REDIRECTS: Record<string, string> = {
  "/api-providers": "/provider-studio",
  "/translation": "/reading",
  "/floating-button": "/floating-dock",
  "/selection-toolbar": "/quick-select",
  "/input-translation": "/writing-assist",
};

export const ROUTE_DEFS = NAV_ITEMS.map(({ path }) => ({ path })) as readonly { path: string }[];

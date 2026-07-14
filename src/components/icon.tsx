import { cn } from "@/utils/styles/utils";

/**
 * 灵译 轻量图标组件
 * 使用简单的 inline SVG，避免依赖外部图标库
 */

interface IconProps { name: string; size?: number; className?: string; }

const ICON_PATHS: Record<string, string> = {
  "tabler:settings": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z",
  "tabler:api": "M4 13h5l2 6 2-6h5 M12 7v.01 M7 7v.01 M17 7v.01",
  "tabler:language": "M3 12h18 M12 3v18 M9 5c1.5 2 2.5 4 2.5 7s-1 5-2.5 7 M15 5c-1.5 2-2.5 4-2.5 7s1 5 2.5 7",
  "tabler:hand-click": "M8 13V4.5a1.5 1.5 0 0 1 3 0V12 M11 11.5v-2a1.5 1.5 0 0 1 3 0V12 M14 10.5a1.5 1.5 0 0 1 3 0V12 M17 11.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2 .208a6 6 0 0 1-5.012-9.868L10.5 8.5",
  "tabler:pointer": "M13 3l7 7l-2 2l-3-3l-2 2l3 3l-2 2l-7-7 M8 21l-4-4",
  "tabler:menu-2": "M4 6h16 M4 12h16 M4 18h16",
  "tabler:keyboard": "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 9h.01 M10 9h.01 M13 9h.01 M16 9h.01 M7 13h.01 M10 13h.01 M13 13h7 M7 17h5",
  "tabler:file-settings": "M14 3v4a1 1 0 0 0 1 1h4 M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z M10 13a2 2 0 0 1 4 0v2a2 2 0 0 1-4 0z M10 12V9h4v3",
  "tabler:plus": "M12 5v14 M5 12h14",
  "tabler:trash": "M4 7h16 M10 11v6 M14 11v6 M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12 M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3",
  "tabler:chevron-down": "M6 9l6 6 6-6",
  "tabler:chevron-right": "M9 6l6 6-6 6",
  "tabler:check": "M5 12l5 5L20 7",
  "tabler:device-desktop": "M3 5h18v10H3z M7 19h10 M9 22h6 M12 15v4",
  "tabler:sun": "M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M12 2v2 M12 20v2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M2 12h2 M20 12h2 M6.34 17.66l-1.41 1.41 M19.07 4.93l-1.41 1.41",
  "tabler:moon": "M12 3h.39a9 9 0 0 0 8.61 8.61A9 9 0 1 1 12 3z",
  "tabler:download": "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2 M7 11l5 5 5-5 M12 4v12",
  "tabler:alert-triangle": "M12 3l9 17H3z M12 14v.01 M12 10v4",
  "tabler:search": "M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M21 21l-6-6",
  "tabler:chevron-left": "M15 6l-6 6 6 6",
  "tabler:arrow-back": "M9 14l-4-4 4-4 M5 10h11a4 4 0 0 1 0 8h-1",
  "tabler:x": "M18 6L6 18 M6 6l12 12",
  "tabler:grip-vertical": "M9 5h.01 M9 12h.01 M9 19h.01 M15 5h.01 M15 12h.01 M15 19h.01",
};

export function Icon({ name, size = 20, className }: IconProps) {
  const path = ICON_PATHS[name];
  if (!path) return <span className={className}>●</span>;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      <path d={path} />
    </svg>
  );
}

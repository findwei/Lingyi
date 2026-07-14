import { Suspense, type ComponentType, useRef, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { AppSidebar } from "./app-sidebar";
import { ROUTE_DEFS, LEGACY_ROUTE_REDIRECTS } from "./app-sidebar/nav-items";
import { GeneralPage } from "./pages/general";
import { ApiProvidersPage } from "./pages/api-providers";
import { TranslationPage } from "./pages/translation";
import { FloatingButtonPage } from "./pages/floating-button";
import { SelectionToolbarPage } from "./pages/selection-toolbar";
import { ContextMenuPage } from "./pages/context-menu";
import { InputTranslationPage } from "./pages/input-translation";
import { ConfigPage } from "./pages/config";

type RoutePath = (typeof ROUTE_DEFS)[number]["path"];

const ROUTE_COMPONENTS: Record<RoutePath, ComponentType> = {
  "/": GeneralPage,
  "/provider-studio": ApiProvidersPage,
  "/reading": TranslationPage,
  "/floating-dock": FloatingButtonPage,
  "/quick-select": SelectionToolbarPage,
  "/context-menu": ContextMenuPage,
  "/writing-assist": InputTranslationPage,
  "/config": ConfigPage,
};

function RouteLoadingFallback() {
  return (
    <div className="flex flex-1 items-center justify-center p-8 text-[13px] text-muted-foreground">
      加载中...
    </div>
  );
}

/**
 * 页面内容 — 带 CSS 过渡动画
 */
function AnimatedRoutes() {
  const location = useLocation();
  const [visible, setVisible] = useState(true);
  const prevPath = useRef(location.pathname);

  useEffect(() => {
    if (location.pathname !== prevPath.current) {
      setVisible(false);
      const timer = setTimeout(() => {
        setVisible(true);
        prevPath.current = location.pathname;
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [location.pathname]);

  return (
    <main
      className={`flex-1 flex flex-col min-w-0 min-h-0 transition-opacity duration-150 ${visible ? "opacity-100" : "opacity-0"}`}
    >
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {ROUTE_DEFS.map(({ path }) => {
            const Component = ROUTE_COMPONENTS[path];
            return <Route key={path} path={path} element={<Component />} />;
          })}
          {Object.entries(LEGACY_ROUTE_REDIRECTS).map(([from, to]) => (
            <Route key={from} path={from} element={<Navigate to={to} replace />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </main>
  );
}

/**
 * 灵译 设置页 — 主 App
 * Apple 风格：可折叠毛玻璃侧边栏 + 页面过渡动画
 */
export default function App() {
  return (
    <div className="relative h-screen overflow-hidden isolate">
      <div className="frosted-wallpaper" aria-hidden="true" />
      <div className="relative z-10 flex h-full w-full">
        <AppSidebar />
        <AnimatedRoutes />
      </div>
    </div>
  );
}

import { Provider, createStore } from "jotai";
import { ErrorBoundary } from "react-error-boundary";
import { createRoot, type Root } from "react-dom/client";
import { HashRouter } from "react-router";
import { browser } from "#imports";
import { configAtom, loadConfig } from "@/utils/atoms/config";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";
import type { Config } from "@/types/config/config";
import { ThemeProvider } from "@/components/providers/theme-provider";
import App from "./app";
import "./style.css";

interface OptionsErrorFallbackProps {
  error: unknown;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

/** 设置页错误兜底 — 避免运行时异常造成白屏 */
function OptionsErrorFallback({ error }: OptionsErrorFallbackProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="max-w-[520px] rounded-[18px] border border-border/60 bg-card p-6 shadow-[0_4px_12px_rgba(0,0,0,0.04)]">
        <h1 className="text-[18px] font-semibold tracking-tight">设置页面加载失败</h1>
        <p className="mt-2 text-[13px] text-muted-foreground leading-relaxed">
          页面渲染时遇到错误。请刷新重试；如果问题持续，请打开开发者工具查看详细日志。
        </p>
        <pre className="mt-4 max-h-[180px] overflow-auto rounded-[10px] bg-muted p-3 text-[12px] text-muted-foreground">
          {getErrorMessage(error)}
        </pre>
        <button
          type="button"
          onClick={() => location.reload()}
          className="mt-4 inline-flex items-center justify-center h-8 px-5 rounded-full bg-primary text-[13px] font-medium text-primary-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-all duration-180 hover:brightness-110 active:scale-[0.98]"
        >
          刷新页面
        </button>
      </div>
    </div>
  );
}

declare global {
  interface Window {
    __lingyiOptionsRoot?: Root;
  }
}

/** 设置页启动前先加载 storage 配置，避免默认配置闪现或覆盖已保存值。 */
async function bootstrapOptionsPage() {
  const container = document.getElementById("app");
  if (!container) throw new Error("Options root #app not found");

  const store = createStore();
  store.set(configAtom, await loadConfig());
  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const config = changes[CONFIG_STORAGE_KEY]?.newValue as Config | undefined;
    if (config) store.set(configAtom, config);
  });

  const root = window.__lingyiOptionsRoot ?? createRoot(container);
  window.__lingyiOptionsRoot = root;

  root.render(
    <ErrorBoundary fallbackRender={({ error }) => <OptionsErrorFallback error={error} />}>
      <Provider store={store}>
        <ThemeProvider>
          <HashRouter>
            <App />
          </HashRouter>
        </ThemeProvider>
      </Provider>
    </ErrorBoundary>,
  );
}

void bootstrapOptionsPage();

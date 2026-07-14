import { Provider, createStore } from "jotai";
import { createRoot } from "react-dom/client";
import { browser } from "#imports";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { configAtom, loadConfig } from "@/utils/atoms/config";
import { CONFIG_STORAGE_KEY } from "@/utils/constants/config";
import type { Config } from "@/types/config/config";
import App from "./app";
import "../options/style.css";
import "./style.css";

/** Popup 打开时先读取已保存配置，避免显示/覆盖默认值。 */
async function bootstrapPopup() {
  const store = createStore();
  store.set(configAtom, await loadConfig());
  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const config = changes[CONFIG_STORAGE_KEY]?.newValue as Config | undefined;
    if (config) store.set(configAtom, config);
  });

  const root = createRoot(document.getElementById("app")!);
  root.render(
    <Provider store={store}>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </Provider>,
  );
}

void bootstrapPopup();

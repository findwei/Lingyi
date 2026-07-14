/// <reference types="wxt" />

import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  imports: false,
  modules: ["@wxt-dev/module-react", "@wxt-dev/i18n/module"],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    permissions: [
      "storage",
      "tabs",
      "contextMenus",
      "scripting",
      "webNavigation",
      ...(browser !== "firefox" ? ["offscreen", "sidePanel"] : []),
    ],
    host_permissions: ["*://*/*", "file:///*"],
    web_accessible_resources: [
      {
        resources: ["assets/*.png", "assets/*.svg", "assets/logo/*.png", "assets/logo/*.ico"],
        matches: ["*://*/*", "file:///*"],
      },
    ],
    ...(browser === "firefox" && {
      content_security_policy: {
        extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
      },
      browser_specific_settings: {
        gecko: {
          id: "lingyi@translation.extension",
          strict_min_version: "112.0",
        },
      },
    }),
  }),
  dev: {
    server: {
      port: 3333,
      strictPort: false,
    },
  },
  webExt: {
    disabled: true,
  },
});

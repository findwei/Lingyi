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
    icons: {
      "16": "icon-16.png",
      "32": "icon-32.png",
      "48": "icon-48.png",
      "96": "icon-96.png",
      "128": "icon-128.png",
      "256": "icon-256.png",
      "512": "icon-512.png",
    },
    action: {
      default_title: "灵译",
      default_popup: "popup.html",
      default_icon: {
        "16": "icon-16.png",
        "32": "icon-32.png",
        "48": "icon-48.png",
        "96": "icon-96.png",
        "128": "icon-128.png",
      },
    },
    permissions: [
      "storage",
      "tabs",
      "contextMenus",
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
          strict_min_version: "128.0",
          data_collection_permissions: {
            required: ["websiteContent", "authenticationInfo"],
          },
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

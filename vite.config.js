import { resolve } from "node:path";
import { defineConfig } from "vite";
import { renderPage } from "./src/render.js";

// Each entry .html holds only a <!--page:lang--> marker; the document
// itself comes from src/render.js.
const ENTRIES = {
  uk: "index.html",
  en: "en/index.html",
};

function prerender() {
  let server;
  return {
    name: "prerender",
    configureServer(devServer) {
      server = devServer;
    },
    // templates and texts are not in the browser's module graph
    handleHotUpdate({ file, server: { ws } }) {
      if (/\/src\/(content|data|render|html|template)/.test(file)) ws.send({ type: "full-reload" });
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html) {
        const marker = html.match(/<!--page:(\w+)-->/);
        if (!marker) return html;
        const render = server ? (await server.ssrLoadModule("/src/render.js")).renderPage : renderPage;
        return render(marker[1]);
      },
    },
  };
}

export default defineConfig({
  plugins: [prerender()],
  build: {
    target: ["es2020", "safari15"],
    chunkSizeWarningLimit: 600, // three.js; it loads after the texts are on the screen
    rollupOptions: {
      input: Object.fromEntries(Object.entries(ENTRIES).map(([name, file]) => [name, resolve(import.meta.dirname, file)])),
    },
  },
});

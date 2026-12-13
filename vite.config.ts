// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { readFileSync } from "node:fs";

// The pdf.js worker file carries the pdf.js version (plus Vite's content hash) in its name, so a
// browser cache can never pair one viewer build with a worker from another version.
const versionPdfjs = (JSON.parse(readFileSync(new URL("./node_modules/pdfjs-dist/package.json", import.meta.url), "utf8")) as { version: string }).version;
const nombreRecurso = (info: { name?: string; names?: string[] }) =>
  [info.name, ...(info.names ?? [])].some((n) => n?.includes("pdf.worker"))
    ? `assets/pdf.worker-${versionPdfjs}-[hash][extname]`
    : "assets/[name]-[hash][extname]";

export default defineConfig({
  vite: {
    plugins: [mcpPlugin()],
    build: { rollupOptions: { output: { assetFileNames: nombreRecurso } } },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { DEFAULT_CONFIG } from "./src/utilities/config.js";

const rootDir = dirname(fileURLToPath(import.meta.url));
const INLINE_CSS_ID = "su-chatbot-inline-css";

const inlineBuiltCss = () => ({
  name: "inline-built-css",
  apply: "build",
  writeBundle(outputOptions, bundle) {
    const entryChunk = Object.values(bundle).find(
      (item) => item.type === "chunk" && item.isEntry
    );
    const cssAsset = Object.values(bundle).find(
      (item) => item.type === "asset" && item.fileName.endsWith(".css")
    );

    if (!entryChunk || !cssAsset || !outputOptions.dir) {
      return;
    }

    const entryPath = resolve(outputOptions.dir, entryChunk.fileName);
    const cssPath = resolve(outputOptions.dir, cssAsset.fileName);

    const jsCode = readFileSync(entryPath, "utf8");
    const cssCode = readFileSync(cssPath, "utf8");

    const cssInjection = `(function(){if(typeof document==='undefined')return;var id='${INLINE_CSS_ID}';if(document.getElementById(id))return;var style=document.createElement('style');style.id=id;style.textContent=${JSON.stringify(cssCode)};document.head.appendChild(style);}());\n`;

    if (!jsCode.includes(INLINE_CSS_ID)) {
      writeFileSync(entryPath, `${cssInjection}${jsCode}`, "utf8");
    }

    unlinkSync(cssPath);
  },
});

const emitRuntimeConfig = () => ({
  name: "emit-runtime-config",
  apply: "build",
  writeBundle(outputOptions) {
    if (!outputOptions.dir) return;

    const configPath = resolve(outputOptions.dir, "config.json");
    writeFileSync(
      configPath,
      `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`,
      "utf8",
    );
  },
});

export default defineConfig(() => ({
  plugins: [
    react({
      babel: {
        presets: [["@babel/preset-react", { runtime: "automatic" }]],
      },
    }),
    emitRuntimeConfig(),
    inlineBuiltCss(),
  ],
  base: "./",
  resolve: {
    alias: {
      "@": resolve(rootDir, "src"),
    },
  },
  // Replace Node env references so the IIFE bundle runs in browsers without `process`.
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env": {},
    process: { env: {} },
  },

  build: {
    target: "es2017",
    sourcemap: false,
    minify: "terser",
    assetsInlineLimit: 4096,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1000,
    copyPublicDir: false,
    lib: {
      entry: resolve(rootDir, "src/index.js"),
      name: "SearchUnifyChatbot",
      formats: ["iife"],
      fileName: () => "searchunify-chatbot.js",
    },
    rollupOptions: {
      external: [],
      output: {
        inlineDynamicImports: true,
        entryFileNames: "searchunify-chatbot.js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
      },
    },
  },

  server: {
    port: 3000,
    open: true,
    strictPort: true,
    allowedHosts: [
      "localhost",
      "127.0.0.1",
      "docs.matillion.com",
      "doc-4547.matillion-docs.pages.dev",
    ],
  },
}));

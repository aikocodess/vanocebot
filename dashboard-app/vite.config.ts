import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

function ensureLowercaseDoctype(): Plugin {
  return {
    name: "ensure-lowercase-doctype",
    enforce: "post",
    transformIndexHtml(html) {
      return html.replace(/^<!DOCTYPE html>/i, "<!doctype html>");
    },
  };
}

export default defineConfig({
  plugins: [react(), viteSingleFile(), ensureLowercaseDoctype()],
  build: {
    outDir: "..",
    emptyOutDir: false,
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    sourcemap: false,
    minify: "esbuild",
    rollupOptions: {
      input: "index.html",
    },
  },
});

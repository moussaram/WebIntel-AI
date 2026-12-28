import { resolve } from "node:path";
import { defineConfig } from "vite";

// Without these inputs the legal pages are missing from the production build.
export default defineConfig({
  build: { rollupOptions: { input: { main: resolve(import.meta.dirname, "index.html"), privacy: resolve(import.meta.dirname, "privacy.html"), terms: resolve(import.meta.dirname, "terms.html") } } }
});

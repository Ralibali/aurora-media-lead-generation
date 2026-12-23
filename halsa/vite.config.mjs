// Builds /halsa on its own, after the site. The public site's files stay exactly as they were.
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
export default defineConfig({
  root,
  publicDir: false,
  plugins: [react()],
  css: { postcss: { plugins: [] } },
  build: {
    outDir: "dist", emptyOutDir: false, assetsDir: "halsa/assets",
    rollupOptions: {
      input: fileURLToPath(new URL("./index.html", import.meta.url)),
      // Modulepreload keeps the reference data available to the offline page too.
      output: { manualChunks(id) { if (id.includes("/halsa/livsmedel.tsv")) return "livsmedel"; } },
    },
  },
});

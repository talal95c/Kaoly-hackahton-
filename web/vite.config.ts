import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

// En production, FastAPI sert web/dist et l'API sur la même origine : le front appelle /api/... en relatif.
// En développement, le proxy vise l'adresse donnée par RADAR_API_CIBLE (aucune valeur par défaut).
const cible = loadEnv("development", __dirname, "RADAR_").RADAR_DEV_API || process.env.RADAR_API_CIBLE;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(__dirname, "src") } },
  server: cible ? { proxy: { "/api": { target: cible, changeOrigin: true } } } : {},
  preview: cible ? { proxy: { "/api": { target: cible, changeOrigin: true } } } : {},
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
    // Two pages: the app (index.html) and the landing page (landing.html).
    rollupOptions: { input: { app: resolve(__dirname, "index.html"), landing: resolve(__dirname, "landing.html") } },
  },
});

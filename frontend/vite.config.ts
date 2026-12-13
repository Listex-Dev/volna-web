import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const devApi = "http://127.0.0.1:45822";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "/",
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/sc-api": devApi,
      "/sc-stream": devApi,
      "/sc-media": devApi,
      "/sc-license": devApi,
      "/sc-wave": devApi,
      "/sc-lyrics": devApi,
      "/sc-session": devApi,
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
  },
});

import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), svgr()],
  server: {
    host: process.env.DEV_LAN === "1",
    proxy: {
      "/api": {
        target: "http://localhost:3000"
      }
    }
  }
});

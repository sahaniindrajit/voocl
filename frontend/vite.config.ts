import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import wails from "@wailsio/runtime/plugins/vite";
import { defineConfig } from "vite";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: Number(process.env.WAILS_VITE_PORT) || 9245,
    strictPort: true,
    // The setup shows the tray's own icons, from desktop/icons.
    fs: { allow: [path("."), path("../desktop/icons")] },
  },
  resolve: {
    alias: {
      "@bindings": path("./bindings/github.com/sahaniindrajit/voocl"),
      "@": path("./src"),
    },
  },
  plugins: [react(), tailwindcss(), wails("./bindings")],
});

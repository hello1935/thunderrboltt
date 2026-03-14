import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Allow requests to Anthropic API from the browser dev server
    cors: true,
  },
  define: {
    // Makes import.meta.env available everywhere
    global: "globalThis",
  },
});

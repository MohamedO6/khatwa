// Builds only the live page, straight into the phone app, which serves it to the laptop.
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    outDir: "../phone_app/app/src/main/assets/web",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { input: "live.html" },
  },
});

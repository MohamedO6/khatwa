import { defineConfig } from "vite";

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { input: ["index.html", "notes.html"] },
  },
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "zustand"],
          three: ["three"],
          r3f: ["@react-three/fiber", "@react-three/drei"],
          postfx: ["@react-three/postprocessing", "postprocessing"],
        },
      },
    },
  },
});

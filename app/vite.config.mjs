import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "./",
  esbuild: { jsx: "automatic" },
  resolve: {
    dedupe: ["react", "react-dom", "@solana/web3.js", "@solana/spl-token", "@anchor-lang/core"],
  },
  build: {
    target: "es2022",
  },
});

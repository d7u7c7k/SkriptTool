import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

// package.json 버전을 화면(상단 바·설정)에 그대로 보여 주기 위해 빌드 시점에 주입합니다.
const packageJson = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version?: string };

export default defineConfig({
  // Electron이 file:// 로 dist/index.html 을 열기 때문에 자산 경로는 상대 경로여야 합니다.
  base: "./",
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version ?? "0.0.0")
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Monaco는 오프라인에서도 동작하도록 앱에 포함되기 때문에 청크가 큽니다.
    chunkSizeWarningLimit: 3000
  }
});

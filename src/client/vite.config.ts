import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

export default defineConfig(({ mode }) => {
  // The API port comes from the .env file at the root of the project.
  const port = loadEnv(mode, "../..", "").PORT ?? "3000"

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    server: {
      // The browser calls /api/..., Vite forwards it to the API.
      proxy: {
        "/api": { target: `http://localhost:${port}`, rewrite: (path) => path.replace(/^\/api/, "") },
      },
    },
  }
})

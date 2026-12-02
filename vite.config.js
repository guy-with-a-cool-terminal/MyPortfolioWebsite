import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// In production, api/**/*.ts run as Vercel Functions. `npm run dev` has no
// Vercel runtime, so this serves the same handler files from the dev server,
// with OWNER_*, NOTION_* and WRAPPED_* secrets read from .env.local. Dev only; not part of the build.
const API_ROUTES = ["session", "wrapped/data", "wrapped/share", "progress/tasks"];
function apiDev() {
  return {
    name: "api-dev",
    apply: "serve",
    configureServer(server) {
      Object.assign(process.env, loadEnv("development", process.cwd(), ["OWNER_", "NOTION_", "WRAPPED_"]));
      server.middlewares.use(async (req, res, next) => {
        const route = (req.url ?? "").split("?")[0].replace(/^\/api\//, "");
        if (!req.url?.startsWith("/api/") || !API_ROUTES.includes(route)) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${route}.ts`);
          const handler = mod[req.method];
          if (!handler) { res.statusCode = 405; return res.end(); }
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const headers = Object.fromEntries(Object.entries(req.headers).filter(([, v]) => typeof v === "string"));
          const response = await handler(new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers,
            body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
          }));
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (e) {
          next(e);
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), apiDev()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

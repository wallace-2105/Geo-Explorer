import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { openapi } from "./openapi.js";
import { createApiRouter } from "./routes/api.routes.js";
import { createServices, type Services } from "./services/container.js";
export function createApp(services: Services = createServices()) {
  const app = express();
  const allowedOrigins = new Set(
    (env.CORS_ORIGIN ?? "http://localhost:8080,http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  );

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (health checks, curl and server-to-server calls)
        // are not browser CORS requests and can proceed normally.
        const normalizedOrigin = origin?.replace(/\/+$/, "");
        if (
          !normalizedOrigin ||
          allowedOrigins.has("*") ||
          allowedOrigins.has(normalizedOrigin)
        ) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin não permitida por CORS."));
      },
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "64kb" }));
  app.use(
    "/api",
    rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: "draft-8", legacyHeaders: false }),
  );
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi));
  app.get("/api/openapi.json", (_request, response) => response.json(openapi));
  app.use("/api", createApiRouter(services));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

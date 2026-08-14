import express, { type Express } from "express";
import cors from "cors";
import pinoHttpModule from "pino-http";
import { ensureDatabaseReady } from "@workspace/db";
import router from "./routes";
import { logger } from "./lib/logger";

// Handle ESM/CJS interop for pino-http
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pinoHttp: any = (pinoHttpModule as any).default ?? pinoHttpModule;

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req: any) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res: any) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(async (_req, _res, next) => {
  try {
    await ensureDatabaseReady();
    next();
  } catch (err) {
    next(err);
  }
});

app.use("/api", router);

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    logger.error({ err }, "Unhandled API error");
    res.status(500).json({
      error: err instanceof Error ? err.message : "Internal server error",
    });
  },
);

export default app;

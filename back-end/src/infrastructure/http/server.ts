import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Router, type Application, type RequestHandler } from "express";
import type { Server as HttpServer } from "node:http";
import { corsOptions } from "@/config/cors.config";

import { errorHandler, notFoundHandler } from "@/infrastructure/http/middleware/error-handler";

import type { ChatController } from "@/infrastructure/http/controllers/chat.controller";
import type { DocumentsController } from "@/infrastructure/http/controllers/documents.controller";
import type { TranscriptionController } from "@/infrastructure/http/controllers/transcription.controller";
import type { AuthController } from "@/infrastructure/http/controllers/auth.controller";
import type { InternalController } from "@/infrastructure/http/controllers/internal.controller";

import { buildChatRoutes } from "@/infrastructure/http/routes/chat.routes";
import type { LiveController } from "@/infrastructure/http/controllers/live.controller";
import { buildLiveRoutes, buildPublicLiveRoutes } from "@/infrastructure/http/routes/live.routes";
import type { BookController } from "@/infrastructure/http/controllers/book.controller";
import type { DuplexController } from "@/infrastructure/http/controllers/duplex.controller";
import { buildBookRoutes } from "@/infrastructure/http/routes/book.routes";
import { buildDuplexRoutes } from "@/infrastructure/http/routes/duplex.routes";
import { buildDocumentRoutes } from "@/infrastructure/http/routes/documents.routes";
import { buildTranscriptionRoutes } from "@/infrastructure/http/routes/transcription.routes";
import type { BillingController } from "@/infrastructure/http/controllers/billing.controller";
import type { LessonsController } from "@/infrastructure/http/controllers/lessons.controller";
import { buildBillingRoutes, buildPaymentMessageRoutes } from "@/infrastructure/http/routes/billing.routes";
import { buildLessonsRoutes } from "@/infrastructure/http/routes/lessons.routes";
import { buildAuthRoutes } from "@/infrastructure/http/routes/auth.routes";
import { buildInternalRoutes } from "@/infrastructure/http/routes/internal.routes";

import type { Logger } from "@/domain/services/logger";

export interface ServerDependencies {
  documents: DocumentsController;
  chat: ChatController;
  live: LiveController;
  duplex: DuplexController;
  book: BookController;
  transcription: TranscriptionController;
  auth: AuthController;
  internal: InternalController;
  lessons: LessonsController;
  billing: BillingController;
  requireMinutes: RequestHandler;
  onlyUncounted: RequestHandler;
  requireAuth: RequestHandler;
  requireWorkerToken: RequestHandler;
  logger: Logger;
}

export class Server {
  private readonly app: Application;

  constructor(
    private readonly port: number,
    private readonly deps: ServerDependencies
  ) {
    this.app = express();
    this.configureMiddleware();
    this.configureRoutes();
    this.configureErrorHandling();
  }

  private configureMiddleware(): void {
    this.app.set("trust proxy", 1);
    this.app.disable("x-powered-by");

    this.app.use(buildPaymentMessageRoutes(this.deps.billing));
    this.app.use(cors(corsOptions));
    this.app.use(express.json({ limit: "5mb" }));
    this.app.use(cookieParser());
  }

  private configureRoutes(): void {
    const apiRoutes = Router();

    apiRoutes.use(buildAuthRoutes(this.deps.auth, this.deps.requireAuth));
    apiRoutes.use(buildPublicLiveRoutes(this.deps.live));
    apiRoutes.use(this.deps.requireAuth);
    apiRoutes.use(buildDocumentRoutes(this.deps.documents));
    apiRoutes.use(buildChatRoutes(this.deps.chat, this.deps.onlyUncounted));
    apiRoutes.use(buildLiveRoutes(this.deps.live, this.deps.requireMinutes));
    apiRoutes.use(buildDuplexRoutes(this.deps.duplex, this.deps.requireMinutes));
    apiRoutes.use(buildBookRoutes(this.deps.book, this.deps.requireMinutes));
    apiRoutes.use(buildTranscriptionRoutes(this.deps.transcription, this.deps.onlyUncounted));
    apiRoutes.use(buildLessonsRoutes(this.deps.lessons));
    apiRoutes.use(buildBillingRoutes(this.deps.billing));

    this.app.get("/health", (_req, res) => {
      res.json({ status: "ok" });
    });

    this.app.use("/api", apiRoutes);

    this.app.use(
      "/internal",
      buildInternalRoutes(this.deps.internal, this.deps.requireWorkerToken)
    );
  }

  private configureErrorHandling(): void {
    this.app.use(notFoundHandler());
    this.app.use(errorHandler(this.deps.logger));
  }

  public start(): HttpServer {
    return this.app.listen(this.port, () => {
      this.deps.logger.info(`API listening on http://localhost:${this.port}`);
    });
  }

  public getApp(): Application {
    return this.app;
  }
}

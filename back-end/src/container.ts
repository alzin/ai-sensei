import type { DataSource } from "typeorm";

import { DeleteDocumentUseCase } from "@/application/use-cases/documents/delete-document.use-case";
import { EndLessonSessionUseCase } from "@/application/use-cases/documents/end-lesson-session.use-case";
import { GetDocumentUseCase } from "@/application/use-cases/documents/get-document.use-case";
import { ListDocumentsUseCase } from "@/application/use-cases/documents/list-documents.use-case";
import { CreateUploadUrlUseCase } from "@/application/use-cases/documents/create-upload-url.use-case";
import { RegisterUploadUseCase } from "@/application/use-cases/documents/register-upload.use-case";
import { LoadLessonPagesUseCase } from "@/application/use-cases/documents/load-lesson-pages.use-case";
import { PrepareLessonPagesUseCase } from "@/application/use-cases/documents/prepare-lesson-pages.use-case";
import { ExtractDocumentPagesUseCase } from "@/application/use-cases/documents/extract-document-pages.use-case";
import { CompressStoredPdfUseCase } from "@/application/use-cases/documents/compress-stored-pdf.use-case";
import { RunExtractionJobUseCase } from "@/application/use-cases/documents/run-extraction-job.use-case";
import { BookOverviews } from "@/application/services/book-overviews";
import { HiddenStarters } from "@/application/services/hidden-starters";
import { StarterDocumentRepository } from "@/application/services/starter-document-repository";
import { StarterLibrary } from "@/application/services/starter-library";
import { StarterStateStore } from "@/application/services/starter-state-store";
import { DocumentPagesStore } from "@/application/services/document-pages-store";
import { DescribeBookUseCase } from "@/application/use-cases/live/describe-book.use-case";
import { FindBookPlaceUseCase } from "@/application/use-cases/live/find-book-place.use-case";
import { BookController } from "@/infrastructure/http/controllers/book.controller";
import { OpenAiBookGuideService } from "@/infrastructure/services/ai/openai-book-guide.service";
import { ExtractionLease } from "@/application/services/extraction-lease";
import { PageExtractionDriver } from "@/application/services/page-extraction-driver";
import { PageExtractionWatcher } from "@/application/services/page-extraction-watcher";
import { StreamChatUseCase } from "@/application/use-cases/chat/stream-chat.use-case";
import { RecordLiveHealthUseCase } from "@/application/use-cases/live/record-live-health.use-case";
import { RecordLiveUsageUseCase } from "@/application/use-cases/live/record-live-usage.use-case";
import { ResolveLiveHighlightUseCase } from "@/application/use-cases/live/resolve-live-highlight.use-case";
import { EndAvatarSessionUseCase } from "@/application/use-cases/live/end-avatar-session.use-case";
import { StartAvatarSessionUseCase } from "@/application/use-cases/live/start-avatar-session.use-case";
import { StartLiveLessonUseCase } from "@/application/use-cases/live/start-live-lesson.use-case";
import { ChooseLessonMoveUseCase } from "@/application/use-cases/live/choose-lesson-move.use-case";
import { RecordDuplexUsageUseCase } from "@/application/use-cases/live/record-duplex-usage.use-case";
import { StartDuplexLessonUseCase } from "@/application/use-cases/live/start-duplex-lesson.use-case";
import { DrawLessonIdeaUseCase } from "@/application/use-cases/live/draw-lesson-idea.use-case";
import { PlanLiveLessonUseCase } from "@/application/use-cases/live/plan-live-lesson.use-case";
import { PrepareLessonStepUseCase } from "@/application/use-cases/live/prepare-lesson-step.use-case";
import { LessonMaterialLoader } from "@/application/services/lesson-material-loader";
import { TranscribeAudioUseCase } from "@/application/use-cases/transcription/transcribe-audio.use-case";
import { CostTracker } from "@/application/services/cost-tracker";
import { GetGoogleAuthUrlUseCase } from "@/application/use-cases/auth/get-google-auth-url.use-case";
import { AuthenticateWithGoogleUseCase } from "@/application/use-cases/auth/authenticate-with-google.use-case";
import { RefreshSessionUseCase } from "@/application/use-cases/auth/refresh-session.use-case";
import { GetCurrentUserUseCase } from "@/application/use-cases/auth/get-current-user.use-case";

import { CitationResolver } from "@/domain/logic/citation/citation-resolver";
import { TextNormalizer } from "@/domain/logic/citation/text-normalizer";
import { TokenSimilarity } from "@/domain/logic/citation/token-similarity";
import { PassageFinder } from "@/domain/logic/citation/passage-finder";
import { QuoteLocator } from "@/domain/logic/citation/quote-locator";
import { DocumentReferenceFactory } from "@/domain/logic/citation/document-reference-factory";
import { ReferenceSelector } from "@/domain/logic/citation/reference-selector";
import { LearnerQuestionExtractor } from "@/domain/logic/question/learner-question-extractor";
import { LessonBrains } from "@/domain/logic/lesson-brains";
import { UploadValidator } from "@/domain/logic/upload-validator";
import { GhostscriptPdfCompressor } from "@/infrastructure/services/pdf/ghostscript-pdf-compressor";
import { DocumentFileUrlSigner } from "@/domain/logic/document-file-url";
import { FileNaming } from "@/domain/logic/file-naming";
import { ChatHistorySanitizer } from "@/domain/logic/chat-history-sanitizer";
import { CostCalculator } from "@/domain/logic/cost/cost-calculator";
import { ReadingOrderBuilder } from "@/domain/logic/pdf/reading-order-builder";
import { ScriptDirection } from "@/domain/logic/pdf/script-direction";
import { OcrScriptDetector } from "@/domain/logic/pdf/ocr-script-detector";
import { RtlVisualOrderConverter } from "@/domain/logic/pdf/rtl-visual-order-converter";

import { initializeDatabase } from "@/infrastructure/database/data-source";
import { MigratingStateStore } from "@/infrastructure/services/storage/migrating-state-store";
import { PostgresStateStore } from "@/infrastructure/services/storage/postgres-state-store";
import { TypeOrmDocumentRepository } from "@/infrastructure/database/repositories/typeorm-document.repository";
import { TypeOrmUserRepository } from "@/infrastructure/database/repositories/typeorm-user.repository";
import { TypeOrmUserCostRepository } from "@/infrastructure/database/repositories/typeorm-user-cost.repository";

import { GoogleOAuthService } from "@/infrastructure/services/auth/google-oauth.service";
import { JwtTokenService } from "@/infrastructure/services/auth/jwt-token.service";
import { CryptoIdGenerator } from "@/infrastructure/services/generators/crypto-id-generator";

import { BrevoContactSync } from "@/infrastructure/services/marketing/brevo-contact-sync";

import { S3FileStorage } from "@/infrastructure/services/storage/s3-file-storage";
import { PdfiumPageRenderer } from "@/infrastructure/services/documents/pdfium-page-renderer";
import { PaddleOcrTextExtractor } from "@/infrastructure/services/documents/paddle-ocr-text-extractor";
import { HfVlTextExtractor } from "@/infrastructure/services/documents/hf-vl-text-extractor";
import { DocLayoutRegionDetector } from "@/infrastructure/services/documents/doclayout-region-detector";
import { RemoteOcrPrewarmer } from "@/infrastructure/services/documents/remote-ocr-prewarmer";
import { RemoteOcrTextExtractor } from "@/infrastructure/services/documents/remote-ocr-text-extractor";

import { StarterPageCache } from "@/infrastructure/services/cache/starter-page-cache";
import { StoragePageCache } from "@/infrastructure/services/cache/storage-page-cache";
import { OpenAiTutorService } from "@/infrastructure/services/ai/openai-tutor.service";
import { OpenAiLessonPlannerService } from "@/infrastructure/services/ai/openai-lesson-planner.service";
import { OpenAiTextToSpeechService } from "@/infrastructure/services/ai/openai-text-to-speech.service";
import { OpenAiSpeechToTextService } from "@/infrastructure/services/ai/openai-speech-to-text.service";
import { ConsoleLogger } from "@/infrastructure/logging/console-logger";

import { CloudTasksExtractionQueue } from "@/infrastructure/services/queue/cloud-tasks-extraction-queue";
import { InProcessExtractionQueue } from "@/infrastructure/services/queue/in-process-extraction-queue";

import { DocumentsController } from "@/infrastructure/http/controllers/documents.controller";
import { ChatController } from "@/infrastructure/http/controllers/chat.controller";
import { LiveController } from "@/infrastructure/http/controllers/live.controller";
import { DuplexController } from "@/infrastructure/http/controllers/duplex.controller";
import { OpenAiDuplexSessionService } from "@/infrastructure/services/ai/openai-duplex-session.service";
import { OpenAiLessonDirectorService } from "@/infrastructure/services/ai/openai-lesson-director.service";
import { OpenAiLiveSessionService } from "@/infrastructure/services/ai/openai-live-session.service";
import { HiggsAvatarSessionService } from "@/infrastructure/services/ai/higgs-avatar-session.service";
import { SimliAvatarSessionService } from "@/infrastructure/services/ai/simli-avatar-session.service";
import { TranscriptionController } from "@/infrastructure/http/controllers/transcription.controller";
import { AuthController } from "@/infrastructure/http/controllers/auth.controller";
import { InternalController } from "@/infrastructure/http/controllers/internal.controller";
import { buildRequireAuth } from "@/infrastructure/http/middleware/require-auth";
import { buildRequireWorkerToken } from "@/infrastructure/http/middleware/require-worker-token";
import type { ExtractionQueue } from "@/domain/services/extraction-queue";
import type { ServerDependencies } from "@/infrastructure/http/server";

import { freeLearners } from "@/application/services/free-learners";
import { LessonMeter } from "@/application/services/lesson-meter";
import { LessonShop } from "@/application/services/lesson-shop";
import { databaseOf } from "@/infrastructure/database/sql";
import { PostgresBillingAccountRepository } from "@/infrastructure/database/repositories/postgres-billing-account.repository";
import { PostgresLessonAllowanceRepository } from "@/infrastructure/database/repositories/postgres-lesson-allowance.repository";
import { BillingController } from "@/infrastructure/http/controllers/billing.controller";
import { LessonsController } from "@/infrastructure/http/controllers/lessons.controller";
import { buildOnlyUncounted, buildRequireMinutes } from "@/infrastructure/http/middleware/require-minutes";
import { OpenAiLessonSessionCloser } from "@/infrastructure/services/ai/openai-lesson-session-closer";
import { StripePayments } from "@/infrastructure/services/billing/stripe-payments";
import { CloudTasks } from "@/infrastructure/services/queue/cloud-tasks";
import {
  CloudTasksLessonWatchQueue,
  InProcessLessonWatchQueue
} from "@/infrastructure/services/queue/lesson-watch-queues";

import { ENV_CONFIG } from "@/config/env.config";
import { MODEL_PRICING } from "@/config/pricing.config";

export interface Container {
  dataSource: DataSource;
  deps: ServerDependencies;
}

export async function buildContainer(): Promise<Container> {
  const logger = new ConsoleLogger(ENV_CONFIG.TUTOR_LOG_VERBOSE);
  const idGenerator = new CryptoIdGenerator();

  const dataSource = await initializeDatabase(logger);

  const tokenizer = new TokenSimilarity();
  const textNormalizer = new TextNormalizer();
  const quoteLocator = new QuoteLocator(textNormalizer, tokenizer);
  const citationResolver = new CitationResolver(quoteLocator, textNormalizer);
  const referenceFactory = new DocumentReferenceFactory();
  const referenceSelector = new ReferenceSelector(citationResolver, referenceFactory);
  const passageFinder = new PassageFinder(referenceSelector, textNormalizer);
  const learnerQuestionExtractor = new LearnerQuestionExtractor();
  const uploadValidator = new UploadValidator();
  const fileNaming = new FileNaming();
  const historySanitizer = new ChatHistorySanitizer();
  const costCalculator = new CostCalculator(MODEL_PRICING, logger);
  const readingOrderBuilder = new ReadingOrderBuilder();

  const userRepository = new TypeOrmUserRepository(dataSource, idGenerator);
  const userCostRepository = new TypeOrmUserCostRepository(dataSource);
  const oauthProvider = new GoogleOAuthService(ENV_CONFIG);
  const tokenService = new JwtTokenService(ENV_CONFIG);
  const fileStorage = new S3FileStorage(ENV_CONFIG);

  const contactSync = new BrevoContactSync(ENV_CONFIG, logger);

  const textExtractor = new RemoteOcrTextExtractor(ENV_CONFIG, logger);
  const pdfPageCounter = new PdfiumPageRenderer();

  const starterLibrary = new StarterLibrary(fileStorage, logger);
  const stateStore = new StarterStateStore(
    new MigratingStateStore(new PostgresStateStore(dataSource), fileStorage),
    starterLibrary
  );
  const documentRepository = new StarterDocumentRepository(
    new TypeOrmDocumentRepository(dataSource),
    starterLibrary,
    new HiddenStarters(stateStore)
  );
  const bookOverviews = new BookOverviews(stateStore);
  const documentPagesStore = new DocumentPagesStore(
    stateStore,
    logger,
    ENV_CONFIG.MAX_PAGE_EXTRACTION_ATTEMPTS
  );
  const extractionLease = new ExtractionLease(
    stateStore,
    logger,
    ENV_CONFIG.EXTRACTION_LEASE_TTL_SECONDS
  );

  const useCloudTasks = Boolean(
    ENV_CONFIG.GCP_PROJECT_ID &&
    ENV_CONFIG.GCP_TASKS_LOCATION &&
    ENV_CONFIG.GCP_TASKS_QUEUE &&
    ENV_CONFIG.EXTRACTION_WORKER_URL
  );
  const cloudTasks = new CloudTasks(ENV_CONFIG);
  const inProcessQueue = useCloudTasks ? null : new InProcessExtractionQueue(logger);
  const extractionQueue: ExtractionQueue = inProcessQueue ?? new CloudTasksExtractionQueue(cloudTasks, logger);
  logger
    .scope("extraction")
    .info(
      useCloudTasks
        ? `background extraction via Cloud Tasks queue "${ENV_CONFIG.GCP_TASKS_QUEUE}"`
        : "background extraction running in-process — set GCP_TASKS_* to use Cloud Tasks"
    );

  const pageCache = new StarterPageCache(new StoragePageCache(documentPagesStore), starterLibrary);
  const tutorService = new OpenAiTutorService(
    ENV_CONFIG,
    referenceSelector,
    learnerQuestionExtractor,
    logger
  );
  const speechService = new OpenAiTextToSpeechService(ENV_CONFIG);
  const transcriptionService = new OpenAiSpeechToTextService(ENV_CONFIG);

  const costTracker = new CostTracker(userCostRepository, costCalculator, logger);


  const pdfCompressor = new GhostscriptPdfCompressor(pdfPageCounter, logger, {
    enabled: ENV_CONFIG.PDF_COMPRESSION_ENABLED,
    minBytes: ENV_CONFIG.PDF_COMPRESSION_MIN_BYTES,
    maxBytes: ENV_CONFIG.PDF_COMPRESSION_MAX_BYTES,
    preset: ENV_CONFIG.PDF_COMPRESSION_PRESET,
    minGain: ENV_CONFIG.PDF_COMPRESSION_MIN_GAIN,
    timeoutMs: ENV_CONFIG.PDF_COMPRESSION_TIMEOUT_MS
  });

  const ocrPrewarmer = new RemoteOcrPrewarmer(ENV_CONFIG, logger);
  const createUploadUrl = new CreateUploadUrlUseCase(
    fileStorage,
    uploadValidator,
    fileNaming,
    idGenerator,
    logger,
    ocrPrewarmer
  );
  const registerUpload = new RegisterUploadUseCase(
    documentRepository,
    fileStorage,
    uploadValidator,
    fileNaming,
    extractionQueue,
    logger,
    ocrPrewarmer
  );
  const loadLessonPages = new LoadLessonPagesUseCase(
    fileStorage,
    textExtractor,
    pageCache,
    logger,
    ENV_CONFIG.OCR_SOURCE_URL_TTL_SECONDS,
    extractionLease
  );
  const prepareLessonPages = new PrepareLessonPagesUseCase(
    documentRepository,
    loadLessonPages,
    logger
  );
  const documentFileUrlSigner = new DocumentFileUrlSigner(fileStorage, ENV_CONFIG.DOCUMENT_URL_TTL_SECONDS);
  const getDocument = new GetDocumentUseCase(documentRepository, documentFileUrlSigner);
  const listDocuments = new ListDocumentsUseCase(documentRepository);
  const deleteDocument = new DeleteDocumentUseCase(
    documentRepository,
    fileStorage,
    documentPagesStore,
    bookOverviews
  );
  const endLessonSession = new EndLessonSessionUseCase(pageCache);
  const pageExtractionDriver = new PageExtractionDriver(
    fileStorage,
    textExtractor,
    documentPagesStore,
    {
      batchSize: ENV_CONFIG.DEFAULT_PAGE_EXTRACTION_BATCH_SIZE,
      concurrency: ENV_CONFIG.PAGE_EXTRACTION_CONCURRENCY,
      sourceUrlTtlSeconds: ENV_CONFIG.OCR_SOURCE_URL_TTL_SECONDS,
      maxPageAttempts: ENV_CONFIG.MAX_PAGE_EXTRACTION_ATTEMPTS,
      breakerFailures: ENV_CONFIG.PAGE_EXTRACTION_BREAKER_FAILURES,
      flushEveryPages: ENV_CONFIG.PAGE_EXTRACTION_FLUSH_PAGES,
      flushEveryMs: ENV_CONFIG.PAGE_EXTRACTION_FLUSH_MS,
      activeReportIntervalMs: ENV_CONFIG.PAGE_EXTRACTION_ACTIVE_REPORT_MS
    }
  );
  const pageExtractionWatcher = new PageExtractionWatcher(
    documentPagesStore,
    extractionLease,
    extractionQueue,
    ENV_CONFIG.MAX_PAGE_EXTRACTION_ATTEMPTS
  );
  const extractDocumentPages = new ExtractDocumentPagesUseCase(
    documentRepository,
    documentPagesStore,
    extractionLease,
    extractionQueue,
    pageExtractionWatcher,
    pageExtractionDriver,
    logger,
    ENV_CONFIG.MAX_PAGE_EXTRACTION_ATTEMPTS
  );
  const runExtractionJob = new RunExtractionJobUseCase(
    documentRepository,
    documentPagesStore,
    extractionLease,
    pageExtractionDriver,
    extractionQueue,
    logger,
    ENV_CONFIG.EXTRACTION_JOB_BUDGET_MS,
    ENV_CONFIG.MAX_PAGE_EXTRACTION_ATTEMPTS,
    Math.max(15_000, Math.floor((ENV_CONFIG.EXTRACTION_LEASE_TTL_SECONDS * 1000) / 3))
  );
  const compressStoredPdf = new CompressStoredPdfUseCase(
    documentRepository,
    fileStorage,
    pdfCompressor,
    logger
  );
  inProcessQueue?.setRunner((job) =>
    job.kind === "compress" ? compressStoredPdf.execute(job) : runExtractionJob.execute(job)
  );
  const streamChat = new StreamChatUseCase(
    documentRepository,
    tutorService,
    speechService,
    historySanitizer,
    loadLessonPages,
    costTracker,
    logger
  );
  const liveVoices = {
    default: ENV_CONFIG.OPENAI_SPEECH_VOICE,
    female: ENV_CONFIG.OPENAI_REALTIME_VOICE_FEMALE,
    male: ENV_CONFIG.OPENAI_REALTIME_VOICE_MALE
  };
  const liveSessionService = new OpenAiLiveSessionService(ENV_CONFIG);
  const startLiveLesson = new StartLiveLessonUseCase(
    documentRepository,
    loadLessonPages,
    liveSessionService,
    liveVoices,
    logger,
    bookOverviews
  );
  const duplexSessionService = new OpenAiDuplexSessionService(ENV_CONFIG);
  const duplexOffered = duplexSessionService.enabled && ENV_CONFIG.LIVE_LESSON_PLAN;
  const startDuplexLesson = new StartDuplexLessonUseCase(
    documentRepository,
    loadLessonPages,
    duplexSessionService,
    liveVoices,
    logger,
    bookOverviews
  );
  const lessonBrains = new LessonBrains(ENV_CONFIG.OPENAI_LESSON_PLAN_MODEL, ENV_CONFIG.OPENAI_BRAIN_MODELS);
  const chooseLessonMove = new ChooseLessonMoveUseCase(
    duplexOffered,
    new OpenAiLessonDirectorService(ENV_CONFIG, lessonBrains),
    costTracker,
    logger
  );
  const recordDuplexUsage = new RecordDuplexUsageUseCase(duplexSessionService, costTracker);
  const lessonMaterials = new LessonMaterialLoader(documentRepository, loadLessonPages, bookOverviews);
  const lessonPlanner = new OpenAiLessonPlannerService(ENV_CONFIG, lessonBrains);
  const bookGuide = new OpenAiBookGuideService(ENV_CONFIG, lessonBrains);
  const describeBook = new DescribeBookUseCase(
    ENV_CONFIG.LIVE_LESSON_PLAN,
    documentRepository,
    loadLessonPages,
    bookGuide,
    bookOverviews,
    costTracker,
    logger
  );
  const findBookPlace = new FindBookPlaceUseCase(
    ENV_CONFIG.LIVE_LESSON_PLAN,
    documentRepository,
    bookGuide,
    bookOverviews,
    costTracker,
    logger
  );
  const planLiveLesson = new PlanLiveLessonUseCase(
    ENV_CONFIG.LIVE_LESSON_PLAN,
    lessonMaterials,
    lessonPlanner,
    costTracker,
    logger
  );
  const drawLessonIdea = new DrawLessonIdeaUseCase(
    ENV_CONFIG.LIVE_LESSON_PLAN,
    lessonMaterials,
    lessonPlanner,
    costTracker,
    logger
  );
  const prepareLessonStep = new PrepareLessonStepUseCase(
    ENV_CONFIG.LIVE_LESSON_PLAN,
    lessonMaterials,
    lessonPlanner,
    costTracker,
    logger
  );
  const resolveLiveHighlight = new ResolveLiveHighlightUseCase(
    documentRepository,
    loadLessonPages,
    passageFinder,
    logger
  );
  const recordLiveUsage = new RecordLiveUsageUseCase(liveSessionService, costTracker);
  const recordLiveHealth = new RecordLiveHealthUseCase(logger);
  const higgsAvatars = new HiggsAvatarSessionService(ENV_CONFIG);
  const avatarSessionService = higgsAvatars.enabled ? higgsAvatars : new SimliAvatarSessionService(ENV_CONFIG);
  const endAvatarSession = new EndAvatarSessionUseCase(avatarSessionService);
  const startAvatarSession = new StartAvatarSessionUseCase(avatarSessionService, liveSessionService, logger);

  const lessonAllowances = new PostgresLessonAllowanceRepository(databaseOf(dataSource));
  const inProcessWatches = useCloudTasks ? null : new InProcessLessonWatchQueue(logger);
  const lessonMeter = new LessonMeter({
    allowances: lessonAllowances,
    closer: new OpenAiLessonSessionCloser(ENV_CONFIG),
    rooms: avatarSessionService,
    watches: inProcessWatches ?? new CloudTasksLessonWatchQueue(cloudTasks),
    logger,
    trialsPerMonth: ENV_CONFIG.FREE_TRIALS_PER_MONTH,
    isFree: freeLearners(ENV_CONFIG.LESSON_LIMITS, ENV_CONFIG.LESSON_LIMITS_EXEMPT_EMAILS, userRepository)
  });
  inProcessWatches?.setRunner((watch) => lessonMeter.watch(watch));
  const lessonShop = new LessonShop({
    open: ENV_CONFIG.LESSON_LIMITS,
    meter: lessonMeter,
    allowances: lessonAllowances,
    accounts: new PostgresBillingAccountRepository(databaseOf(dataSource)),
    payments: new StripePayments(ENV_CONFIG),
    users: userRepository,
    plansPage: `${ENV_CONFIG.FRONTEND_URL}/plans`,
    sellerPage: `${ENV_CONFIG.FRONTEND_URL}/tokushoho`,
    logger
  });

  const transcribeAudio = new TranscribeAudioUseCase(
    transcriptionService,
    costTracker,
    logger
  );

  const getGoogleAuthUrl = new GetGoogleAuthUrlUseCase(oauthProvider, idGenerator);
  const authenticateWithGoogle = new AuthenticateWithGoogleUseCase(
    oauthProvider,
    userRepository,
    tokenService,
    contactSync
  );
  const refreshSession = new RefreshSessionUseCase(userRepository, tokenService);
  const getCurrentUser = new GetCurrentUserUseCase(userRepository);

  const requireAuth = buildRequireAuth(tokenService);
  const requireWorkerToken = buildRequireWorkerToken(ENV_CONFIG.EXTRACTION_WORKER_TOKEN);

  const deps: ServerDependencies = {
    documents: new DocumentsController(
      createUploadUrl,
      registerUpload,
      getDocument,
      listDocuments,
      deleteDocument,
      endLessonSession,
      prepareLessonPages,
      extractDocumentPages
    ),
    chat: new ChatController(streamChat),
    live: new LiveController(
      {
        enabled: liveSessionService.enabled,
        only: ENV_CONFIG.LIVE_LESSON_ONLY || ENV_CONFIG.LESSON_LIMITS,
        avatar: liveSessionService.enabled && avatarSessionService.enabled,
        avatarLook: higgsAvatars.enabled ? "higgs" : "simli",
        duplex: liveSessionService.enabled && duplexOffered,
        brains: ENV_CONFIG.LIVE_LESSON_PLAN ? lessonBrains.offered : [],
        counted: ENV_CONFIG.LESSON_LIMITS
      },
      startLiveLesson,
      resolveLiveHighlight,
      recordLiveUsage,
      recordLiveHealth,
      startAvatarSession,
      planLiveLesson,
      prepareLessonStep,
      drawLessonIdea,
      endAvatarSession,
      lessonMeter
    ),
    duplex: new DuplexController(startDuplexLesson, chooseLessonMove, recordDuplexUsage, lessonMeter),
    book: new BookController(describeBook, findBookPlace),
    transcription: new TranscriptionController(transcribeAudio),
    auth: new AuthController(
      getGoogleAuthUrl,
      authenticateWithGoogle,
      refreshSession,
      getCurrentUser,
      logger
    ),
    internal: new InternalController(runExtractionJob, compressStoredPdf, lessonMeter),
    lessons: new LessonsController(lessonMeter),
    billing: new BillingController(lessonShop),
    requireMinutes: buildRequireMinutes(lessonMeter),
    onlyUncounted: buildOnlyUncounted(lessonMeter),
    requireAuth,
    requireWorkerToken,
    logger
  };

  return { dataSource, deps };
}

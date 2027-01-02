import type { LessonMeter } from "@/application/services/lesson-meter";
import type { CompressStoredPdfUseCase } from "@/application/use-cases/documents/compress-stored-pdf.use-case";
import type { Request, Response } from "express";

import type {
  RunExtractionJobStatus,
  RunExtractionJobUseCase
} from "@/application/use-cases/documents/run-extraction-job.use-case";

const STATUS_CODES: Record<RunExtractionJobStatus, number> = {
  done: 200,
  continued: 200,
  missing: 200,
  // Another worker already holds the lease, so this task has nothing to do.
  // A non-2xx here made Cloud Tasks retry it again and again for no reason.
  busy: 200,
  failed: 500
};

export class InternalController {
  constructor(
    private readonly runExtractionJob: RunExtractionJobUseCase,
    private readonly compressStoredPdf: CompressStoredPdfUseCase,
    private readonly meter: LessonMeter
  ) { }

  watchLesson = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.body?.userId ?? "");
    const lessonId = String(req.body?.lessonId ?? "");
    if (userId && lessonId) await this.meter.watch({ userId, lessonId });
    res.status(200).json({ watched: true });
  };

  runExtraction = async (req: Request, res: Response): Promise<void> => {
    const userId = String(req.body?.userId ?? "");
    const documentId = String(req.body?.documentId ?? "");
    if (!userId || !documentId) {
      res.status(400).json({ error: "userId and documentId are required." });
      return;
    }

    if (req.body?.kind === "compress") {
      // Always 2xx: compression is best effort and must not be retried.
      res.status(200).json(await this.compressStoredPdf.execute({ userId, documentId }));
      return;
    }

    const pages = Array.isArray(req.body?.pages)
      ? (req.body.pages as unknown[]).filter(
        (page): page is number => Number.isInteger(page) && (page as number) >= 1
      )
      : undefined;
    const result = await this.runExtractionJob.execute({ userId, documentId, pages });

    res.status(STATUS_CODES[result.status]).json(result);
  };
}

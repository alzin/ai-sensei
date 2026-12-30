import type { Request, Response } from "express";

import type { RecordLiveHealthUseCase } from "@/application/use-cases/live/record-live-health.use-case";
import type { RecordLiveUsageUseCase } from "@/application/use-cases/live/record-live-usage.use-case";
import type { ResolveLiveHighlightUseCase } from "@/application/use-cases/live/resolve-live-highlight.use-case";
import type { StartLiveLessonUseCase } from "@/application/use-cases/live/start-live-lesson.use-case";

export interface LiveAvailability {
  readonly enabled: boolean;
  readonly only: boolean;
}

export class LiveController {
  constructor(
    private readonly availability: LiveAvailability,
    private readonly startLiveLesson: StartLiveLessonUseCase,
    private readonly resolveLiveHighlight: ResolveLiveHighlightUseCase,
    private readonly recordLiveUsage: RecordLiveUsageUseCase,
    private readonly recordLiveHealth: RecordLiveHealthUseCase
  ) { }

  config = async (_req: Request, res: Response): Promise<void> => {
    res.json(this.availability);
  };

  session = async (req: Request, res: Response): Promise<void> => {
    const credentials = await this.startLiveLesson.execute({
      ...req.body,
      userId: req.auth!.userId
    });
    res.set("Cache-Control", "no-store").json(credentials);
  };

  highlight = async (req: Request, res: Response): Promise<void> => {
    const reference = await this.resolveLiveHighlight.execute({
      ...req.body,
      userId: req.auth!.userId
    });
    res.json({ reference });
  };

  usage = async (req: Request, res: Response): Promise<void> => {
    await this.recordLiveUsage.execute({ ...req.body, userId: req.auth!.userId });
    res.status(204).end();
  };

  health = async (req: Request, res: Response): Promise<void> => {
    this.recordLiveHealth.execute(req.body);
    res.status(204).end();
  };
}

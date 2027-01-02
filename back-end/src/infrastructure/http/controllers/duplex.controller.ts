import type { Request, Response } from "express";

import type { ChooseLessonMoveUseCase } from "@/application/use-cases/live/choose-lesson-move.use-case";
import type { RecordDuplexUsageUseCase } from "@/application/use-cases/live/record-duplex-usage.use-case";
import type { StartDuplexLessonUseCase } from "@/application/use-cases/live/start-duplex-lesson.use-case";

export class DuplexController {
  constructor(
    private readonly startDuplexLesson: StartDuplexLessonUseCase,
    private readonly chooseLessonMove: ChooseLessonMoveUseCase,
    private readonly recordDuplexUsage: RecordDuplexUsageUseCase
  ) { }

  session = async (req: Request, res: Response): Promise<void> => {
    const answer = await this.startDuplexLesson.execute({ ...req.body, userId: req.auth!.userId });
    res.set("Cache-Control", "no-store").json({ sessionId: answer.sessionId, sdp: answer.answerSdp });
  };

  move = async (req: Request, res: Response): Promise<void> => {
    const move = await this.chooseLessonMove.execute({ ...req.body, userId: req.auth!.userId });
    res.set("Cache-Control", "no-store").json({ move });
  };

  usage = async (req: Request, res: Response): Promise<void> => {
    await this.recordDuplexUsage.execute({ ...req.body, userId: req.auth!.userId });
    res.status(204).end();
  };
}

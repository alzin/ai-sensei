import type { Request, Response } from "express";

import type { LessonMeter } from "@/application/services/lesson-meter";
import type { ChooseLessonMoveUseCase } from "@/application/use-cases/live/choose-lesson-move.use-case";
import type { RecordDuplexUsageUseCase } from "@/application/use-cases/live/record-duplex-usage.use-case";
import type { StartDuplexLessonUseCase } from "@/application/use-cases/live/start-duplex-lesson.use-case";
import { isVideoTeacher } from "@/domain/services/avatar-session-service";

export class DuplexController {
  constructor(
    private readonly startDuplexLesson: StartDuplexLessonUseCase,
    private readonly chooseLessonMove: ChooseLessonMoveUseCase,
    private readonly recordDuplexUsage: RecordDuplexUsageUseCase,
    private readonly meter: LessonMeter
  ) { }

  session = async (req: Request, res: Response): Promise<void> => {
    const { userId } = req.auth!;
    const { answer, counted } = await this.meter.start(
      userId,
      { line: "live", wantsVideo: isVideoTeacher(req.body.teacher), continues: req.body.continues },
      () => this.startDuplexLesson.execute({ ...req.body, userId })
    );
    res.set("Cache-Control", "no-store").json({ sessionId: answer.sessionId, sdp: answer.answerSdp, counted });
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

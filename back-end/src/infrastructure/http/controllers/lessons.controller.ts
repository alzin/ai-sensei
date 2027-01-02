import type { Request, Response } from "express";
import type { LessonMeter } from "@/application/services/lesson-meter";

export class LessonsController {
  constructor(private readonly meter: LessonMeter) { }

  beat = async (req: Request, res: Response): Promise<void> => {
    const beat = await this.meter.beat(req.auth!.userId, String(req.params.lessonId));
    res.set("Cache-Control", "no-store").json(beat);
  };

  finish = async (req: Request, res: Response): Promise<void> => {
    await this.meter.finish(req.auth!.userId, String(req.params.lessonId));
    res.status(204).end();
  };
}

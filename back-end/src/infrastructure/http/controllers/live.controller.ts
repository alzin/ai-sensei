import type { Request, Response } from "express";

import type { LessonMeter } from "@/application/services/lesson-meter";
import type { DrawLessonIdeaUseCase } from "@/application/use-cases/live/draw-lesson-idea.use-case";
import type { EndAvatarSessionUseCase } from "@/application/use-cases/live/end-avatar-session.use-case";
import type { PlanLiveLessonUseCase } from "@/application/use-cases/live/plan-live-lesson.use-case";
import type { PrepareLessonStepUseCase } from "@/application/use-cases/live/prepare-lesson-step.use-case";
import type { RecordLiveHealthUseCase } from "@/application/use-cases/live/record-live-health.use-case";
import type { RecordLiveUsageUseCase } from "@/application/use-cases/live/record-live-usage.use-case";
import type { ResolveLiveHighlightUseCase } from "@/application/use-cases/live/resolve-live-highlight.use-case";
import type { StartAvatarSessionUseCase } from "@/application/use-cases/live/start-avatar-session.use-case";
import type { StartLiveLessonUseCase } from "@/application/use-cases/live/start-live-lesson.use-case";
import { ValidationError } from "@/domain/errors/app-error";
import { isVideoTeacher, type AvatarLook } from "@/domain/services/avatar-session-service";

export interface LiveAvailability {
  readonly enabled: boolean;
  readonly only: boolean;
  readonly avatar: boolean;
  readonly avatarLook: AvatarLook;
  readonly duplex: boolean;
  readonly brains: ReadonlyArray<string>;
  readonly counted: boolean;
}

export class LiveController {
  constructor(
    private readonly availability: LiveAvailability,
    private readonly startLiveLesson: StartLiveLessonUseCase,
    private readonly resolveLiveHighlight: ResolveLiveHighlightUseCase,
    private readonly recordLiveUsage: RecordLiveUsageUseCase,
    private readonly recordLiveHealth: RecordLiveHealthUseCase,
    private readonly startAvatarSession: StartAvatarSessionUseCase,
    private readonly planLiveLesson: PlanLiveLessonUseCase,
    private readonly prepareLessonStep: PrepareLessonStepUseCase,
    private readonly drawLessonIdea: DrawLessonIdeaUseCase,
    private readonly endAvatarSession: EndAvatarSessionUseCase,
    private readonly meter: LessonMeter
  ) { }

  config = async (_req: Request, res: Response): Promise<void> => {
    res.json(this.availability);
  };

  session = async (req: Request, res: Response): Promise<void> => {
    const { userId } = req.auth!;
    const { sdp, continues, teacher } = req.body;
    const lesson = { ...req.body, userId };
    res.set("Cache-Control", "no-store");
    if (sdp) {
      const { answer, counted } = await this.meter.start(
        userId,
        { line: "realtime", wantsVideo: isVideoTeacher(teacher), continues },
        async () => {
          const { callId, answerSdp } = await this.startLiveLesson.answer(lesson, sdp);
          return { sessionId: callId, answerSdp };
        }
      );
      res.json({ sdp: answer.answerSdp, counted });
      return;
    }
    if (!(await this.meter.isFree(userId))) throw new ValidationError("Please reload the page and start again.");
    res.json(await this.startLiveLesson.execute(lesson));
  };

  plan = async (req: Request, res: Response): Promise<void> => {
    const outline = await this.planLiveLesson.execute({ ...req.body, userId: req.auth!.userId });
    res.set("Cache-Control", "no-store").json({ outline });
  };

  planStep = async (req: Request, res: Response): Promise<void> => {
    const step = await this.prepareLessonStep.execute({ ...req.body, userId: req.auth!.userId });
    res.set("Cache-Control", "no-store").json({ step });
  };

  planDrawing = async (req: Request, res: Response): Promise<void> => {
    const step = await this.drawLessonIdea.execute({ ...req.body, userId: req.auth!.userId });
    res.set("Cache-Control", "no-store").json({ step });
  };

  avatar = async (req: Request, res: Response): Promise<void> => {
    const { userId } = req.auth!;
    const session = await this.meter.openRoom(userId, (longestSeconds) =>
      this.startAvatarSession.execute({ userId, teacher: req.body?.teacher, longestSeconds })
    );
    res.set("Cache-Control", "no-store").json(session);
  };

  endAvatar = async (req: Request, res: Response): Promise<void> => {
    await this.meter.roomEnded(req.auth!.userId, req.body.sessionId);
    await this.endAvatarSession.execute({ sessionId: req.body.sessionId });
    res.status(204).end();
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

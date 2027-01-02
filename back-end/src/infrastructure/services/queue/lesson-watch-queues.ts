import type { LessonWatch, LessonWatchQueue } from "@/domain/services/lesson-watch-queue";
import type { Logger } from "@/domain/services/logger";
import type { CloudTasks } from "@/infrastructure/services/queue/cloud-tasks";

export const LESSON_WATCH_PATH = "/lessons/watch";

export class CloudTasksLessonWatchQueue implements LessonWatchQueue {
  constructor(private readonly tasks: CloudTasks) { }

  async enqueue(watch: LessonWatch, delaySeconds: number): Promise<void> {
    await this.tasks.post(`/internal${LESSON_WATCH_PATH}`, watch, { delaySeconds });
  }
}

export class InProcessLessonWatchQueue implements LessonWatchQueue {
  private runner: ((watch: LessonWatch) => Promise<void>) | null = null;

  constructor(private readonly logger: Logger) { }

  setRunner(runner: (watch: LessonWatch) => Promise<void>): void {
    this.runner = runner;
  }

  async enqueue(watch: LessonWatch, delaySeconds: number): Promise<void> {
    setTimeout(() => {
      void this.runner?.(watch).catch((error: unknown) => {
        this.logger.scope("minutes").error(`lesson ${watch.lessonId} could not be checked`, error);
      });
    }, delaySeconds * 1000).unref();
  }
}

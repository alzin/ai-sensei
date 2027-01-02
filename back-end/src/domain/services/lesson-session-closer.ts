import type { LessonSession } from "@/domain/entities/lesson-allowance";

export interface LessonSessionCloser {
  close(session: LessonSession): Promise<void>;
}

export type TeacherKind = "video" | "drawn";
export type GrantSource = "trial" | "pass" | "plus" | "pro";
export type LessonLine = "live" | "realtime";

export interface LessonGrant {
  readonly id: string;
  readonly source: GrantSource;
  readonly unitsGiven: number;
  readonly unitsLeft: number;
  readonly expiresAt: Date | null;
  readonly createdAt: Date;
}

export interface NewLessonGrant {
  readonly userId: string;
  readonly source: GrantSource;
  readonly units: number;
  readonly expiresAt: Date | null;
  readonly reference: string;
}

export interface LessonSession {
  readonly line: LessonLine;
  readonly sessionId: string;
}

export interface LessonClock extends LessonSession {
  readonly lessonId: string;
  readonly chargedUntil: Date;
  readonly seenAt: Date;
}

export interface LessonAllowance {
  readonly grants: ReadonlyArray<LessonGrant>;
  readonly clock: LessonClock | null;
  readonly videoRoom: string | null;
}

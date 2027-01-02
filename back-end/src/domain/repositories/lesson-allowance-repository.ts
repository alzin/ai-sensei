import type { LessonAllowance, NewLessonGrant } from "@/domain/entities/lesson-allowance";

export interface AllowanceChange<T> {
  readonly allowance: LessonAllowance;
  readonly result: T;
}

export interface TrialRecord {
  readonly hadOne: boolean;
  readonly givenSince: number;
}

export interface LessonAllowanceRepository {
  read(userId: string): Promise<LessonAllowance>;
  change<T>(userId: string, work: (allowance: LessonAllowance) => AllowanceChange<T>): Promise<T>;
  give(grant: NewLessonGrant): Promise<boolean>;
  trials(userId: string, since: Date): Promise<TrialRecord>;
}

import type { LessonAllowance, LessonGrant, TeacherKind } from "@/domain/entities/lesson-allowance";

const UNITS_PER_SECOND: Readonly<Record<TeacherKind, number>> = { video: 8, drawn: 5 };
const SECONDS_PER_MINUTE = 60;

export const SILENCE_LIMIT_SECONDS = 75;

export function unitsForVideoMinutes(minutes: number): number {
  return minutes * SECONDS_PER_MINUTE * UNITS_PER_SECOND.video;
}

export function secondsWorth(units: number, teacher: TeacherKind): number {
  return Math.floor(units / UNITS_PER_SECOND[teacher]);
}

export function teacherOf(allowance: LessonAllowance): TeacherKind {
  return allowance.videoRoom ? "video" : "drawn";
}

function isOpen(grant: LessonGrant, now: Date): boolean {
  return grant.unitsLeft > 0 && (grant.expiresAt === null || grant.expiresAt > now);
}

export function unitsLeft(grants: ReadonlyArray<LessonGrant>, now: Date): number {
  return grants.reduce((total, grant) => total + (isOpen(grant, now) ? grant.unitsLeft : 0), 0);
}

function soonestToExpireFirst(a: LessonGrant, b: LessonGrant): number {
  const aEnds = a.expiresAt?.getTime() ?? Infinity;
  const bEnds = b.expiresAt?.getTime() ?? Infinity;
  if (aEnds !== bEnds) return aEnds < bEnds ? -1 : 1;
  return a.createdAt.getTime() - b.createdAt.getTime();
}

export function spend(grants: ReadonlyArray<LessonGrant>, units: number, now: Date): LessonGrant[] {
  const taken = new Map<string, number>();
  let owed = units;
  for (const grant of [...grants].filter((candidate) => isOpen(candidate, now)).sort(soonestToExpireFirst)) {
    const part = Math.min(grant.unitsLeft, owed);
    taken.set(grant.id, part);
    owed -= part;
    if (owed <= 0) break;
  }
  return grants.map((grant) => ({ ...grant, unitsLeft: grant.unitsLeft - (taken.get(grant.id) ?? 0) }));
}

export function secondsSince(moment: Date, now: Date): number {
  return Math.max(0, (now.getTime() - moment.getTime()) / 1000);
}

export function wentSilent(allowance: LessonAllowance, now: Date): boolean {
  return allowance.clock !== null && secondsSince(allowance.clock.seenAt, now) > SILENCE_LIMIT_SECONDS;
}

export function charged(allowance: LessonAllowance, now: Date): LessonAllowance {
  const clock = allowance.clock;
  if (!clock) return allowance;
  const seconds = Math.min(secondsSince(clock.chargedUntil, now), SILENCE_LIMIT_SECONDS);
  const units = Math.round(seconds * UNITS_PER_SECOND[teacherOf(allowance)]);
  return {
    ...allowance,
    grants: spend(allowance.grants, units, now),
    clock: { ...clock, chargedUntil: now }
  };
}

export function secondsLeft(allowance: LessonAllowance, now: Date): number {
  return secondsWorth(unitsLeft(allowance.grants, now), teacherOf(allowance));
}

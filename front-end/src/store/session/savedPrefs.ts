export const PREFS_VERSION = 2;

const VIDEO_TEACHER_VERSION = 1;

function videoTeacherAsDefault(saved: unknown): unknown {
  if (typeof saved !== "object" || saved === null) return saved;
  const prefs = saved as { teacherLook?: unknown };
  return prefs.teacherLook === "classic" ? saved : { ...prefs, teacherOnVideo: true };
}

function withoutQuestionSwitch(saved: unknown): unknown {
  if (typeof saved !== "object" || saved === null) return saved;
  const prefs = { ...(saved as Record<string, unknown>) };
  delete prefs.teacherAsks;
  return prefs;
}

export function upgradedPrefs(saved: unknown, version: number): unknown {
  const prefs = version < VIDEO_TEACHER_VERSION ? videoTeacherAsDefault(saved) : saved;
  return version < PREFS_VERSION ? withoutQuestionSwitch(prefs) : prefs;
}

import type { LessonMode } from "@/types";

interface StyleOffer {
  liveOnly: boolean;
  duplexAvailable: boolean;
  lessonMode: LessonMode;
}

export function runsNaturalConversation({ liveOnly, duplexAvailable, lessonMode }: StyleOffer): boolean {
  return duplexAvailable && (liveOnly || lessonMode === "duplex");
}

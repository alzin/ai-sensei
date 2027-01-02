import { LessonClock } from "@/lib/lessonClock";
import { finishLesson, finishLessonOnLeave, sendLessonBeat } from "@/services/liveApi";
import { useMinutesStore } from "./minutesStore";

export const lessonClock = new LessonClock({
  beat: sendLessonBeat,
  finish: finishLesson,
  finishOnLeave: finishLessonOnLeave,
  show: (running) => useMinutesStore.setState({ running }),
  refreshAccount: () => void useMinutesStore.getState().loadAccount()
});

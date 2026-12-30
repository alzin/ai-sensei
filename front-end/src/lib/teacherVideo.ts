import type { LessonMode, TeacherLook } from "@/types";

interface VideoTeacherOffer {
  videoTeacherAvailable: boolean;
  liveAvailable: boolean;
  liveOnly: boolean;
  lessonMode: LessonMode;
}

interface VideoTeacherChoice {
  teacherLook: TeacherLook;
  teacherOnVideo: boolean;
  videoTeacherAvailable: boolean;
}

export function videoTeacherOffered(offer: VideoTeacherOffer, liveSupported: boolean): boolean {
  const lessonRunsLive = offer.liveAvailable && (offer.liveOnly || offer.lessonMode === "live");
  return offer.videoTeacherAvailable && liveSupported && lessonRunsLive;
}

export function videoTeacherChosen(choice: VideoTeacherChoice): boolean {
  return choice.videoTeacherAvailable && choice.teacherOnVideo && choice.teacherLook === "human";
}

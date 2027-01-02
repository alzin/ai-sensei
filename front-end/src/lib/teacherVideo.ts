import type {
  LessonMode,
  LessonTeacher,
  TeacherLook,
  TeacherVideoStatus,
  VideoTeacherLook
} from "@/types";

export const VIDEO_TEACHER_FACES: Record<VideoTeacherLook, string> = {
  simli: "/teachers/emi.jpg",
  higgs: "/teachers/emi-higgs.jpg"
};

export const VIDEO_TEACHER_CROPS: Record<VideoTeacherLook, string> = {
  simli: "object-center",
  higgs: "object-[50%_25%]"
};

export const VIDEO_TEACHER_CLOSE_UPS: Record<VideoTeacherLook, string> = {
  simli: "origin-[50%_36%] scale-[1.55]",
  higgs: ""
};

export type VideoTeacherStage = "hidden" | "resting" | "joining" | "live";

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

interface VideoTeacherView extends VideoTeacherOffer, VideoTeacherChoice {
  teacherVideo: TeacherVideoStatus;
  callMode: boolean;
}

export function videoTeacherOffered(offer: VideoTeacherOffer, liveSupported: boolean): boolean {
  const lessonRunsLive = offer.liveAvailable && (offer.liveOnly || offer.lessonMode !== "classic");
  return offer.videoTeacherAvailable && liveSupported && lessonRunsLive;
}

export function videoTeacherChosen(choice: VideoTeacherChoice): boolean {
  return choice.videoTeacherAvailable && choice.teacherOnVideo && choice.teacherLook === "human";
}

export function videoTeacherPicked(
  state: VideoTeacherOffer & VideoTeacherChoice,
  liveSupported: boolean
): boolean {
  return videoTeacherChosen(state) && videoTeacherOffered(state, liveSupported);
}

export function videoTeacherWelcomes(offer: VideoTeacherOffer, liveSupported: boolean): boolean {
  return offer.videoTeacherAvailable && offer.liveAvailable && liveSupported;
}

export function lessonTeacher(choice: VideoTeacherChoice): LessonTeacher {
  return videoTeacherChosen(choice) ? "video" : choice.teacherLook;
}

export function standsBeside(look: VideoTeacherLook, stage: VideoTeacherStage, wide: boolean): boolean {
  return wide && look === "higgs" && stage !== "hidden";
}

export function videoTeacherStage(view: VideoTeacherView, liveSupported: boolean): VideoTeacherStage {
  if (view.teacherVideo === "on") return "live";
  if (view.teacherVideo === "starting") return "joining";
  return !view.callMode && videoTeacherPicked(view, liveSupported) ? "resting" : "hidden";
}

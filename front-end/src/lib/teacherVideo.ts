import type {
  LessonMode,
  LessonTeacher,
  TeacherLook,
  TeacherVideoStatus,
  VideoTeacher,
  VideoTeacherLook
} from "@/types";

const PORTRAITS: Record<VideoTeacher, string> = {
  video: "/teachers/emi-higgs.jpg",
  claire: "/teachers/claire.jpg",
  james: "/teachers/james.jpg"
};

export function videoTeacherFace(look: VideoTeacherLook, teacher: VideoTeacher): string {
  return look === "higgs" ? PORTRAITS[teacher] : "/teachers/emi.jpg";
}

const PORTRAIT_FACE_HEIGHTS: Record<VideoTeacher, string> = {
  video: "25%",
  claire: "25%",
  james: "45%"
};

export function videoTeacherFaceHeight(look: VideoTeacherLook, teacher: VideoTeacher): string {
  return look === "higgs" ? PORTRAIT_FACE_HEIGHTS[teacher] : "50%";
}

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

interface VideoTeacherCast {
  videoTeacherLook: VideoTeacherLook;
  videoTeacher: VideoTeacher;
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

export function videoTeacherCast(cast: VideoTeacherCast): VideoTeacher {
  return cast.videoTeacherLook === "higgs" ? cast.videoTeacher : "video";
}

export function lessonTeacher(choice: VideoTeacherChoice & VideoTeacherCast): LessonTeacher {
  return videoTeacherChosen(choice) ? videoTeacherCast(choice) : choice.teacherLook;
}

export function drawnTeacher(choice: VideoTeacherChoice & VideoTeacherCast): TeacherLook {
  return lessonTeacher(choice) === "james" ? "classic" : choice.teacherLook;
}

export function standsBeside(look: VideoTeacherLook, stage: VideoTeacherStage, wide: boolean): boolean {
  return wide && look === "higgs" && stage !== "hidden";
}

export function videoTeacherStage(view: VideoTeacherView, liveSupported: boolean): VideoTeacherStage {
  if (view.teacherVideo === "on") return "live";
  if (view.teacherVideo === "starting") return "joining";
  return !view.callMode && videoTeacherPicked(view, liveSupported) ? "resting" : "hidden";
}

import { LIVE_TEACHER_VIDEO_START_MS, LIVE_TEACHER_VIDEO_WARM_MS } from "@/lib/constants";
import { videoTeacherCast, videoTeacherChosen } from "@/lib/teacherVideo";
import { teacherVideo } from "@/services/live/TeacherVideo";
import { createTeacherVideoSession, endTeacherVideoRoom } from "@/services/liveApi";
import { unlockAudioPlayback } from "@/services/speech/audioUnlock";
import type { VideoTeacher } from "@/types";
import { useDocumentStore } from "./documentStore";
import { useSessionStore } from "./sessionStore";

export interface TeacherVoiceLine {
  teacherVoice(): MediaStreamTrack | null;
  setOutputMuted(muted: boolean): void;
}

function tooLate(): Promise<false> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(false), LIVE_TEACHER_VIDEO_START_MS);
  });
}

class LessonStage {
  private output: HTMLAudioElement | null = null;
  private videoRun = 0;
  private videoStarting: Promise<boolean> | null = null;
  private onStage: VideoTeacher | null = null;
  private warmLimit: number | null = null;
  private voiceLine: TeacherVoiceLine | null = null;

  speaker(): HTMLAudioElement {
    if (!this.output) {
      this.output = new Audio();
      this.output.autoplay = true;
    }
    return this.output;
  }

  unlock(): void {
    unlockAudioPlayback(this.speaker());
    if (videoTeacherChosen(useSessionStore.getState())) teacherVideo.unlock();
  }

  warmUpVideo(): void {
    if (!useDocumentStore.getState().loadedDocument) return;
    this.keepVideo();
    this.warmLimit = window.setTimeout(() => this.releaseVideo(), LIVE_TEACHER_VIDEO_WARM_MS);
    void this.startVideo(videoTeacherChosen(useSessionStore.getState()));
  }

  releaseVideo(): void {
    this.keepVideo();
    this.videoRun += 1;
    this.videoStarting = null;
    teacherVideo.stop();
    if (useSessionStore.getState().teacherVideo !== "off") {
      useSessionStore.setState({ teacherVideo: "off" });
    }
  }

  keepVideo(): void {
    if (this.warmLimit !== null) window.clearTimeout(this.warmLimit);
    this.warmLimit = null;
  }

  startVideo(wanted: boolean): Promise<boolean> {
    if (!wanted) {
      this.releaseVideo();
      return Promise.resolve(false);
    }
    const teacher = videoTeacherCast(useSessionStore.getState());
    if (this.onStage !== teacher) this.releaseVideo();
    this.onStage = teacher;
    if (teacherVideo.isOn()) return Promise.resolve(true);
    if (this.videoStarting) return this.videoStarting;
    const starting = this.openVideo(teacher).finally(() => {
      if (this.videoStarting === starting) this.videoStarting = null;
    });
    this.videoStarting = starting;
    return starting;
  }

  showOnVideo(line: TeacherVoiceLine): void {
    const voice = line.teacherVoice();
    if (!voice || !teacherVideo.isOn()) return;
    this.voiceLine = line;
    if (!teacherVideo.follow(voice)) {
      this.videoLost();
      return;
    }
    line.setOutputMuted(true);
  }

  private async openVideo(teacher: VideoTeacher): Promise<boolean> {
    const run = this.videoRun;
    useSessionStore.setState({ teacherVideo: "starting" });
    const on = await Promise.race([this.connectVideo(run, teacher), tooLate()]);
    if (run !== this.videoRun) return false;
    if (!on) {
      this.releaseVideo();
      return false;
    }
    useSessionStore.setState({ teacherVideo: "on" });
    return true;
  }

  private async connectVideo(run: number, teacher: VideoTeacher): Promise<boolean> {
    try {
      const session = await createTeacherVideoSession(teacher);
      if (!session) return false;
      if (run !== this.videoRun) {
        if ("room" in session) void endTeacherVideoRoom(session.room);
        return false;
      }
      return await teacherVideo.start(session, () => this.videoLost());
    } catch {
      return false;
    }
  }

  private videoLost(): void {
    this.releaseVideo();
    this.voiceLine?.setOutputMuted(false);
  }
}

export const lessonStage = new LessonStage();

import {
  LIVE_TEACHER_VIDEO_FROZEN_CHECKS,
  LIVE_TEACHER_VIDEO_LAG_MS,
  LIVE_TEACHER_VIDEO_WATCH_MS
} from "@/lib/constants";
import type { TeacherVideoSession } from "@/services/liveApi";
import { unlockAudioPlayback } from "@/services/speech/audioUnlock";
import { RoomVideoLink } from "./RoomVideoLink";
import { SimliVideoLink } from "./SimliVideoLink";
import { TeacherVoiceTap } from "./TeacherVoiceTap";
import type { VideoLink } from "./VideoLink";

const SCREEN_CLASS = "h-full w-full object-cover object-[50%_var(--face-height,25%)]";
const BACKSTAGE_CLASS = "pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0";

export class TeacherVideo {
  private screenElement: HTMLVideoElement | null = null;
  private speakerElement: HTMLAudioElement | null = null;
  private backstageElement: HTMLDivElement | null = null;
  private link: VideoLink | null = null;
  private connecting: VideoLink | null = null;
  private tap: TeacherVoiceTap | null = null;
  private watchdog: number | null = null;
  private attempt = 0;

  showIn(stage: HTMLElement): void {
    const screen = this.screen();
    stage.appendChild(screen);
    void screen.play().catch(() => { });
  }

  // A video element outside the page is paused by the browser, so it waits here between stages
  sendBackstage(): void {
    this.backstage().appendChild(this.screen());
  }

  isOn(): boolean {
    return this.link !== null;
  }

  lagMs(): number {
    return this.link?.lagMs ?? LIVE_TEACHER_VIDEO_LAG_MS;
  }

  unlock(): void {
    const speaker = this.speaker();
    if (speaker.srcObject) {
      void speaker.play().catch(() => { });
      return;
    }
    unlockAudioPlayback(speaker);
  }

  async start(session: TeacherVideoSession, onLost: () => void): Promise<boolean> {
    this.stop();
    const attempt = this.attempt;
    if (!this.screen().isConnected) this.sendBackstage();
    const link = this.linkTo(session);
    const tap = new TeacherVoiceTap((pcm) => link.send(pcm), link.chunkSamples);
    const lost = (): void => {
      if (this.link !== link) return;
      this.stop();
      onLost();
    };
    this.connecting = link;
    try {
      await link.open(lost);
      if (attempt !== this.attempt) throw new Error("stopped while connecting");
      await tap.start();
      if (attempt !== this.attempt) throw new Error("stopped while connecting");
    } catch {
      tap.close();
      link.close();
      return false;
    } finally {
      if (this.connecting === link) this.connecting = null;
    }
    this.link = link;
    this.tap = tap;
    this.watch(lost);
    return true;
  }

  follow(voice: MediaStreamTrack): boolean {
    try {
      return this.tap?.listen(voice) ?? false;
    } catch {
      return false;
    }
  }

  skip(): void {
    this.link?.skip();
  }

  stop(): void {
    this.attempt += 1;
    const link = this.link;
    const connecting = this.connecting;
    this.link = null;
    this.connecting = null;
    this.tap?.close();
    this.tap = null;
    link?.close();
    connecting?.close();
    this.speakerElement?.pause();
    if (this.speakerElement) this.speakerElement.srcObject = null;
    if (this.screenElement) this.screenElement.srcObject = null;
    if (this.watchdog !== null) window.clearInterval(this.watchdog);
    this.watchdog = null;
  }

  private linkTo(session: TeacherVideoSession): VideoLink {
    return "room" in session
      ? new RoomVideoLink(session.room, this.screen(), this.speaker())
      : new SimliVideoLink(session.sessionToken, this.screen(), this.speaker());
  }

  private watch(onGone: () => void): void {
    const screen = this.screen();
    let lastFrameAt = screen.currentTime;
    let frozenChecks = 0;
    this.watchdog = window.setInterval(() => {
      const stream = screen.srcObject instanceof MediaStream ? screen.srcObject : null;
      const receiving = stream?.getVideoTracks().some((track) => track.readyState === "live") ?? false;
      const watchable = !document.hidden && !screen.paused;
      frozenChecks = watchable && screen.currentTime === lastFrameAt ? frozenChecks + 1 : 0;
      lastFrameAt = screen.currentTime;
      if (!receiving || frozenChecks >= LIVE_TEACHER_VIDEO_FROZEN_CHECKS) onGone();
    }, LIVE_TEACHER_VIDEO_WATCH_MS);
  }

  private screen(): HTMLVideoElement {
    if (!this.screenElement) {
      this.screenElement = document.createElement("video");
      this.screenElement.muted = true;
      this.screenElement.playsInline = true;
      this.screenElement.autoplay = true;
      this.screenElement.className = SCREEN_CLASS;
    }
    return this.screenElement;
  }

  private backstage(): HTMLDivElement {
    if (!this.backstageElement) {
      this.backstageElement = document.createElement("div");
      this.backstageElement.className = BACKSTAGE_CLASS;
      this.backstageElement.setAttribute("aria-hidden", "true");
      document.body.appendChild(this.backstageElement);
    }
    return this.backstageElement;
  }

  private speaker(): HTMLAudioElement {
    if (!this.speakerElement) {
      this.speakerElement = new Audio();
      this.speakerElement.autoplay = true;
    }
    return this.speakerElement;
  }
}

export const teacherVideo = new TeacherVideo();

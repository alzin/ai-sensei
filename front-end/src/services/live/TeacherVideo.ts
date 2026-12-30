import type { SimliClient } from "simli-client";
import {
  LIVE_TEACHER_VIDEO_FACE_AFTER_MS,
  LIVE_TEACHER_VIDEO_FROZEN_CHECKS,
  LIVE_TEACHER_VIDEO_WATCH_MS
} from "@/lib/constants";
import { unlockAudioPlayback } from "@/services/speech/audioUnlock";
import { TeacherVoiceTap } from "./TeacherVoiceTap";

function release(client: SimliClient): void {
  void client.stop().catch(() => { });
  // simli-client opens an AudioContext per client and never closes it
  const leaked = (client as unknown as { audioContext?: AudioContext }).audioContext;
  void leaked?.close().catch(() => { });
}

const FACE_KEY = "teacherVideoFace";
const FACE_SIZE = 256;
const FACE_QUALITY = 0.72;
const SCREEN_CLASS = "h-full w-full object-cover";
const BACKSTAGE_CLASS = "pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0";

export class TeacherVideo {
  private screenElement: HTMLVideoElement | null = null;
  private speakerElement: HTMLAudioElement | null = null;
  private backstageElement: HTMLDivElement | null = null;
  private client: SimliClient | null = null;
  private connecting: SimliClient | null = null;
  private tap: TeacherVoiceTap | null = null;
  private watchdog: number | null = null;
  private faceTimer: number | null = null;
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
    return this.client !== null;
  }

  unlock(): void {
    const speaker = this.speaker();
    if (speaker.srcObject) {
      void speaker.play().catch(() => { });
      return;
    }
    unlockAudioPlayback(speaker);
  }

  rememberedFace(): string | null {
    try {
      return window.localStorage.getItem(FACE_KEY);
    } catch {
      return null;
    }
  }

  async start(sessionToken: string, onLost: () => void): Promise<boolean> {
    this.stop();
    const attempt = this.attempt;
    let client: SimliClient | null = null;
    let tap: TeacherVoiceTap | null = null;
    try {
      const { SimliClient: Client, LogLevel } = await import("simli-client");
      if (attempt !== this.attempt) return false;
      if (!this.screen().isConnected) this.sendBackstage();
      client = new Client(sessionToken, this.screen(), this.speaker(), null, LogLevel.ERROR);
      this.connecting = client;
      await client.start();
      if (attempt !== this.attempt) throw new Error("stopped while connecting");
      const started = client;
      tap = new TeacherVoiceTap((pcm) => started.sendAudioData(pcm));
      await tap.start();
    } catch {
      tap?.close();
      if (client) release(client);
      return false;
    } finally {
      if (this.connecting === client) this.connecting = null;
    }
    if (!client || !tap) return false;
    if (attempt !== this.attempt) {
      tap.close();
      release(client);
      return false;
    }
    const live = client;
    this.client = live;
    this.tap = tap;
    const lost = (): void => {
      if (this.client !== live) return;
      this.stop();
      onLost();
    };
    live.on("stop", lost);
    live.on("error", lost);
    this.watch(lost);
    this.faceTimer = window.setTimeout(() => this.rememberFace(), LIVE_TEACHER_VIDEO_FACE_AFTER_MS);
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
    this.client?.ClearBuffer();
  }

  stop(): void {
    this.attempt += 1;
    const client = this.client;
    const connecting = this.connecting;
    this.client = null;
    this.connecting = null;
    this.tap?.close();
    this.tap = null;
    if (client) release(client);
    if (connecting) release(connecting);
    this.speakerElement?.pause();
    if (this.speakerElement) this.speakerElement.srcObject = null;
    if (this.screenElement) this.screenElement.srcObject = null;
    if (this.watchdog !== null) window.clearInterval(this.watchdog);
    this.watchdog = null;
    if (this.faceTimer !== null) window.clearTimeout(this.faceTimer);
    this.faceTimer = null;
  }

  private rememberFace(): void {
    const screen = this.screen();
    const side = Math.min(screen.videoWidth, screen.videoHeight);
    if (side === 0) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = FACE_SIZE;
      canvas.height = FACE_SIZE;
      canvas
        .getContext("2d")
        ?.drawImage(
          screen,
          (screen.videoWidth - side) / 2,
          (screen.videoHeight - side) / 2,
          side,
          side,
          0,
          0,
          FACE_SIZE,
          FACE_SIZE
        );
      window.localStorage.setItem(FACE_KEY, canvas.toDataURL("image/jpeg", FACE_QUALITY));
    } catch {
      // storage is full or blocked: the next lesson starts without a remembered face
    }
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

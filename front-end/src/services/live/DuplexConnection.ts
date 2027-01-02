import {
  DUPLEX_CLOSE_GRACE_MS,
  DUPLEX_ICE_WAIT_MS,
  DUPLEX_LEARNER_QUIET_MS,
  DUPLEX_START_WAIT_MS,
  DUPLEX_TEACHER_QUIET_MS,
  LIVE_AUDIO_CONSTRAINTS,
  LIVE_RECONNECT_GRACE_MS
} from "@/lib/constants";
import { MicrophoneError, openMicrophone } from "@/services/voice/microphoneAccess";
import type { GainControlState, LiveCloseReason, LiveMicIssue } from "./LiveConnection";
import { LiveMicMeter } from "./LiveMicMeter";
import { LiveMicWatch, type MicSummary } from "./LiveMicWatch";

const EVENTS_CHANNEL = "oai-events";
const NOT_CONNECTED = "The live lesson could not connect.";

export type SdpExchange = (offerSdp: string) => Promise<string>;

export interface DuplexConnectionHandlers {
  onLearnerWords: (delta: string) => void;
  onTeacherWords: (delta: string) => void;
  onDelegation: (delegationId: string) => void;
  onUsage: (seconds: number) => void;
  onTeacherVoice: () => void;
  onMicIssue: (issue: LiveMicIssue) => void;
  onServerError: (code: string) => void;
  onClosed: (reason: LiveCloseReason) => void;
}

type ServerEvent = { type: string } & Record<string, unknown>;
type AppendKind = "thinking" | "commentary" | "instructions";

function iceGathered(peer: RTCPeerConnection): Promise<void> {
  if (peer.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(limit);
      peer.removeEventListener("icegatheringstatechange", changed);
      resolve();
    };
    const changed = () => {
      if (peer.iceGatheringState === "complete") done();
    };
    const limit = window.setTimeout(done, DUPLEX_ICE_WAIT_MS);
    peer.addEventListener("icegatheringstatechange", changed);
  });
}

export class DuplexConnection {
  private peer: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private microphone: MediaStream | null = null;
  private sender: RTCRtpSender | null = null;
  private meter: LiveMicMeter | null = null;
  private reconnectTimer: number | null = null;
  private learnerQuietTimer: number | null = null;
  private closed = false;
  private micEnabled = true;
  private restoringMic = false;
  private teacherHeardAt = 0;
  private voice: MediaStreamTrack | null = null;
  private sessionStarted: () => void = () => undefined;
  private readonly watch = new LiveMicWatch((finding) => this.handlers.onMicIssue(finding));

  constructor(
    private readonly output: HTMLAudioElement,
    private readonly handlers: DuplexConnectionHandlers
  ) { }

  async open(exchange: SdpExchange): Promise<void> {
    try {
      const peer = new RTCPeerConnection();
      this.peer = peer;
      peer.ontrack = (event) => this.playRemote(event.streams[0] ?? null);
      peer.onconnectionstatechange = () => this.connectionChanged(peer.connectionState);

      const microphone = await openMicrophone(LIVE_AUDIO_CONSTRAINTS);
      this.microphone = microphone;
      const track = microphone.getAudioTracks()[0];
      if (!track) throw new MicrophoneError("missing");
      const sender = peer.addTrack(track, microphone);
      this.sender = sender;
      this.watchTrack(track);

      const channel = peer.createDataChannel(EVENTS_CHANNEL);
      this.channel = channel;
      const started = new Promise<void>((resolve, reject) => {
        const late = window.setTimeout(() => reject(new Error(NOT_CONNECTED)), DUPLEX_START_WAIT_MS);
        this.sessionStarted = () => {
          window.clearTimeout(late);
          resolve();
        };
        channel.onerror = () => {
          window.clearTimeout(late);
          reject(new Error(NOT_CONNECTED));
        };
      });
      started.catch(() => undefined);
      channel.onmessage = (message) => this.receive(message.data);
      channel.onclose = () => this.lost("connection");

      await peer.setLocalDescription(await peer.createOffer());
      await iceGathered(peer);
      const offerSdp = peer.localDescription?.sdp;
      if (!offerSdp) throw new Error(NOT_CONNECTED);
      await peer.setRemoteDescription({ type: "answer", sdp: await exchange(offerSdp) });
      await started;
      this.meter = new LiveMicMeter(sender, (reading) => this.watch.read(reading, this.isListening()));
      this.meter.start();
    } catch (error) {
      this.close();
      throw error;
    }
  }

  think(content: string, delegationId: string | null = null): void {
    this.append("thinking", content, delegationId);
  }

  say(content: string, delegationId: string | null = null): void {
    this.append("commentary", content, delegationId);
  }

  instruct(content: string): void {
    this.append("instructions", content, null);
  }

  setMicEnabled(enabled: boolean): void {
    this.micEnabled = enabled;
    this.microphone?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  micSummary(): MicSummary {
    return this.watch.summary();
  }

  gainControl(): GainControlState {
    const setting = this.microphone?.getAudioTracks()[0]?.getSettings().autoGainControl;
    if (typeof setting !== "boolean") return "unknown";
    return setting ? "on" : "off";
  }

  teacherVoice(): MediaStreamTrack | null {
    return this.voice;
  }

  setOutputMuted(muted: boolean): void {
    this.output.muted = muted;
  }

  close(): void {
    if (this.closed) return;
    this.send({ type: "session.close" });
    this.closed = true;
    const channel = this.channel;
    const peer = this.peer;
    this.channel = null;
    this.peer = null;
    this.sender = null;
    this.meter?.stop();
    this.meter = null;
    this.clearReconnectTimer();
    this.clearLearnerQuietTimer();
    if (channel) {
      channel.onclose = null;
      channel.onmessage = null;
      channel.onerror = null;
    }
    if (peer) {
      peer.onconnectionstatechange = null;
      peer.ontrack = null;
    }
    window.setTimeout(() => {
      channel?.close();
      peer?.close();
    }, DUPLEX_CLOSE_GRACE_MS);
    this.releaseMicrophone();
    this.output.pause();
    this.output.srcObject = null;
    this.output.muted = false;
    this.voice = null;
  }

  private append(kind: AppendKind, content: string, delegationId: string | null): void {
    this.send({
      type: `session.${kind}.append`,
      event_id: crypto.randomUUID(),
      delegation_id: delegationId,
      content
    });
  }

  private lost(reason: LiveCloseReason): void {
    if (this.closed) return;
    this.close();
    this.handlers.onClosed(reason);
  }

  private connectionChanged(state: RTCPeerConnectionState): void {
    if (state === "failed" || state === "closed") {
      this.lost("connection");
      return;
    }
    if (state === "connected") {
      this.clearReconnectTimer();
      return;
    }
    if (state === "disconnected" && this.reconnectTimer === null) {
      this.reconnectTimer = window.setTimeout(() => this.lost("connection"), LIVE_RECONNECT_GRACE_MS);
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer === null) return;
    window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private clearLearnerQuietTimer(): void {
    if (this.learnerQuietTimer === null) return;
    window.clearTimeout(this.learnerQuietTimer);
    this.learnerQuietTimer = null;
  }

  private isListening(): boolean {
    if (!this.micEnabled) return false;
    if (performance.now() - this.teacherHeardAt < DUPLEX_TEACHER_QUIET_MS) return false;
    return !this.microphone?.getAudioTracks().some((track) => track.muted);
  }

  private watchTrack(track: MediaStreamTrack): void {
    track.onended = () => void this.restoreMicrophone();
    track.onmute = () => this.handlers.onMicIssue("muted");
    track.onunmute = () => this.handlers.onMicIssue("restored");
  }

  private releaseMicrophone(): void {
    this.microphone?.getTracks().forEach((track) => {
      track.onended = null;
      track.onmute = null;
      track.onunmute = null;
      track.stop();
    });
    this.microphone = null;
  }

  private async restoreMicrophone(): Promise<void> {
    if (this.closed || this.restoringMic) return;
    this.restoringMic = true;
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({ audio: LIVE_AUDIO_CONSTRAINTS });
      const track = fresh.getAudioTracks()[0];
      const sender = this.sender;
      if (this.closed || !track || !sender) {
        fresh.getTracks().forEach((unused) => unused.stop());
        return;
      }
      await sender.replaceTrack(track);
      if (this.closed) {
        fresh.getTracks().forEach((unused) => unused.stop());
        return;
      }
      this.releaseMicrophone();
      this.microphone = fresh;
      track.enabled = this.micEnabled;
      this.watchTrack(track);
      this.handlers.onMicIssue("restored");
    } catch {
      this.lost("microphone");
    } finally {
      this.restoringMic = false;
    }
  }

  private playRemote(stream: MediaStream | null): void {
    if (!stream || this.closed) return;
    this.output.removeAttribute("src");
    this.output.srcObject = stream;
    this.output.play().catch(() => { });
    this.voice = stream.getAudioTracks()[0] ?? null;
    if (this.voice) this.handlers.onTeacherVoice();
  }

  private send(event: Record<string, unknown>): void {
    if (this.channel?.readyState !== "open") return;
    this.channel.send(JSON.stringify(event));
  }

  private receive(raw: unknown): void {
    if (typeof raw !== "string") return;
    let event: ServerEvent;
    try {
      event = JSON.parse(raw) as ServerEvent;
    } catch {
      return;
    }
    this.dispatch(event);
  }

  private dispatch(event: ServerEvent): void {
    switch (event.type) {
      case "session.started":
        this.sessionStarted();
        return;
      case "session.input_transcript.delta":
        this.learnerHeard();
        this.handlers.onLearnerWords(text(event.delta));
        return;
      case "session.output_transcript.delta":
        this.teacherHeardAt = performance.now();
        this.handlers.onTeacherWords(text(event.delta));
        return;
      case "session.delegation.created":
        this.handlers.onDelegation(text(record(event.delegation).id));
        return;
      case "session.usage.updated":
        this.handlers.onUsage(seconds(record(event.usage).seconds));
        return;
      case "session.closed":
        this.handlers.onUsage(seconds(record(event.usage).seconds));
        this.lost("connection");
        return;
      case "error":
        this.handlers.onServerError(errorCode(event.error));
        return;
      default:
        return;
    }
  }

  private learnerHeard(): void {
    if (this.learnerQuietTimer === null) this.watch.serverSpeech(true);
    this.clearLearnerQuietTimer();
    this.learnerQuietTimer = window.setTimeout(() => {
      this.learnerQuietTimer = null;
      this.watch.serverSpeech(false);
      this.watch.turnHeard();
    }, DUPLEX_LEARNER_QUIET_MS);
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function errorCode(error: unknown): string {
  const body = record(error);
  return text(body.code) || text(body.type) || "unknown";
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function seconds(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

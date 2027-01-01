import { LIVE_AUDIO_CONSTRAINTS, LIVE_RECONNECT_GRACE_MS } from "@/lib/constants";
import type { LiveUsageReport } from "@/services/liveApi";
import { MicrophoneError, openMicrophone } from "@/services/voice/microphoneAccess";
import { LiveMicMeter } from "./LiveMicMeter";
import { LiveMicWatch, type MicFinding, type MicSummary } from "./LiveMicWatch";
import { LiveReplyWatch } from "./LiveReplyWatch";

const CALLS_URL = "https://api.openai.com/v1/realtime/calls";
const EVENTS_CHANNEL = "oai-events";

export interface LiveToolCall {
  callId: string;
  name: string;
  arguments: string;
}

const CALL_ID_RANDOM_LENGTH = 24;

export interface LiveTurn {
  status: string;
  spokenText: string;
  spokeAfterTools: boolean;
  toolCalls: LiveToolCall[];
  usage: LiveUsageReport | null;
}

export type LiveAudioState = "started" | "stopped" | "cleared";

export type LiveMicIssue = MicFinding | "muted" | "restored";

export type LiveCloseReason = "connection" | "microphone";

export type GainControlState = "on" | "off" | "unknown";

export interface LiveConnectionHandlers {
  onLearnerSpeaking: (speaking: boolean) => void;
  onLearnerTurn: (itemId: string) => void;
  onLearnerTranscript: (itemId: string, text: string) => void;
  onTeacherThinking: () => void;
  onTeacherWords: (delta: string) => void;
  onTeacherAudio: (state: LiveAudioState) => void;
  onTeacherVoice: () => void;
  onTeacherTurn: (turn: LiveTurn) => void;
  onReplyAskedAgain: (attempt: number, usage: LiveUsageReport | null) => void;
  onMicIssue: (issue: LiveMicIssue) => void;
  onServerError: (code: string) => void;
  onClosed: (reason: LiveCloseReason) => void;
}

type ServerEvent = { type: string } & Record<string, unknown>;

export class LiveConnection {
  private peer: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private microphone: MediaStream | null = null;
  private sender: RTCRtpSender | null = null;
  private meter: LiveMicMeter | null = null;
  private reconnectTimer: number | null = null;
  private closed = false;
  private micEnabled = true;
  private teacherAudible = false;
  private restoringMic = false;
  private voice: MediaStreamTrack | null = null;
  private readonly watch = new LiveMicWatch((finding) => this.handlers.onMicIssue(finding));
  private readonly replies = new LiveReplyWatch((event) => this.send(event));
  private spokenText = "";
  private spokeAfterTools = false;
  private toolCalls: LiveToolCall[] = [];

  constructor(
    private readonly output: HTMLAudioElement,
    private readonly handlers: LiveConnectionHandlers
  ) { }

  static isSupported(): boolean {
    return typeof window !== "undefined" && typeof window.RTCPeerConnection === "function";
  }

  async open(clientSecret: string): Promise<void> {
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
      channel.onmessage = (message) => this.receive(message.data);
      channel.onclose = () => this.lost("connection");
      const channelOpen = new Promise<void>((resolve, reject) => {
        channel.onopen = () => resolve();
        channel.onerror = () => reject(new Error("The live lesson could not connect."));
      });

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const answer = await fetch(CALLS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${clientSecret}`,
          "Content-Type": "application/sdp"
        },
        body: offer.sdp
      });
      if (!answer.ok) {
        throw new Error("The live lesson could not connect.");
      }
      await peer.setRemoteDescription({ type: "answer", sdp: await answer.text() });
      await channelOpen;
      this.meter = new LiveMicMeter(sender, (reading) =>
        this.watch.read(reading, this.isListening())
      );
      this.meter.start();
    } catch (error) {
      this.close();
      throw error;
    }
  }

  sendLearnerText(text: string, spokenOnly = false): void {
    this.addLearnerText(text);
    if (spokenOnly) this.requestSpeech();
    else this.requestResponse();
  }

  addLearnerText(text: string): void {
    this.send({
      type: "conversation.item.create",
      item: { type: "message", role: "user", content: [{ type: "input_text", text }] }
    });
  }

  addAnsweredToolCall(name: string, toolArguments: string, output: string): void {
    const callId = `call_${crypto.randomUUID().replaceAll("-", "").slice(0, CALL_ID_RANDOM_LENGTH)}`;
    this.send({
      type: "conversation.item.create",
      item: { type: "function_call", call_id: callId, name, arguments: toolArguments }
    });
    this.answerToolCall(callId, output);
  }

  answerToolCall(callId: string, output: string): void {
    this.send({
      type: "conversation.item.create",
      item: { type: "function_call_output", call_id: callId, output }
    });
  }

  requestResponse(): void {
    this.replies.forget();
    this.send({ type: "response.create" });
  }

  requestSpeech(): void {
    this.replies.ask({ tool_choice: "none" });
  }

  requestSpokenReply(instructions: string): void {
    this.replies.ask({ instructions, tool_choice: "none" });
  }

  interrupt(responseActive: boolean): void {
    this.replies.forget();
    if (responseActive) this.send({ type: "response.cancel" });
    this.send({ type: "output_audio_buffer.clear" });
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
    this.closed = true;
    const channel = this.channel;
    const peer = this.peer;
    this.channel = null;
    this.peer = null;
    this.sender = null;
    this.meter?.stop();
    this.meter = null;
    this.clearReconnectTimer();
    if (channel) {
      channel.onclose = null;
      channel.onmessage = null;
      channel.close();
    }
    if (peer) {
      peer.onconnectionstatechange = null;
      peer.ontrack = null;
      peer.close();
    }
    this.releaseMicrophone();
    this.output.pause();
    this.output.srcObject = null;
    this.output.muted = false;
    this.voice = null;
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

  private isListening(): boolean {
    if (!this.micEnabled || this.teacherAudible) return false;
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
      case "input_audio_buffer.speech_started":
        this.replies.forget();
        this.watch.serverSpeech(true);
        this.handlers.onLearnerSpeaking(true);
        return;
      case "input_audio_buffer.speech_stopped":
        this.watch.serverSpeech(false);
        this.handlers.onLearnerSpeaking(false);
        return;
      case "input_audio_buffer.committed":
        this.watch.turnHeard();
        this.handlers.onLearnerTurn(text(event.item_id));
        return;
      case "conversation.item.input_audio_transcription.completed":
        this.handlers.onLearnerTranscript(text(event.item_id), text(event.transcript));
        return;
      case "response.created":
        this.replies.created(record(event.response));
        this.spokenText = "";
        this.toolCalls = [];
        this.handlers.onTeacherThinking();
        return;
      case "response.output_item.added":
        this.replies.itemAdded(record(event.item), this.teacherAudible);
        return;
      case "response.output_audio_transcript.delta":
        if (this.replies.isFiller(text(event.item_id))) return;
        this.spokenText += text(event.delta);
        this.spokeAfterTools = true;
        if (!this.replies.isDropping()) this.handlers.onTeacherWords(text(event.delta));
        return;
      case "response.function_call_arguments.done":
        this.spokeAfterTools = false;
        this.toolCalls.push({
          callId: text(event.call_id),
          name: text(event.name),
          arguments: text(event.arguments)
        });
        return;
      case "output_audio_buffer.started":
        this.teacherAudible = true;
        if (this.replies.holdsAudioStart(text(event.response_id))) return;
        this.handlers.onTeacherAudio("started");
        return;
      case "output_audio_buffer.stopped":
        this.teacherAudible = false;
        if (this.replies.holdsAudioEnd(text(event.response_id))) return;
        this.handlers.onTeacherAudio("stopped");
        return;
      case "output_audio_buffer.cleared":
        this.teacherAudible = false;
        if (this.replies.holdsAudioEnd(text(event.response_id))) return;
        this.handlers.onTeacherAudio("cleared");
        return;
      case "error":
        if (this.replies.ownsError(errorCode(event.error))) return;
        this.handlers.onServerError(errorCode(event.error));
        return;
      case "response.done":
        this.finishReply(record(event.response));
        return;
      default:
        return;
    }
  }

  private finishReply(response: Record<string, unknown>): void {
    const end = this.replies.done(response);
    if (end.heldBack) this.handlers.onTeacherWords(this.spokenText);
    const turn = this.finishTurn(response);
    if (end.askedAgain > 0) this.handlers.onReplyAskedAgain(end.askedAgain, turn.usage);
    else this.handlers.onTeacherTurn(turn);
  }

  private finishTurn(response: unknown): LiveTurn {
    const body = record(response);
    const turn: LiveTurn = {
      status: text(body.status),
      spokenText: this.spokenText,
      spokeAfterTools: this.spokeAfterTools,
      toolCalls: this.toolCalls,
      usage: readUsage(body.usage)
    };
    this.spokenText = "";
    this.spokeAfterTools = false;
    this.toolCalls = [];
    return turn;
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

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function readUsage(value: unknown): LiveUsageReport | null {
  if (!value || typeof value !== "object") return null;
  const input = record(record(value).input_token_details);
  const cached = record(input.cached_tokens_details);
  const output = record(record(value).output_token_details);
  return {
    textInputTokens: count(input.text_tokens),
    cachedTextInputTokens: count(cached.text_tokens),
    textOutputTokens: count(output.text_tokens),
    audioInputTokens: count(input.audio_tokens),
    cachedAudioInputTokens: count(cached.audio_tokens),
    audioOutputTokens: count(output.audio_tokens)
  };
}

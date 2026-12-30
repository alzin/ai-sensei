import { VOICE_AUDIO_CONSTRAINTS } from "@/lib/constants";
import type { LiveUsageReport } from "@/services/liveApi";

const CALLS_URL = "https://api.openai.com/v1/realtime/calls";
const EVENTS_CHANNEL = "oai-events";

export interface LiveToolCall {
  callId: string;
  name: string;
  arguments: string;
}

export interface LiveTurn {
  status: string;
  spokenText: string;
  toolCalls: LiveToolCall[];
  usage: LiveUsageReport | null;
}

export type LiveAudioState = "started" | "stopped" | "cleared";

export interface LiveConnectionHandlers {
  onLearnerSpeaking: (speaking: boolean) => void;
  onLearnerTurn: (itemId: string) => void;
  onLearnerTranscript: (itemId: string, text: string) => void;
  onTeacherThinking: () => void;
  onTeacherWords: (delta: string) => void;
  onTeacherAudio: (state: LiveAudioState) => void;
  onTeacherTurn: (turn: LiveTurn) => void;
  onClosed: () => void;
}

type ServerEvent = { type: string } & Record<string, unknown>;

export class LiveConnection {
  private peer: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private microphone: MediaStream | null = null;
  private closed = false;
  private spokenText = "";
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
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "failed" || peer.connectionState === "closed") {
          this.lost();
        }
      };

      const microphone = await navigator.mediaDevices.getUserMedia({
        audio: VOICE_AUDIO_CONSTRAINTS
      });
      this.microphone = microphone;
      microphone.getTracks().forEach((track) => peer.addTrack(track, microphone));

      const channel = peer.createDataChannel(EVENTS_CHANNEL);
      this.channel = channel;
      channel.onmessage = (message) => this.receive(message.data);
      channel.onclose = () => this.lost();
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
    } catch (error) {
      this.close();
      throw error;
    }
  }

  sendLearnerText(text: string): void {
    this.send({
      type: "conversation.item.create",
      item: { type: "message", role: "user", content: [{ type: "input_text", text }] }
    });
    this.requestResponse();
  }

  answerToolCall(callId: string, output: string): void {
    this.send({
      type: "conversation.item.create",
      item: { type: "function_call_output", call_id: callId, output }
    });
  }

  requestResponse(): void {
    this.send({ type: "response.create" });
  }

  requestSpokenReply(instructions: string): void {
    this.send({ type: "response.create", response: { instructions, tool_choice: "none" } });
  }

  interrupt(responseActive: boolean): void {
    if (responseActive) this.send({ type: "response.cancel" });
    this.send({ type: "output_audio_buffer.clear" });
  }

  setMicEnabled(enabled: boolean): void {
    this.microphone?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    const channel = this.channel;
    const peer = this.peer;
    this.channel = null;
    this.peer = null;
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
    this.microphone?.getTracks().forEach((track) => track.stop());
    this.microphone = null;
    this.output.pause();
    this.output.srcObject = null;
  }

  private lost(): void {
    if (this.closed) return;
    this.close();
    this.handlers.onClosed();
  }

  private playRemote(stream: MediaStream | null): void {
    if (!stream || this.closed) return;
    this.output.removeAttribute("src");
    this.output.srcObject = stream;
    this.output.play().catch(() => { });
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
        this.handlers.onLearnerSpeaking(true);
        return;
      case "input_audio_buffer.speech_stopped":
        this.handlers.onLearnerSpeaking(false);
        return;
      case "input_audio_buffer.committed":
        this.handlers.onLearnerTurn(text(event.item_id));
        return;
      case "conversation.item.input_audio_transcription.completed":
        this.handlers.onLearnerTranscript(text(event.item_id), text(event.transcript));
        return;
      case "response.created":
        this.spokenText = "";
        this.toolCalls = [];
        this.handlers.onTeacherThinking();
        return;
      case "response.output_audio_transcript.delta":
        this.spokenText += text(event.delta);
        this.handlers.onTeacherWords(text(event.delta));
        return;
      case "response.function_call_arguments.done":
        this.toolCalls.push({
          callId: text(event.call_id),
          name: text(event.name),
          arguments: text(event.arguments)
        });
        return;
      case "output_audio_buffer.started":
        this.handlers.onTeacherAudio("started");
        return;
      case "output_audio_buffer.stopped":
        this.handlers.onTeacherAudio("stopped");
        return;
      case "output_audio_buffer.cleared":
        this.handlers.onTeacherAudio("cleared");
        return;
      case "response.done":
        this.handlers.onTeacherTurn(this.finishTurn(event.response));
        return;
      default:
        return;
    }
  }

  private finishTurn(response: unknown): LiveTurn {
    const body = record(response);
    const turn: LiveTurn = {
      status: text(body.status),
      spokenText: this.spokenText,
      toolCalls: this.toolCalls,
      usage: readUsage(body.usage)
    };
    this.spokenText = "";
    this.toolCalls = [];
    return turn;
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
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

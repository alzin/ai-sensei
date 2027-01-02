import type { RemoteTrack, Room } from "livekit-client";
import { LIVE_TEACHER_ROOM_DEAF_MS, LIVE_TEACHER_ROOM_LAG_MS } from "@/lib/constants";
import {
  endTeacherVideoRoom,
  endTeacherVideoRoomOnLeave,
  type TeacherVideoRoom
} from "@/services/liveApi";
import { AvatarVoice, type VoiceStream } from "./AvatarVoice";
import { ReplySplitter } from "./ReplySplitter";
import { TEACHER_VOICE_SAMPLE_RATE } from "./TeacherVoiceTap";
import type { VideoLink } from "./VideoLink";

const VOICE_TOPIC = "lk.audio_stream";
const CLEAR_METHOD = "lk.clear_buffer";
const PLAYED_METHOD = "lk.playback_finished";

export class RoomVideoLink implements VideoLink {
  readonly chunkSamples = 1600;
  readonly lagMs = LIVE_TEACHER_ROOM_LAG_MS;
  private room: Room | null = null;
  private closed = false;
  private deafUntil = 0;
  private hush: number | null = null;
  private readonly voice = new AvatarVoice({
    openStream: () => this.openStream(),
    clear: () => this.clearAvatar()
  });
  private readonly replies = new ReplySplitter(this.voice);

  constructor(
    private readonly place: TeacherVideoRoom,
    private readonly screen: HTMLVideoElement,
    private readonly speaker: HTMLAudioElement
  ) {
    window.addEventListener("pagehide", this.leavePage);
  }

  async open(onLost: () => void): Promise<void> {
    const { Room: LiveRoom, RoomEvent } = await import("livekit-client");
    if (this.closed) throw new Error("closed while connecting");
    const room = new LiveRoom();
    this.room = room;
    room.registerRpcMethod(PLAYED_METHOD, async () => "");
    const inView = new Promise<void>((resolve, reject) => {
      room.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => {
        if (participant.identity !== this.place.avatarIdentity) return;
        if (this.show(track)) resolve();
      });
      room.once(RoomEvent.Disconnected, () => reject(new Error("left the room")));
    });
    await Promise.all([room.connect(this.place.url, this.place.token), inView]);
    room.on(RoomEvent.Disconnected, onLost);
    room.on(RoomEvent.ParticipantDisconnected, (participant) => {
      if (participant.identity === this.place.avatarIdentity) onLost();
    });
  }

  send(pcm: Uint8Array): void {
    if (performance.now() >= this.deafUntil) this.replies.hear(pcm);
  }

  skip(): void {
    this.deafUntil = performance.now() + LIVE_TEACHER_ROOM_DEAF_MS;
    this.hushSpeaker();
    this.replies.reset();
    this.voice.skip();
  }

  close(): void {
    if (this.leaveRoom()) void endTeacherVideoRoom(this.place);
  }

  private readonly leavePage = (): void => {
    if (this.leaveRoom()) endTeacherVideoRoomOnLeave(this.place);
  };

  private leaveRoom(): boolean {
    if (this.closed) return false;
    this.closed = true;
    window.removeEventListener("pagehide", this.leavePage);
    this.unhushSpeaker();
    const room = this.room;
    this.room = null;
    void room?.disconnect().catch(() => { });
    return true;
  }

  private hushSpeaker(): void {
    this.unhushSpeaker();
    this.speaker.muted = true;
    this.hush = window.setTimeout(() => this.unhushSpeaker(), LIVE_TEACHER_ROOM_LAG_MS);
  }

  private unhushSpeaker(): void {
    if (this.hush !== null) window.clearTimeout(this.hush);
    this.hush = null;
    this.speaker.muted = false;
  }

  private show(track: RemoteTrack): boolean {
    const isPicture = track.kind === "video";
    track.attach(isPicture ? this.screen : this.speaker);
    return isPicture;
  }

  private openStream(): Promise<VoiceStream> {
    if (!this.room) return Promise.reject(new Error("the room is closed"));
    return this.room.localParticipant.streamBytes({
      topic: VOICE_TOPIC,
      destinationIdentities: [this.place.avatarIdentity],
      attributes: { sample_rate: String(TEACHER_VOICE_SAMPLE_RATE), num_channels: "1" }
    });
  }

  private clearAvatar(): Promise<unknown> {
    if (!this.room) return Promise.resolve();
    return this.room.localParticipant.performRpc({
      destinationIdentity: this.place.avatarIdentity,
      method: CLEAR_METHOD,
      payload: ""
    });
  }
}

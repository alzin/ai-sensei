export type AvatarLook = "simli" | "higgs";

export const VIDEO_TEACHERS = ["video", "claire", "james"] as const;
export type VideoTeacher = (typeof VIDEO_TEACHERS)[number];

export function isVideoTeacher(teacher: unknown): teacher is VideoTeacher {
  return VIDEO_TEACHERS.some((known) => known === teacher);
}

export interface AvatarRoom {
  readonly sessionId: string;
  readonly url: string;
  readonly token: string;
  readonly avatarIdentity: string;
}

export type AvatarSession = { readonly sessionToken: string } | { readonly room: AvatarRoom };

export interface AvatarSessionService {
  readonly enabled: boolean;
  createSession(teacher: VideoTeacher, longestSeconds?: number): Promise<AvatarSession>;
  endSession?(sessionId: string): Promise<void>;
}

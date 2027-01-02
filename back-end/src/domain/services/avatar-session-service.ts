export type AvatarLook = "simli" | "higgs";

export interface AvatarRoom {
  readonly sessionId: string;
  readonly url: string;
  readonly token: string;
  readonly avatarIdentity: string;
}

export type AvatarSession = { readonly sessionToken: string } | { readonly room: AvatarRoom };

export interface AvatarSessionService {
  readonly enabled: boolean;
  createSession(): Promise<AvatarSession>;
  endSession?(sessionId: string): Promise<void>;
}

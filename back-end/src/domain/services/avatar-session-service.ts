export interface AvatarSession {
  readonly sessionToken: string;
}

export interface AvatarSessionService {
  readonly enabled: boolean;
  createSession(): Promise<AvatarSession>;
}

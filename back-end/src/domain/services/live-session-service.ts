export interface LiveSessionRequest {
  readonly instructions: string;
  readonly voice: string;
  readonly language: string;
}

export interface LiveSessionCredentials {
  readonly clientSecret: string;
  readonly expiresAt: number;
  readonly model: string;
}

export interface LiveCallAnswer {
  readonly callId: string;
  readonly answerSdp: string;
  readonly model: string;
}

export interface LiveSessionService {
  readonly enabled: boolean;
  readonly model: string;
  createSession(request: LiveSessionRequest): Promise<LiveSessionCredentials>;
  answerCall(request: LiveSessionRequest, offerSdp: string): Promise<LiveCallAnswer>;
}

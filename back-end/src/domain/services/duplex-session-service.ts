export interface DuplexSessionRequest {
  readonly instructions: string;
  readonly openingLine: string;
  readonly voice: string;
  readonly offerSdp: string;
}

export interface DuplexSessionAnswer {
  readonly sessionId: string;
  readonly answerSdp: string;
  readonly model: string;
}

export interface DuplexSessionService {
  readonly enabled: boolean;
  readonly model: string;
  connect(request: DuplexSessionRequest): Promise<DuplexSessionAnswer>;
}

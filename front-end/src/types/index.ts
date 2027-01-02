export interface BookUpload {
  title: string;
  percent: number;
}

export type SpeechLanguage = "ja" | "en" | "ar" | "";
export type MicPermission = "unknown" | PermissionState;
export type MicProblem = "missing" | "unavailable" | "stopped";
export type MessageRole = "user" | "assistant";
export type CaptionSpeaker = "teacher" | "user";
export type TeacherLook = "classic" | "human";
export type VideoTeacher = "video" | "claire" | "james";
export type LessonTeacher = TeacherLook | VideoTeacher;
export type LessonMode = "classic" | "live" | "duplex";
export type VideoTeacherLook = "simli" | "higgs";

export type TeacherVideoStatus = "off" | "starting" | "on";
export type AvatarState = "idle" | "idle-call" | "listening" | "thinking" | "speaking";

export interface StarterCard {
  slug: string;
  cover: string | null;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  pageCount: number;
  mimeType: string;
  fileName?: string;
  fileType?: "pdf";
  fileSize?: number;
  status?: "ready" | "failed";
  updatedAt?: string;
  createdAt?: string;
  starter?: StarterCard;
}

export type DocumentSummary = DocumentRecord;

export interface LoadedDocument {
  document: DocumentRecord;
  fileUrl: string | null;
  fileUrlExpiresAt: string | null;
}

export interface CitationBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DocumentCitation {
  pageNumber: number;
  start: number;
  end: number;
  quote: string;
  boxes?: CitationBox[];
}

export interface DocumentReference {
  pageNumber: number;
  citations: DocumentCitation[];
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  hidden?: boolean;
  reference?: DocumentReference | null;
}

export interface ChatHistoryMessage {
  role: MessageRole;
  content: string;
}

export interface ChatPayload {
  documentId: string;
  message: string;
  language: SpeechLanguage;
  messages: ChatHistoryMessage[];
  selectedPages: number[];
  teacherAsks: boolean;
  teacher: TeacherLook;
}

export type StreamEvent =
  | { event: "meta"; data: { reference: DocumentReference | null } }
  | { event: "delta"; data: { text: string } }
  | { event: "question"; data: { text: string } }
  | { event: "end-session"; data: Record<string, never> }
  | { event: "speech-start"; data: { id: number; text: string; markers: number[] } }
  | { event: "speech-chunk"; data: { id: number; audio: string } }
  | { event: "speech-end"; data: { id: number } }
  | { event: "done"; data: Record<string, unknown> }
  | { event: "error"; data: { error: string } };

export type PageExtractionStreamEvent =
  | {
    event: "progress";
    data: {
      pageCount: number;
      extracted: number[];
      failed: number[];
      extracting?: number[];
      done: boolean;
    };
  }
  | { event: "page-start"; data: { page: number } }
  | { event: "page-ready"; data: { page: number } }
  | { event: "page-failed"; data: { page: number } }
  | { event: "done"; data: Record<string, never> }
  | { event: "ping"; data: Record<string, never> }
  | { event: "error"; data: { error: string } };

export interface ExtractionState {
  status: "connecting" | "extracting" | "done" | "error";
  pageCount: number;
  extractedPages: number[];
  failedPages: number[];
  currentPage: number | null;
  currentPages: number[];
  done: boolean;
}

export interface SegmentedText {
  words: string[];
  offsets: number[];

  styles: number[];

  clean: string;
  spaced: boolean;
  rtl: boolean;
}

export interface SpeechCaption {
  speaker: CaptionSpeaker;
  words: string[];

  styles: number[];
  spoken: number;
  spaced: boolean;
  rtl: boolean;
}

export interface SpokenUtterance {
  text: string;
  clip: Blob | null;
}

export interface SpeechSession {
  push: (utterance: SpokenUtterance, onPlaybackStart?: (durationMs: number) => void) => void;
  finished: () => Promise<void>;
}

export interface CallStatus {
  isSpeaking: boolean;
  isListening: boolean;
  isStreaming: boolean;
  isTranscribing: boolean;
  isPaused: boolean;
  callMode: boolean;
  isPreparing?: boolean;
  hearingTrouble?: boolean;
}

export interface VoiceRecorderState {
  isListening: boolean;
  isUserSpeaking: boolean;
  isTranscribing: boolean;
  isSupported: boolean;
  permission: MicPermission;
}

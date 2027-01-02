import type { LessonMode, MicProblem, SpeechLanguage, TeacherLook, TeacherVideoStatus } from "@/types";

export interface UiSlice {
  error: string | null;
  micProblem: MicProblem | null;
  speechLanguage: SpeechLanguage;
  showTranscript: boolean;
  showCaption: boolean;
  teacherLook: TeacherLook;
  teacherOnVideo: boolean;
  videoTeacherAvailable: boolean;
  teacherVideo: TeacherVideoStatus;
  lessonMode: LessonMode;
  liveAvailable: boolean;
  liveOnly: boolean;
  liveConfigKnown: boolean;
  duplexAvailable: boolean;
  brainModels: string[];
  brainModel: string;
  pendingQuestion: string | null;
  setError: (error: string | null) => void;
  setMicProblem: (problem: MicProblem | null) => void;
  setPendingQuestion: (question: string | null) => void;
  dismissQuestion: () => void;
  toggleTranscript: () => void;
  setTranscript: (open: boolean) => void;
  toggleCaption: () => void;
  setTeacherLook: (look: TeacherLook, onVideo?: boolean) => void;
  setLessonMode: (mode: LessonMode) => void;
  setBrainModel: (model: string) => void;
  loadLiveAvailability: () => Promise<void>;
  setSpeechLanguage: (speechLanguage: SpeechLanguage) => void;
}

export interface CallSlice {
  callMode: boolean;
  liveCall: boolean;
  duplexCall: boolean;
  hasIntroduced: boolean;
  selectedPages: number[];
  pageDialogOpen: boolean;
  pageDialogDraft: number[] | null;
  preparingPages: boolean;
  prepareError: string | null;
  teacherAsks: boolean;
  silentRounds: number;
  awaitingPresence: boolean;
  toggleTeacherAsks: () => void;
  handleVoiceTranscript: (transcript: string, asksForHelp?: boolean) => void;
  maybeContinueCall: () => void;
  handleMicToggle: () => void;
  endCall: () => void;
  handleCallToggle: () => Promise<void>;
  openPageDialog: () => void;
  openPageDialogFor: (pages: number[]) => void;
  closePageDialog: () => void;
  warmTeacherVideoForDialog: () => void;
  submitPageSelection: (pages: number[]) => Promise<void>;
  retryPreparePages: () => Promise<void>;
  cancelPreparePages: () => void;
}

export interface DocumentSessionSlice {
  clearChat: () => void;
  handleUpload: (file: File | null) => Promise<string | null>;
  handleSwitchDocument: (documentId: string) => Promise<void>;
  closeDocument: () => void;
}

export type SessionStore = UiSlice & CallSlice & DocumentSessionSlice;

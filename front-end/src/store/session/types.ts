import type { LessonMode, MicProblem, SpeechLanguage, TeacherLook, TeacherVideoStatus, VideoTeacher, VideoTeacherLook } from "@/types";
import type { LessonRoute } from "@/lib/lessonRoute";

export interface UiSlice {
  error: string | null;
  micProblem: MicProblem | null;
  speechLanguage: SpeechLanguage;
  showTranscript: boolean;
  showCaption: boolean;
  teacherLook: TeacherLook;
  teacherOnVideo: boolean;
  videoTeacherAvailable: boolean;
  videoTeacherLook: VideoTeacherLook;
  videoTeacher: VideoTeacher;
  teacherSmall: boolean;
  setTeacherSmall: (small: boolean) => void;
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
  setTeacherLook: (look: TeacherLook) => void;
  pickVideoTeacher: (teacher: VideoTeacher) => void;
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
  lessonRoute: LessonRoute | null;
  lessonBookmarks: Record<string, number>;
  pageDialogOpen: boolean;
  pageDialogDraft: number[] | null;
  preparingPages: boolean;
  prepareError: string | null;
  teacherAsks: boolean;
  silentRounds: number;
  awaitingPresence: boolean;
  handleVoiceTranscript: (transcript: string, asksForHelp?: boolean) => boolean;
  maybeContinueCall: () => void;
  handleMicToggle: () => void;
  endCall: () => void;
  handleCallToggle: () => Promise<void>;
  openPageDialogFor: (pages: number[]) => void;
  closePageDialog: () => void;
  warmTeacherVideoForDialog: () => void;
  submitPageSelection: (pages: number[], route?: LessonRoute) => Promise<void>;
  showLessonPart: (pages: number[], route: LessonRoute | null) => void;
  bookmarkLesson: (page: number) => void;
  retryPreparePages: () => Promise<void>;
  cancelPreparePages: () => void;
}

export interface DocumentSessionSlice {
  handleUpload: (file: File | null) => Promise<string | null>;
  handleSwitchDocument: (documentId: string) => Promise<void>;
  closeDocument: () => void;
}

export type SessionStore = UiSlice & CallSlice & DocumentSessionSlice;

import { useTranslation } from "react-i18next";
import type { LessonRoute } from "@/lib/lessonRoute";
import { LESSON_TEXT_OFFERED } from "@/lib/lessonText";
import type { ChatMessage, ExtractionState, SpeechCaption } from "@/types";
import { SessionControlBar } from "@/components/workspace/controls/SessionControlBar";
import { FloatingTutor } from "./FloatingTutor";
import { MicPermissionDialog } from "./MicPermissionDialog";
import { MicProblemCard } from "./MicProblemCard";
import { PagePreparingDialog } from "./PagePreparingDialog";
import { PageSelectionDialog } from "./PageSelectionDialog";
import { TranscriptDrawer } from "./TranscriptDrawer";
import { TutorRestingState } from "./TutorRestingState";
import { CaptionStrip } from "./TeacherPanel/CaptionStrip";
import { QuickReplies } from "./QuickReplies";
import { MicStatusBanner } from "./TeacherPanel/MicStatusBanner";
import { deriveOrbState } from "./TeacherPanel/status";
import { useMicDialog } from "@/hooks/teacher/useMicDialog";
import { useThinkingCue } from "@/hooks/teacher/useThinkingCue";
import { useSpeechStore } from "@/store/speechStore";
import { useVoiceStore } from "@/store/voiceStore";

const hearingNote =
  "pointer-events-none max-w-[min(440px,100%)] rounded-xl bg-[oklch(0.2_0.02_277/0.82)] px-3 py-1.5 text-center text-[0.8rem] font-semibold leading-snug text-white backdrop-blur-sm";

interface CallOverlayProps {
  messages: ChatMessage[];
  caption: SpeechCaption | null;
  isStreaming: boolean;
  isSpeaking: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  micSupported: boolean;
  micBlocked: boolean;
  callMode: boolean;
  error: string | null;
  pageCount: number;
  selectedPages: number[];
  pageDialogOpen: boolean;
  extraction?: ExtractionState;
  showTranscript: boolean;
  showCaption: boolean;
  onToggleTranscript: () => void;
  onClosePageDialog: () => void;
  onSubmitPageSelection: (pages: number[], route?: LessonRoute) => void;
}

export function CallOverlay({
  messages,
  caption,
  isStreaming,
  isSpeaking,
  isListening,
  isTranscribing,
  micSupported,
  micBlocked,
  callMode,
  error,
  pageCount,
  selectedPages,
  pageDialogOpen,
  extraction,
  showTranscript,
  showCaption,
  onToggleTranscript,
  onClosePageDialog,
  onSubmitPageSelection
}: CallOverlayProps) {
  const { t } = useTranslation();
  const micDialog = useMicDialog(micBlocked);
  const isPaused = useSpeechStore((s) => s.agentPaused);
  const isPreparing = useSpeechStore((s) => s.speechPending);
  const hearingTrouble = useVoiceStore((s) => s.hearingTrouble);

  const status = {
    isStreaming,
    isSpeaking,
    isListening,
    isTranscribing,
    isPaused,
    callMode,
    isPreparing
  };
  const orbState = deriveOrbState(status);
  const isThinking = useThinkingCue(status);
  const paused = callMode && isPaused;
  const cannotHear = callMode && isListening && hearingTrouble && !isPaused;

  return (
    <>
      <FloatingTutor state={orbState} thinking={isThinking} paused={paused} />

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        {error ? <TutorRestingState variant="overlay" /> : null}

        <MicProblemCard variant="overlay" />

        {(!micSupported || micBlocked) ? (
          <div className="pointer-events-auto">
            <MicStatusBanner
              micSupported={micSupported}
              micBlocked={micBlocked}
              onOpenHelp={() => micDialog.setOpen(true)}
            />
          </div>
        ) : null}

        {cannotHear ? (
          <p className={hearingNote} role="status" aria-live="polite">
            {t("teacher.status.cantHear")}
          </p>
        ) : null}

        {showCaption && caption ? (
          <div className="flex w-full justify-center">
            <CaptionStrip caption={caption} />
          </div>
        ) : null}

        <QuickReplies />

        <SessionControlBar />
      </div>

      {LESSON_TEXT_OFFERED ? (
        <TranscriptDrawer
          open={showTranscript}
          messages={messages}
          onClose={onToggleTranscript}
        />
      ) : null}

      <MicPermissionDialog open={micDialog.open} onClose={() => micDialog.setOpen(false)} />

      <PagePreparingDialog />

      {pageDialogOpen ? (
        <PageSelectionDialog
          pageCount={pageCount}
          selectedPages={selectedPages}
          callMode={callMode}
          extraction={extraction}
          onConfirm={onSubmitPageSelection}
          onCancel={onClosePageDialog}
        />
      ) : null}
    </>
  );
}

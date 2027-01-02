import { useTranslation } from "react-i18next";
import { MinutesNotice } from "@/components/minutes/MinutesNotice";
import { DocumentBoard } from "../DocumentBoard";
import { DocumentLoadingOverlay } from "../DocumentLoadingOverlay";
import { CallOverlay } from "../teacher/CallOverlay";
import { QuestionPopup } from "../teacher/QuestionPopup";
import { BackButton } from "./BackButton";
import { useWorkspaceState } from "@/hooks/workspace/useWorkspaceState";
import { useSpacebarPause } from "@/hooks/workspace/useSpacebarPause";
import { useLiveAvailability } from "@/hooks/teacher/useLiveAvailability";
import { useTeacherBeside } from "@/hooks/teacher/useTeacherBeside";
import { cx } from "@/lib/uiClasses";
import { lessonBeside, roomBeside } from "@/styles/components/workspace/teacher/besideTutor";

export function TeachingWorkspace() {
  const { t } = useTranslation();
  const vm = useWorkspaceState();
  const { loadedDocument, session } = vm;

  useSpacebarPause();
  useLiveAvailability();
  const beside = useTeacherBeside();

  if (!loadedDocument) return null;

  return (
    <main
      dir="ltr"
      className={cx("relative min-h-0 flex-1 overflow-hidden bg-panel", beside && roomBeside)}
      data-workspace
    >
      <section
        className={cx("relative h-full overflow-hidden", beside && lessonBeside)}
        aria-label={t("workspace.documentBoard")}
      >
        <BackButton onBack={vm.handleBack} />
        <DocumentBoard
          fileUrl={loadedDocument.fileUrl}
          mimeType={loadedDocument.document.mimeType}
          activePage={vm.activePage}
          highlight={vm.highlight}
          activeCitationKey={vm.activeCitationKey}
          onReady={vm.handleBoardReady}
          onProgress={vm.handleLoadProgress}
        />
        <QuestionPopup
          question={vm.pendingQuestion}
          isListening={vm.isListening}
          isTranscribing={vm.isTranscribing}
          onDismiss={session.dismissQuestion}
        />
      </section>

      <CallOverlay
        messages={vm.messages}
        caption={vm.caption}
        isStreaming={vm.isStreaming}
        isSpeaking={vm.isSpeaking}
        isListening={vm.isListening}
        isTranscribing={vm.isTranscribing}
        micSupported={vm.micSupported}
        micBlocked={vm.micBlocked}
        callMode={vm.callMode}
        error={vm.error}
        pageCount={vm.pageCount}
        selectedPages={vm.selectedPages}
        pageDialogOpen={vm.pageDialogOpen}
        extraction={vm.extraction}
        showTranscript={vm.showTranscript}
        showCaption={vm.showCaption}
        onToggleTranscript={session.toggleTranscript}
        onClosePageDialog={session.closePageDialog}
        onSubmitPageSelection={session.submitPageSelection}
      />

      <MinutesNotice />

      {vm.showLoadingCover ? (
        <div className="absolute inset-0 z-60 bg-paper">
          <DocumentLoadingOverlay progress={vm.loadProgress} />
        </div>
      ) : null}
    </main>
  );
}

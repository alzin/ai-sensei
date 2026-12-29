import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { VoiceGuideBubble } from "@/components/guide/VoiceGuideBubble";
import { useDocumentStore } from "@/store/documentStore";
import { useSessionStore } from "@/store/sessionStore";
import { paths } from "@/routes/paths";
import { parseLibraryCommand, toGuideLanguage } from "@/voice-guide/commands";
import { useGuideStep } from "@/voice-guide/useGuideStep";
import { UploadPanel } from "./UploadPanel";

export function UploadView() {
  const uploadError = useDocumentStore((s) => s.uploadError);
  const uploadState = useDocumentStore((s) => s.uploadState);
  const uploadProgress = useDocumentStore((s) => s.uploadProgress);
  const uploadPhase = useDocumentStore((s) => s.uploadPhase);
  const library = useDocumentStore((s) => s.library);
  const libraryLoading = useDocumentStore((s) => s.libraryLoading);
  const deletingId = useDocumentStore((s) => s.deletingId);

  const navigate = useNavigate();
  const session = useSessionStore.getState();
  const documentStore = useDocumentStore.getState();

  const handleSelect = (documentId: string) => navigate(paths.document(documentId));
  const handleReject = (message: string) => documentStore.setUploadError(message);
  const handleUpload = async (file: File | null) => {
    const documentId = await session.handleUpload(file);
    if (documentId) {
      navigate(paths.document(documentId));
    }
  };

  // The voice guide: the teacher greets the learner and can open a document
  // by voice. Choosing a file stays a tap, because a browser opens its file
  // window only from a real tap.
  const { i18n } = useTranslation();
  const guideLanguage = toGuideLanguage(i18n.resolvedLanguage ?? i18n.language);
  useGuideStep({
    active: uploadState !== "processing" && !libraryLoading,
    line: library.length > 0 ? "libraryReturning" : "libraryEmpty",
    onHeard: (transcripts) => {
      const command = parseLibraryCommand(transcripts, guideLanguage, library);
      if (!command) return null;
      if (command.kind === "upload") return { say: "tapUpload" };
      const stamp = (doc: (typeof library)[number]) => doc.updatedAt ?? doc.createdAt ?? "";
      const latest = [...library].sort((a, b) => stamp(b).localeCompare(stamp(a)))[0];
      const documentId = command.kind === "open" ? command.documentId : latest?.id;
      if (!documentId) return { say: "tapUpload" };
      return { then: () => handleSelect(documentId) };
    }
  });

  return (
    <main
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden bg-paper p-[clamp(14px,2vw,26px)] pb-[calc(clamp(14px,2vw,26px)+8px)]"
    >
      <VoiceGuideBubble className="mx-auto w-full max-w-[780px] flex-none" />
      <UploadPanel
        uploadState={uploadState}
        uploadProgress={uploadProgress}
        uploadPhase={uploadPhase}
        error={uploadError}
        library={library}
        libraryLoading={libraryLoading}
        deletingId={deletingId}
        onFile={handleUpload}
        onReject={handleReject}
        onSelect={handleSelect}
        onDelete={documentStore.deleteDocument}
      />
    </main>
  );
}

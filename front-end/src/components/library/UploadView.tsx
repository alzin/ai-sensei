import { useNavigate } from "react-router-dom";
import { useDocumentStore } from "@/store/documentStore";
import { useSessionStore } from "@/store/sessionStore";
import { paths } from "@/routes/paths";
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

  return (
    <main
      className="flex min-h-0 min-w-0 flex-1 overflow-hidden bg-paper p-[clamp(14px,2vw,26px)] pb-[calc(clamp(14px,2vw,26px)+8px)]"
    >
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

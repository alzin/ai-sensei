import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { enterFullscreen, leaveFullscreen } from "@/lib/fullscreen";
import { LESSON_TEXT_OFFERED } from "@/lib/lessonText";
import { paths } from "@/routes/paths";
import { useChatStore } from "@/store/chatStore";
import { useDocumentStore } from "@/store/documentStore";
import { startExtractionWatch, stopExtractionWatch } from "@/store/extractionStreamRunner";
import { useGuideStore } from "@/store/guideStore";
import { useSessionStore } from "@/store/sessionStore";
import { useSpeechStore } from "@/store/speechStore";
import { useVoiceStore } from "@/store/voiceStore";
import type { PdfLoadProgress } from "@/hooks/pdf-viewer/usePdfDocument";

export const DESKTOP_QUERY = "(min-width: 920px)";

export function useWorkspaceState() {
  const callMode = useSessionStore((s) => s.callMode);
  const error = useSessionStore((s) => s.error);
  const selectedPages = useSessionStore((s) => s.selectedPages);
  const pageDialogOpen = useSessionStore((s) => s.pageDialogOpen);
  const showTranscript = useSessionStore((s) => LESSON_TEXT_OFFERED && s.showTranscript);
  const showCaption = useSessionStore((s) => LESSON_TEXT_OFFERED && s.showCaption);
  const pendingQuestion = useSessionStore((s) => s.pendingQuestion);

  const loadedDocument = useDocumentStore((s) => s.loadedDocument);
  const openingDocument = useDocumentStore((s) => s.openingDocument);
  const activePage = useDocumentStore((s) => s.activePage);
  const highlight = useDocumentStore((s) => s.highlight);
  const activeCitationKey = useDocumentStore((s) => s.activeCitationKey);

  const messages = useChatStore((s) => s.messages);
  const isStreaming = useChatStore((s) => s.isStreaming);

  const caption = useSpeechStore((s) => s.caption);
  const isSpeaking = useSpeechStore((s) => s.isSpeaking);

  const isListening = useVoiceStore((s) => s.isListening);
  const isTranscribing = useVoiceStore((s) => s.isTranscribing);
  const micSupported = useVoiceStore((s) => s.isSupported);
  const micPermission = useVoiceStore((s) => s.permission);

  const navigate = useNavigate();

  useEffect(() => {
    enterFullscreen();
    return leaveFullscreen;
  }, []);

  const documentId = loadedDocument?.document.id;
  const extraction = useDocumentStore((s) => documentId ? s.extraction[documentId] : undefined);
  const extractionDone = extraction?.done ?? false;

  useEffect(() => {
    if (!documentId || extractionDone) return;
    startExtractionWatch(documentId);
    return () => stopExtractionWatch(documentId);
  }, [documentId, extractionDone]);

  useEffect(() => {
    if (!documentId) return;
    const session = useSessionStore.getState();
    if (session.openAskedStart(documentId) || !useGuideStore.getState().enabled) return;
    if (session.callMode || session.pageDialogOpen) return;
    void session.handleCallToggle();
  }, [documentId]);

  const [boardReady, setBoardReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState<PdfLoadProgress | null>(null);
  useEffect(() => {
    setBoardReady(false);
    setLoadProgress(null);
  }, [documentId]);
  const handleBoardReady = useCallback(() => setBoardReady(true), []);
  const handleLoadProgress = useCallback(
    (progress: PdfLoadProgress) => setLoadProgress(progress),
    []
  );

  const session = useSessionStore.getState();
  const documentStore = useDocumentStore.getState();

  const handleBack = useCallback(() => {
    session.closeDocument();
    navigate(paths.library);
  }, [session, navigate]);

  return {
    callMode,
    error,
    selectedPages,
    pageDialogOpen,
    showTranscript,
    showCaption,
    pendingQuestion,
    loadedDocument,
    activePage,
    highlight,
    activeCitationKey,
    messages,
    isStreaming,
    caption,
    isSpeaking,
    isListening,
    isTranscribing,
    micSupported,
    micBlocked: micPermission === "denied",
    showLoadingCover: !boardReady || openingDocument,
    loadProgress: openingDocument ? null : loadProgress,
    pageCount: loadedDocument?.document.pageCount ?? 0,
    extraction,
    handleBack,
    handleBoardReady,
    handleLoadProgress,
    session,
    documentStore
  };
}

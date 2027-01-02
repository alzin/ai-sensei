import { offeredBrain } from "@/lib/lessonBrain";
import { resolveLiveHighlight } from "@/services/liveApi";
import type { MicFailure } from "@/services/voice/microphoneAccess";
import type { ChatMessage, MicProblem } from "@/types";
import { useChatStore } from "./chatStore";
import { useDocumentStore } from "./documentStore";
import { useSessionStore } from "./sessionStore";
import { useVoiceStore } from "./voiceStore";

export const DISCONNECTED_MESSAGE = "The live lesson was disconnected. Start it again to continue.";

export interface SendOptions {
  hidden?: boolean;
  spokenOnly?: boolean;
  asksForHelp?: boolean;
}

export function lessonBrain(): string | undefined {
  const session = useSessionStore.getState();
  return offeredBrain(session.brainModel, session.brainModels);
}

export function beginThinking(): void {
  const chat = useChatStore.getState();
  useChatStore.setState({ isStreaming: true, turnId: chat.turnId + 1 });
}

export function failCall(message: string): void {
  const session = useSessionStore.getState();
  session.endCall();
  session.setError(message);
}

export function showMicProblem(problem: MicProblem): void {
  const session = useSessionStore.getState();
  session.endCall();
  session.setMicProblem(problem);
}

export function failMicrophone(failure: MicFailure): void {
  if (failure !== "blocked") {
    showMicProblem(failure);
    return;
  }
  useSessionStore.getState().endCall();
  useVoiceStore.setState({ permission: "denied" });
}

export function appendMessage(message: ChatMessage): void {
  useChatStore.setState({ messages: [...useChatStore.getState().messages, message] });
}

export function patchMessage(id: string, patch: Partial<ChatMessage>): void {
  useChatStore.setState({
    messages: useChatStore
      .getState()
      .messages.map((message) => (message.id === id ? { ...message, ...patch } : message))
  });
}

export function dropMessage(id: string): void {
  const messages = useChatStore.getState().messages;
  useChatStore.setState({ messages: messages.filter((candidate) => candidate.id !== id) });
}

export function markOnPage(pageNumber: number, quote: string, stillWanted: () => boolean): void {
  const loaded = useDocumentStore.getState().loadedDocument;
  if (!loaded) return;
  void resolveLiveHighlight({
    documentId: loaded.document.id,
    selectedPages: useSessionStore.getState().selectedPages,
    pageNumber,
    quote
  }).then((reference) => {
    if (!stillWanted() || !reference) return;
    useDocumentStore.getState().applyReference(reference);
  });
}

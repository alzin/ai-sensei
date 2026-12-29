import { Keyboard, SendHorizontal } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useChatStore } from "@/store/chatStore";
import { useSessionStore } from "@/store/sessionStore";
import { useSpeechStore } from "@/store/speechStore";
import { chip, chipRow, field, fieldRow, sendButton } from "@/styles/components/workspace/teacher/quickReplies";

const LESSON_REPLIES = [
  "quickReplies.continue",
  "quickReplies.again",
  "quickReplies.example",
  "quickReplies.unsure"
] as const;

const QUESTION_REPLIES = ["quickReplies.hint", "quickReplies.again", "quickReplies.dontKnow"] as const;

interface QuickRepliesProps {
  /** "question" offers replies that fit a question the teacher just asked. */
  variant?: "lesson" | "question";
  className?: string;
}

/**
 * Tap-to-reply options for learners who cannot speak right now, shown while
 * the teacher waits for an answer. A tapped or typed reply takes the same path
 * as a spoken one.
 */
export function QuickReplies({ variant = "lesson", className }: QuickRepliesProps) {
  const { t } = useTranslation();
  const callMode = useSessionStore((s) => s.callMode);
  const pendingQuestion = useSessionStore((s) => s.pendingQuestion);
  const reply = useSessionStore((s) => s.handleVoiceTranscript);
  // Read every store unconditionally: hooks must run in the same order each render.
  const isStreaming = useChatStore((s) => s.isStreaming);
  const isSpeaking = useSpeechStore((s) => s.isSpeaking);
  const speechPending = useSpeechStore((s) => s.speechPending);
  const teacherBusy = isStreaming || isSpeaking || speechPending;
  const hasStarted = useChatStore((s) => s.messages.length > 0);
  const [typing, setTyping] = useState(variant === "question");
  const [text, setText] = useState("");

  if (!callMode) return null;
  // While a question card is open, it shows its own replies.
  if (variant === "lesson" && pendingQuestion) return null;
  // Replies appear only while the teacher is waiting for the learner.
  if (variant === "lesson" && (teacherBusy || !hasStarted)) return null;

  const options = variant === "question" ? QUESTION_REPLIES : LESSON_REPLIES;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setText("");
    reply(trimmed);
  };

  return (
    <div
      className={cx("pointer-events-auto flex w-full max-w-[520px] flex-col gap-1.5", className)}
      role="group"
      aria-label={t("quickReplies.aria")}
    >
      <div className={chipRow}>
        {options.map((key) => (
          <button key={key} type="button" className={chip} onClick={() => reply(t(key))}>
            {t(key)}
          </button>
        ))}
        {variant === "lesson" ? (
          <button
            type="button"
            className={cx(chip, "px-2.5!")}
            aria-label={t("quickReplies.type")}
            title={t("quickReplies.type")}
            aria-expanded={typing}
            onClick={() => setTyping((open) => !open)}
          >
            <Keyboard size={15} aria-hidden />
          </button>
        ) : null}
      </div>
      {typing ? (
        <form className={fieldRow} onSubmit={submit}>
          <input
            className={field}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={t(variant === "question" ? "quickReplies.answerPlaceholder" : "quickReplies.placeholder")}
            aria-label={t("quickReplies.type")}
            dir="auto"
            maxLength={600}
            enterKeyHint="send"
          />
          <button type="submit" className={sendButton} aria-label={t("quickReplies.send")} disabled={!text.trim()}>
            <SendHorizontal size={16} className="rtl:-scale-x-100" aria-hidden />
          </button>
        </form>
      ) : null}
    </div>
  );
}

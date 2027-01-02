import { useTranslation } from "react-i18next";
import { asksForHelp, type QuickReply } from "@/lib/quickReplies";
import { useSessionStore } from "@/store/sessionStore";
import { chip } from "@/styles/components/workspace/teacher/quickReplies";

interface ReplyChipsProps {
  replies: readonly QuickReply[];
  disabled?: boolean;
  className?: string;
}

export function ReplyChips({ replies, disabled = false, className }: ReplyChipsProps) {
  const { t } = useTranslation();
  const reply = useSessionStore((s) => s.handleVoiceTranscript);

  return (
    <div className={className}>
      {replies.map((key) => (
        <button key={key} type="button" className={chip} disabled={disabled} onClick={() => reply(t(key), asksForHelp(key))}>
          {t(key)}
        </button>
      ))}
    </div>
  );
}

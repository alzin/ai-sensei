import { SendHorizontal } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import { fieldLooks, fieldRow, type FieldLook } from "@/styles/components/workspace/teacher/quickReplies";

const LONGEST_REPLY = 600;

interface ReplyFieldProps {
  placeholder: string;
  look?: FieldLook;
  disabled?: boolean;
  className?: string;
}

export function ReplyField({ placeholder, look = "paper", disabled = false, className }: ReplyFieldProps) {
  const { t } = useTranslation();
  const reply = useSessionStore((s) => s.handleVoiceTranscript);
  const [text, setText] = useState("");
  const classes = fieldLooks[look];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    if (reply(trimmed)) setText("");
  };

  return (
    <form className={cx(fieldRow, className)} onSubmit={submit}>
      <input
        className={classes.field}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        aria-label={t("quickReplies.type")}
        dir="auto"
        maxLength={LONGEST_REPLY}
        enterKeyHint="send"
        disabled={disabled}
      />
      <button type="submit" className={classes.send} aria-label={t("quickReplies.send")} disabled={disabled || !text.trim()}>
        <SendHorizontal size={16} className="rtl:-scale-x-100" aria-hidden />
      </button>
    </form>
  );
}

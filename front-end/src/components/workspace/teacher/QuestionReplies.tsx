import { useTranslation } from "react-i18next";
import { QUESTION_REPLIES } from "@/lib/quickReplies";
import { cx } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import { chipRow } from "@/styles/components/workspace/teacher/quickReplies";
import { ReplyChips } from "./ReplyChips";
import { ReplyField } from "./ReplyField";

export function QuestionReplies({ className }: { className?: string }) {
  const { t } = useTranslation();
  const callMode = useSessionStore((s) => s.callMode);

  if (!callMode) return null;

  return (
    <div
      className={cx("pointer-events-auto flex w-full flex-col gap-1.5", className)}
      role="group"
      aria-label={t("quickReplies.aria")}
    >
      <ReplyChips replies={QUESTION_REPLIES} className={chipRow} />
      <ReplyField placeholder={t("quickReplies.answerPlaceholder")} />
    </div>
  );
}

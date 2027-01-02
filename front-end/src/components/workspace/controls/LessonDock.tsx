import { useTranslation } from "react-i18next";
import { ReplyChips } from "@/components/workspace/teacher/ReplyChips";
import { ReplyField } from "@/components/workspace/teacher/ReplyField";
import { LESSON_REPLIES } from "@/lib/quickReplies";
import { cx } from "@/lib/uiClasses";
import { useChatStore } from "@/store/chatStore";
import { useSessionStore } from "@/store/sessionStore";
import { useSpeechStore } from "@/store/speechStore";
import { dock, dockBar, dockChips } from "@/styles/components/workspace/teacher/quickReplies";
import { CallControls } from "./CallControls";

export function LessonDock() {
  const { t } = useTranslation();
  const questionOpen = useSessionStore((s) => Boolean(s.pendingQuestion));
  const lessonStarted = useChatStore((s) => s.messages.length > 0);
  const paused = useSpeechStore((s) => s.agentPaused);

  const closed = !lessonStarted || paused;
  const tuckedAway = questionOpen && "hidden!";
  return (
    <div className={dock} role="group" aria-label={t("quickReplies.aria")}>
      <ReplyChips replies={LESSON_REPLIES} disabled={closed} className={cx(dockChips, tuckedAway)} />
      <CallControls className={cx(!questionOpen && dockBar)}>
        <ReplyField
          look="night"
          placeholder={t("quickReplies.placeholder")}
          disabled={closed}
          className={cx("min-w-0 flex-1", tuckedAway)}
        />
      </CallControls>
    </div>
  );
}

import { Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CompanionFace } from "@/components/guide/CompanionFace";
import { useLiveAvailability } from "@/hooks/teacher/useLiveAvailability";
import { drawnTeacher, videoTeacherPicked } from "@/lib/teacherVideo";
import { cx } from "@/lib/uiClasses";
import { useGuideStore } from "@/store/guideStore";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";

function useGuideStatus(): string | null {
  const { t } = useTranslation();
  const heard = useGuideStore((s) => s.heard);
  const phase = useGuideStore((s) => s.phase);
  if (phase === "listening") return t("voiceGuide.listening");
  if (phase === "blocked") return t("voiceGuide.blocked");
  if (phase === "unsupported") return t("voiceGuide.unsupported");
  return heard ? t("voiceGuide.heard", { text: heard }) : null;
}

export function TeacherGreeting({ words }: { words: string }) {
  const { t } = useTranslation();
  useLiveAvailability();
  const look = useSessionStore(drawnTeacher);
  const onVideo = useSessionStore((s) => videoTeacherPicked(s, liveLesson.isSupported()));
  const enabled = useGuideStore((s) => s.enabled);
  const setEnabled = useGuideStore((s) => s.setEnabled);
  const line = useGuideStore((s) => s.line);
  const phase = useGuideStore((s) => s.phase);
  const listenAgain = useGuideStore((s) => s.listenAgain);
  const guideStatus = useGuideStatus();

  const guiding = enabled && line !== null;
  const listening = guiding && phase === "listening";
  const status = guiding ? guideStatus : t("voiceGuide.companionOff");
  const label = t(enabled ? "voiceGuide.turnOff" : "voiceGuide.turnOn");

  return (
    <div className="relative col-span-full flex items-end gap-3 @3xl:col-span-1 @3xl:col-start-3 @3xl:row-span-2 @3xl:row-start-1 @3xl:-my-6 @3xl:-me-6 @3xl:block">
      <button
        type="button"
        onClick={() => setEnabled(!enabled)}
        aria-pressed={enabled}
        aria-label={label}
        title={label}
        className="relative h-[78px] w-[70px] flex-none overflow-hidden rounded-2xl border-2 border-night-soft bg-night-soft focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-sun @3xl:absolute @3xl:inset-0 @3xl:h-full @3xl:w-full @3xl:rounded-none @3xl:border-0"
      >
        <CompanionFace onVideo={onVideo} look={look} speaking={guiding && phase === "speaking"} listening={listening} />
      </button>
      <div
        aria-live="polite"
        className="relative z-10 mb-1 min-w-0 [word-break:auto-phrase] rounded-2xl rounded-es-[4px] bg-paper-strong px-3.5 py-2.5 text-night @3xl:absolute @3xl:inset-x-3 @3xl:bottom-3 @3xl:mb-0 @3xl:rounded-es-2xl @[56rem]:bottom-5 @[56rem]:end-[calc(100%-46px)] @[56rem]:start-auto @[56rem]:w-[204px] @[56rem]:rounded-ee-[4px]"
      >
        <p className="m-0 text-balance font-display text-[0.96rem] font-bold leading-[1.35]">
          {guiding ? t(`voiceGuide.lines.${line}`) : words}
        </p>
        {status ? (
          <p className="m-0 mt-1 flex items-center gap-1.5 text-[0.78rem] font-medium text-muted">
            {listening ? <span className="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden /> : null}
            {status}
          </p>
        ) : null}
        {guiding && phase === "idle" && listenAgain ? (
          <button
            type="button"
            onClick={listenAgain}
            className={cx(
              "mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl border-2 border-night bg-sun px-3 text-[0.84rem] font-bold text-night",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            )}
          >
            <Mic size={15} aria-hidden />
            {t("voiceGuide.talk")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

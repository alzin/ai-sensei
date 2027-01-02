import { CircleCheck, Clock, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { PaymentReturn } from "@/hooks/minutes/useReturnFromPayment";
import { lessonAfterPayment, rememberLessonAfterPayment } from "@/lib/lessonAfterPayment";
import { cx, ui } from "@/lib/uiClasses";
import { paths } from "@/routes/paths";
import type { LessonAccount } from "@/services/billingApi";
import { useSessionStore } from "@/store/sessionStore";
import { banner, bannerAction, bannerText, bannerWaiting } from "@/styles/components/plans";

interface PaymentBannerProps {
  result: PaymentReturn;
  account: LessonAccount | null;
}

export function PaymentBanner({ result, account }: PaymentBannerProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  if (result.state === "none") return null;

  if (result.state !== "paid") {
    const checking = result.state === "checking";
    return (
      <div role="status" className={cx(banner, bannerWaiting)}>
        {checking ? <Loader2 size={20} className={ui.spin} aria-hidden /> : <Clock size={20} aria-hidden />}
        <span className={bannerText}>{t(checking ? "plans.checking" : "plans.waiting")}</span>
      </div>
    );
  }

  const lesson = lessonAfterPayment();
  const name =
    result.offer === "pass" ? t("plans.passName") : (account?.offers.find(({ id }) => id === result.offer)?.name ?? "");

  const continueLesson = (documentId: string) => {
    rememberLessonAfterPayment(null);
    useSessionStore.getState().askToStart(documentId, []);
    navigate(paths.document(documentId));
  };

  return (
    <div role="status" className={banner}>
      <CircleCheck size={22} aria-hidden />
      <span className={bannerText}>{t("plans.thanks", { name })}</span>
      {lesson ? (
        <button type="button" className={cx(ui.button, ui.buttonPrimary, bannerAction)} onClick={() => continueLesson(lesson)}>
          {t("plans.continueLesson")}
        </button>
      ) : null}
    </div>
  );
}

import { Clock, Loader2, MonitorSmartphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAppLanguage } from "@/hooks/minutes/useAppLanguage";
import { usePayment } from "@/hooks/minutes/usePayment";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { rememberLessonAfterPayment } from "@/lib/lessonAfterPayment";
import { priceLabel, shopCurrency } from "@/lib/lessonMinutes";
import { cx, ui } from "@/lib/uiClasses";
import { paths } from "@/routes/paths";
import { useDocumentStore } from "@/store/documentStore";
import { useMinutesStore } from "@/store/minutesStore";
import { useSessionStore } from "@/store/sessionStore";
import { noticeActions, noticeProblem } from "@/styles/components/plans";

const WORDS = {
  finished: { title: "minutes.finishedTitle", body: "minutes.finishedBody" },
  trialsTaken: { title: "minutes.trialsTakenTitle", body: "minutes.trialsTakenBody" },
  elsewhere: { title: "minutes.elsewhereTitle", body: "minutes.elsewhereBody" }
} as const;

export function MinutesNotice() {
  const notice = useMinutesStore((s) => s.notice);
  return notice ? <NoticeCard kind={notice} /> : null;
}

function NoticeCard({ kind }: { kind: "finished" | "elsewhere" }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const language = useAppLanguage();
  const { buy, opening, failed } = usePayment();
  const account = useMinutesStore((s) => s.account);
  const close = useMinutesStore((s) => s.closeNotice);
  const documentId = useDocumentStore((s) => s.loadedDocument?.document.id);
  const startAgain = useSessionStore((s) => s.handleCallToggle);
  useEscapeKey(close);

  const trialsTaken = kind === "finished" && account?.balance?.trial === "none-left";
  const words = WORDS[trialsTaken ? "trialsTaken" : kind];
  const pass = account?.canBuy ? account.offers.find(({ id }) => id === "pass") : undefined;
  const Icon = kind === "elsewhere" ? MonitorSmartphone : Clock;

  const seePlans = () => {
    rememberLessonAfterPayment(documentId ?? null);
    close();
    navigate(paths.plans);
  };

  return (
    <div className={ui.modalBackdrop} onClick={close}>
      <div
        className={ui.modalCard}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="minutes-notice-title"
        aria-describedby="minutes-notice-body"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={ui.modalHead}>
          <div className={ui.modalIcon} aria-hidden>
            <Icon size={20} />
          </div>
          <div>
            <h3 id="minutes-notice-title" className={ui.modalTitle}>
              {t(words.title)}
            </h3>
            <p id="minutes-notice-body" className={ui.modalBody}>
              {t(words.body)}
            </p>
          </div>
        </div>
        {failed ? (
          <p role="alert" className={noticeProblem}>
            {t("plans.problem")}
          </p>
        ) : null}
        {kind === "elsewhere" ? (
          <div className={noticeActions}>
            <button
              type="button"
              className={cx(ui.button, ui.buttonPrimary)}
              onClick={() => {
                close();
                void startAgain();
              }}
            >
              {t("minutes.startHere")}
            </button>
            <button type="button" className={ui.button} onClick={close}>
              {t("minutes.notNow")}
            </button>
          </div>
        ) : (
          <div className={noticeActions}>
            {pass ? (
              <button
                type="button"
                className={cx(ui.button, ui.buttonPrimary)}
                disabled={opening !== null}
                onClick={() => void buy("pass", documentId)}
              >
                {opening ? <Loader2 size={16} className={ui.spin} aria-hidden /> : null}
                {t("minutes.buyPass", {
                  minutes: pass.videoMinutes,
                  price: priceLabel(pass, shopCurrency(account, language), language)
                })}
              </button>
            ) : null}
            <button type="button" className={ui.button} onClick={seePlans}>
              {t("minutes.seePlans")}
            </button>
            <button type="button" className={ui.button} onClick={close}>
              {t("minutes.notNow")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

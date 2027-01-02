import { ArrowLeft, RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router-dom";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { AppHeader } from "@/components/layout/AppHeader";
import { BalancePanel } from "@/components/plans/BalancePanel";
import { GoodToKnow } from "@/components/plans/GoodToKnow";
import { OfferCard } from "@/components/plans/OfferCard";
import { PaymentBanner } from "@/components/plans/PaymentBanner";
import { TeacherKinds } from "@/components/plans/TeacherKinds";
import { useAppLanguage } from "@/hooks/minutes/useAppLanguage";
import { usePayment } from "@/hooks/minutes/usePayment";
import { useReturnFromPayment } from "@/hooks/minutes/useReturnFromPayment";
import { useLiveAvailability } from "@/hooks/teacher/useLiveAvailability";
import { countsMinutes, planName, shopCurrency } from "@/lib/lessonMinutes";
import { cx, ui } from "@/lib/uiClasses";
import { paths } from "@/routes/paths";
import { useMinutesStore } from "@/store/minutesStore";
import {
  backLink,
  banner,
  bannerAction,
  bannerProblem,
  bannerText,
  bannerWaiting,
  lead,
  offerGrid,
  page,
  pageBody,
  pageTitle,
  sectionTitle
} from "@/styles/components/plans";

export function PlansPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const language = useAppLanguage();
  const account = useMinutesStore((s) => s.account);
  const loadAccount = useMinutesStore((s) => s.loadAccount);
  const [asked, setAsked] = useState(false);
  const { buy, manage, opening, failed } = usePayment();
  const returned = useReturnFromPayment();
  useLiveAvailability();

  useEffect(() => {
    void loadAccount().finally(() => setAsked(true));
  }, [loadAccount]);

  if (!account && !asked) return <FullScreenLoader label={t("common.loading")} />;
  if (account && !countsMinutes(account)) return <Navigate to={paths.library} replace />;

  return (
    <>
      <AppHeader />
      <main className={page}>
        <div className={pageBody}>
          <div className="flex flex-col">
            <button type="button" className={backLink} onClick={() => navigate(paths.library)}>
              <ArrowLeft size={17} aria-hidden className="rtl:-scale-x-100" />
              {t("plans.back")}
            </button>
            <h2 className={cx(pageTitle, "mt-2")}>{t("plans.title")}</h2>
            <p className={lead}>{t("plans.intro")}</p>
          </div>

          <PaymentBanner result={returned} account={account} />

          {account ? (
            <>
              {account.plan?.paymentFailed ? (
                <div role="alert" className={cx(banner, bannerProblem)}>
                  <TriangleAlert size={20} aria-hidden />
                  <span className={bannerText}>{t("plans.paymentFailed", { name: planName(account) })}</span>
                  <button
                    type="button"
                    className={cx(ui.button, ui.buttonPrimary, bannerAction)}
                    disabled={opening !== null}
                    onClick={() => void manage()}
                  >
                    {t("plans.updateCard")}
                  </button>
                </div>
              ) : null}
              <BalancePanel
                account={account as typeof account & { balance: NonNullable<typeof account.balance> }}
                managing={opening === "manage"}
                onManage={() => void manage()}
                onChooseBook={() => navigate(paths.library)}
              />

              <section aria-labelledby="offers-title">
                <h3 id="offers-title" className={sectionTitle}>
                  {t("plans.offersTitle")}
                </h3>
                {failed ? (
                  <p role="alert" className={cx(banner, bannerProblem, "mt-4 mb-0")}>
                    <TriangleAlert size={20} aria-hidden />
                    {t("plans.problem")}
                  </p>
                ) : null}
                {account.canBuy ? null : (
                  <p className={cx(banner, bannerWaiting, "mt-4 mb-0")}>{t("plans.notForSale")}</p>
                )}
                <div className={offerGrid}>
                  {account.offers.map((offer) => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      currency={shopCurrency(account, language)}
                      plan={account.plan}
                      validDays={account.passValidDays}
                      canBuy={account.canBuy}
                      opening={opening}
                      onBuy={(id) => void buy(id)}
                      onKeep={() => void manage()}
                    />
                  ))}
                </div>
              </section>

              <TeacherKinds />
              <GoodToKnow />
            </>
          ) : (
            <div role="alert" className={cx(banner, bannerProblem)}>
              <TriangleAlert size={20} aria-hidden />
              <span className="min-w-0 flex-1">{t("plans.loadFailed")}</span>
              <button type="button" className={ui.button} onClick={() => void loadAccount()}>
                <RotateCw size={16} aria-hidden />
                {t("plans.tryAgain")}
              </button>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

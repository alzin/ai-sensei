import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { BrandLockup } from "@/components/common/BrandMark";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { SellerOffers } from "@/components/plans/SellerOffers";
import { useAppLanguage } from "@/hooks/minutes/useAppLanguage";
import { dayLabel } from "@/lib/lessonMinutes";
import { PASS_VALID_DAYS, SELLER, TRIAL_VIDEO_MINUTES } from "@/lib/sellerFacts";
import { cx } from "@/lib/uiClasses";
import { paths } from "@/routes/paths";
import { backLink, lead, pageTitle } from "@/styles/components/plans";

const container = "mx-auto w-full max-w-3xl px-5 sm:px-8";

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-1 border-t-2 border-line py-4 sm:grid-cols-[12.5rem_minmax(0,1fr)]">
      <dt className="text-[0.95rem] font-bold text-night">{term}</dt>
      <dd className="m-0 min-w-0 text-[1rem] leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

function SellerEmail() {
  return (
    <a dir="ltr" href={`mailto:${SELLER.email}`} className="font-semibold text-accent underline underline-offset-4">
      {SELLER.email}
    </a>
  );
}

export function SellerPage() {
  const { t } = useTranslation();
  const language = useAppLanguage();
  const inJapanese = language.startsWith("ja");

  return (
    <div className="h-dvh overflow-y-auto bg-paper text-ink">
      <header className="border-b-2 border-night/10">
        <div className={cx(container, "flex min-h-16 items-center justify-between gap-3")}>
          <BrandLockup name={t("login.brand")} />
          <LanguageSwitcher />
        </div>
      </header>

      <main className={cx(container, "pb-20 pt-6")}>
        <Link to={paths.library} className={backLink}>
          <ArrowLeft size={18} className="rtl:-scale-x-100" aria-hidden />
          {t("seller.back")}
        </Link>
        <h1 className={cx(pageTitle, "mt-4")}>{t("seller.title")}</h1>
        <p className={lead}>{t("seller.lead")}</p>

        <dl className="mb-0 mt-8 border-b-2 border-line">
          <Fact term={t("seller.name")}>
            <bdi>{SELLER.name}</bdi>
          </Fact>
          <Fact term={t("seller.representative")}>
            <span lang="ja">{SELLER.representative}</span>
          </Fact>
          <Fact term={t("seller.address")}>
            <bdi>{t("seller.addressValue")}</bdi>
          </Fact>
          <Fact term={t("seller.phone")}>
            <span dir="ltr" className="tabular-nums">{inJapanese ? SELLER.phone : SELLER.phoneFromAbroad}</span>
            <span className="block text-[0.94rem] text-[oklch(0.42_0.02_277)]">{t("seller.phoneNote")}</span>
          </Fact>
          <Fact term={t("seller.email")}>
            <SellerEmail />
          </Fact>
          <Fact term={t("seller.service")}>{t("seller.serviceValue")}</Fact>
          <Fact term={t("seller.price")}>
            <SellerOffers />
            <p className="m-0 mt-3">{t("seller.priceNote")}</p>
          </Fact>
          <Fact term={t("seller.trial")}>{t("seller.trialValue", { minutes: TRIAL_VIDEO_MINUTES })}</Fact>
          <Fact term={t("seller.extraCosts")}>{t("seller.extraCostsValue")}</Fact>
          <Fact term={t("seller.payment")}>{t("seller.paymentValue")}</Fact>
          <Fact term={t("seller.paymentTime")}>{t("seller.paymentTimeValue")}</Fact>
          <Fact term={t("seller.delivery")}>{t("seller.deliveryValue")}</Fact>
          <Fact term={t("seller.validity")}>{t("seller.validityValue", { days: PASS_VALID_DAYS })}</Fact>
          <Fact term={t("seller.cancelling")}>
            {t("seller.cancellingValue", { page: t("plans.title"), button: t("plans.manage") })}
          </Fact>
          <Fact term={t("seller.refunds")}>{t("seller.refundsValue", { email: SELLER.email })}</Fact>
          <Fact term={t("seller.needs")}>{t("seller.needsValue")}</Fact>
        </dl>
        <p className="mb-0 mt-4 text-[0.9rem] text-muted">{t("seller.updated", { date: dayLabel(SELLER.updatedOn, language) })}</p>
      </main>
    </div>
  );
}

import { TeacherCompanion } from "@/components/guide/TeacherCompanion";
import {
  BookOpenCheck,
  Check,
  FileUp,
  GraduationCap,
  Highlighter,
  Languages,
  Lock,
  MessageCircleQuestion,
  Mic,
  Play,
  X
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { cx, ui } from "@/lib/uiClasses";
import { paths } from "@/routes/paths";
import { BrandLockup } from "@/components/common/BrandMark";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { GoogleMark } from "./login/GoogleMark";
import { LessonDemo } from "./login/LessonDemo";
import { PrivateTeacherSection } from "./login/PrivateTeacherSection";
import { useAuthErrorUrlCleanup } from "./login/useAuthErrorUrlCleanup";

const artFrame =
  "h-auto w-full rounded-3xl border-2 border-night bg-paper object-cover shadow-[0_6px_0_var(--color-night)]";

const steps = [
  { icon: FileUp, title: "landing.step1Title", body: "landing.step1Body" },
  { icon: Play, title: "landing.step2Title", body: "landing.step2Body" },
  { icon: Mic, title: "landing.step3Title", body: "landing.step3Body" }
] as const;

const features = [
  { icon: Highlighter, title: "landing.f1Title", body: "landing.f1Body", tile: "bg-sun text-night" },
  { icon: MessageCircleQuestion, title: "landing.f2Title", body: "landing.f2Body", tile: "bg-teacher-soft text-night" },
  { icon: Mic, title: "landing.f3Title", body: "landing.f3Body", tile: "bg-accent text-white" },
  { icon: Languages, title: "landing.f4Title", body: "landing.f4Body", tile: "bg-night text-paper-strong" }
] as const;

const chatbotPoints = ["landing.cmpBot1", "landing.cmpBot2", "landing.cmpBot3"] as const;
const senseiPoints = ["landing.cmpUs1", "landing.cmpUs2", "landing.cmpUs3"] as const;

const adultPoints = [
  { icon: GraduationCap, title: "landing.a1Title", body: "landing.a1Body" },
  { icon: BookOpenCheck, title: "landing.a2Title", body: "landing.a2Body" },
  { icon: Lock, title: "landing.a3Title", body: "landing.a3Body" }
] as const;

const sectionTitle =
  "m-0 text-center font-display text-[clamp(1.5rem,3.4vw,2.2rem)] font-black leading-tight tracking-tight text-night";
const container = "mx-auto w-full max-w-6xl px-5 sm:px-8";

export function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const { t } = useTranslation();
  const failed = useAuthErrorUrlCleanup();

  return (
    <div className="h-dvh overflow-y-auto scroll-smooth bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b-2 border-night/10 bg-paper/90 backdrop-blur-sm">
        <div className={cx(container, "flex min-h-16 items-center justify-between gap-3")}>
          <BrandLockup name={t("login.brand")} />
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={login}
              className={cx(ui.gameGhost, "!min-h-10 !rounded-xl !px-3.5 !text-[0.88rem] !shadow-[0_3px_0_var(--color-night)] active:!translate-y-[3px] active:!shadow-none max-sm:hidden")}
            >
              {t("landing.navSignIn")}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className={cx(container, "grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1.05fr_0.95fr]")}>
          <div className="text-center lg:text-start">
            <p className="m-0 inline-flex items-center gap-2 rounded-full border-2 border-night bg-paper-strong px-3 py-1 text-[0.8rem] font-bold text-night">
              <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
              {t("landing.badge")}
            </p>
            <h1 className="mb-0 mt-5 font-display text-[clamp(2.2rem,5.4vw,3.6rem)] font-black leading-[1.14] tracking-[-0.02em] text-night">
              {t("landing.headlineLead")}
              <br />
              <span className="mt-1.5 inline-block rounded-xl bg-sun px-[0.2em] pb-[0.06em] sm:whitespace-nowrap">
                {t("landing.headlineAccent")}
              </span>
            </h1>
            <p className="mx-auto mb-0 mt-5 max-w-[48ch] text-[1.08rem] leading-[1.6] text-muted lg:mx-0">
              {t("landing.subtitle")}
            </p>

            <div className="mt-8 flex flex-col items-center gap-3 lg:items-start">
              <button type="button" onClick={login} className={cx(ui.gameSun, "min-h-14 w-full gap-3 px-7 text-[1.08rem] sm:w-auto")}>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-paper-strong">
                  <GoogleMark />
                </span>
                {t("landing.cta")}
              </button>
              {failed ? (
                <p className={ui.errorText} role="alert">{t("login.signinError")}</p>
              ) : (
                <p className="m-0 text-[0.84rem] text-muted">{t("login.freeStart")}</p>
              )}
            </div>
          </div>

          <div className="flex justify-center lg:justify-end">
            <LessonDemo />
          </div>
        </section>

        <section className={cx(container, "py-10 sm:py-14")} aria-labelledby="cmp-title">
          <h2 id="cmp-title" className={sectionTitle}>{t("landing.cmpTitle")}</h2>
          <div className="mx-auto mt-8 grid max-w-4xl gap-5 md:grid-cols-2">
            <div className="rounded-3xl border-2 border-dashed border-line bg-panel p-6">
              <h3 className="m-0 font-display text-[1.1rem] font-extrabold text-muted">{t("landing.cmpBotTitle")}</h3>
              <ul className="m-0 mt-4 grid list-none gap-3 p-0">
                {chatbotPoints.map((key) => (
                  <li key={key} className="flex items-start gap-3 text-[0.98rem] leading-[1.5] text-muted">
                    <span className="mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full bg-line text-muted" aria-hidden>
                      <X size={14} strokeWidth={3} />
                    </span>
                    {t(key)}
                  </li>
                ))}
              </ul>
            </div>
            <div className={cx(ui.gameCard, "p-6")}>
              <h3 className="m-0 font-display text-[1.1rem] font-extrabold text-night">{t("landing.cmpUsTitle")}</h3>
              <ul className="m-0 mt-4 grid list-none gap-3 p-0">
                {senseiPoints.map((key) => (
                  <li key={key} className="flex items-start gap-3 text-[0.98rem] font-semibold leading-[1.5] text-night">
                    <span className="mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full border-2 border-night bg-sun text-night" aria-hidden>
                      <Check size={13} strokeWidth={3.5} />
                    </span>
                    {t(key)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className={cx(container, "py-10 sm:py-14")} aria-labelledby="how-title">
          <h2 id="how-title" className={sectionTitle}>{t("landing.howTitle")}</h2>
          <ol className="m-0 mt-8 grid list-none gap-5 p-0 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li key={title} className={cx(ui.gameCard, "relative p-6 pt-8")}>
                <span className="absolute -top-4 start-5 grid h-9 w-9 place-items-center rounded-full border-2 border-night bg-sun font-display text-[1rem] font-black text-night" aria-hidden>
                  {index + 1}
                </span>
                <Icon size={26} className="text-night" aria-hidden />
                <h3 className="mb-1.5 mt-3 font-display text-[1.2rem] font-extrabold text-night">{t(title)}</h3>
                <p className="m-0 text-[0.96rem] leading-[1.55] text-muted">{t(body)}</p>
              </li>
            ))}
          </ol>
        </section>

        <PrivateTeacherSection className={cx(container, "py-10 sm:py-14")} titleClassName={sectionTitle} />

        <section className={cx(container, "py-10 sm:py-14")} aria-labelledby="why-title">
          <h2 id="why-title" className={sectionTitle}>{t("landing.whyTitle")}</h2>
          <div className="mt-8 grid items-center gap-6 lg:grid-cols-[0.92fr_1.08fr] lg:gap-8">
          <img
            src="/landing/think.webp"
            alt={t("landing.artThinkAlt")}
            width={1200}
            height={800}
            loading="lazy"
            decoding="async"
            className={artFrame}
          />
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-1">
            {features.map(({ icon: Icon, title, body, tile }) => (
              <li key={title} className="flex gap-4 rounded-2xl border-2 border-line bg-paper-strong p-5">
                <span className={cx("grid h-12 w-12 flex-none place-items-center rounded-xl border-2 border-night", tile)} aria-hidden>
                  <Icon size={22} />
                </span>
                <div>
                  <h3 className="m-0 font-display text-[1.08rem] font-extrabold text-night">{t(title)}</h3>
                  <p className="mb-0 mt-1 text-[0.95rem] leading-[1.55] text-muted">{t(body)}</p>
                </div>
              </li>
            ))}
          </ul>
          </div>
        </section>

        <section className={cx(container, "py-10 sm:py-14")} aria-labelledby="adults-title">
          <div className={cx(ui.gameCard, "px-6 py-9 sm:px-10 sm:py-11")}>
            <div className="grid items-center gap-7 md:grid-cols-[1.05fr_0.95fr] md:gap-10">
              <div className="text-center md:text-start">
                <p className="m-0 inline-flex rounded-full border-2 border-night bg-sun px-3 py-1 text-[0.8rem] font-bold text-night">
                  {t("landing.adultsEyebrow")}
                </p>
                <h2 id="adults-title" className={cx(sectionTitle, "mt-4 md:text-start")}>{t("landing.adultsTitle")}</h2>
                <p className="mx-auto mb-0 mt-3 max-w-[52ch] text-[1.02rem] leading-[1.6] text-muted md:mx-0">
                  {t("landing.adultsBody")}
                </p>
              </div>
              <img
                src="/landing/family.webp"
                alt={t("landing.artFamilyAlt")}
                width={1200}
                height={800}
                loading="lazy"
                decoding="async"
                className={artFrame}
              />
            </div>
            <ul className="m-0 mt-8 grid list-none gap-6 p-0 md:grid-cols-3">
              {adultPoints.map(({ icon: Icon, title, body }) => (
                <li key={title}>
                  <span className="grid h-12 w-12 place-items-center rounded-xl border-2 border-night bg-teacher-soft text-night" aria-hidden>
                    <Icon size={22} />
                  </span>
                  <h3 className="mb-1.5 mt-3 font-display text-[1.08rem] font-extrabold text-night">{t(title)}</h3>
                  <p className="m-0 text-[0.95rem] leading-[1.55] text-muted">{t(body)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={cx(container, "pb-12 pt-6 sm:pb-16")}>
          <div className="grid gap-8 rounded-[32px] bg-night px-6 py-10 text-center text-paper-strong sm:px-12 sm:py-14">
            <div>
              <h2 className="m-0 font-display text-[clamp(1.6rem,3.8vw,2.4rem)] font-black leading-tight">
                {t("landing.finalTitle")}
              </h2>
              <p className="mx-auto mb-0 mt-4 max-w-[52ch] text-[1rem] leading-[1.55] text-[oklch(0.86_0.02_277)]">
                {t("landing.finalBody")}
              </p>
            </div>
            <div>
              <button type="button" onClick={login} className={cx(ui.gameSunOnDark, "min-h-14 gap-3 px-7 text-[1.08rem] max-sm:w-full")}>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-paper-strong">
                  <GoogleMark />
                </span>
                {t("landing.cta")}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-night/10 py-6 max-sm:pb-32 text-center text-[0.8rem] text-muted">
        <p className="m-0">{t("login.footer")}</p>
        <Link
          to={paths.seller}
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-night"
        >
          {t("seller.link")}
        </Link>
      </footer>

      <TeacherCompanion />
    </div>
  );
}

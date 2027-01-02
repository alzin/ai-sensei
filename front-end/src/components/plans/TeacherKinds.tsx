import { useTranslation } from "react-i18next";
import { kindCard, sectionTitle } from "@/styles/components/plans";
import { TeacherFaces } from "./TeacherFaces";

const KINDS = [
  { kind: "video", title: "plans.videoTitle", names: "plans.videoNames", body: "plans.videoBody" },
  { kind: "drawn", title: "plans.drawnTitle", names: "plans.drawnNames", body: "plans.drawnBody" }
] as const;

export function TeacherKinds() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="kinds-title">
      <h3 id="kinds-title" className={sectionTitle}>
        {t("plans.kindsTitle")}
      </h3>
      <div className="mt-5 grid gap-x-10 gap-y-7 min-[820px]:grid-cols-2">
        {KINDS.map(({ kind, title, names, body }) => (
          <div key={kind} className={kindCard}>
            <TeacherFaces kind={kind} all size="h-16 w-14" />
            <div className="min-w-0">
              <h4 className="m-0 font-display text-[1.08rem] font-extrabold leading-tight text-night">{t(title)}</h4>
              <p className="m-0 mt-0.5 text-[0.9rem] font-semibold text-[oklch(0.42_0.02_277)]">{t(names)}</p>
              <p className="m-0 mt-2 max-w-[52ch] text-pretty text-[0.95rem] leading-relaxed text-ink">{t(body)}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

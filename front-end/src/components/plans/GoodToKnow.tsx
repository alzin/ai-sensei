import { useTranslation } from "react-i18next";
import { COUNTED_LESSON_REST_AFTER_PAUSE_MS } from "@/lib/constants";
import { sectionTitle } from "@/styles/components/plans";

const FACTS = ["plans.goodStop", "plans.goodPause", "plans.goodOrder", "plans.goodStripe"] as const;

export function GoodToKnow() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="good-title">
      <h3 id="good-title" className={sectionTitle}>
        {t("plans.goodTitle")}
      </h3>
      <ul className="m-0 mt-4 grid list-none gap-x-10 gap-y-3 p-0 min-[820px]:grid-cols-2">
        {FACTS.map((fact) => (
          <li key={fact} className="border-s-4 border-sun ps-3.5 text-[0.95rem] leading-relaxed text-ink">
            {t(fact, { seconds: COUNTED_LESSON_REST_AFTER_PAUSE_MS / 1000 })}
          </li>
        ))}
      </ul>
    </section>
  );
}

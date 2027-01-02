import { useTranslation } from "react-i18next";

export function useAppLanguage(): string {
  const { i18n } = useTranslation();
  return i18n.resolvedLanguage ?? i18n.language;
}

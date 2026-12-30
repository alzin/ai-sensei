const MATERIAL_REMINDER =
  "You already have their full text: it is the LESSON MATERIAL in your instructions, so do not ask me for it.";

function pageList(pages: ReadonlyArray<number>): string {
  const ordered = [...pages].sort((a, b) => a - b);
  return ordered.length === 1 ? `page ${ordered[0]}` : `pages ${ordered.join(", ")}`;
}

export function pagesChangedPrompt(pages: ReadonlyArray<number>): string {
  const first = Math.min(...pages);
  return (
    `Start teaching now, without a greeting. This lesson covers ${pageList(pages)}. ` +
    `${MATERIAL_REMINDER} Begin with page ${first}.`
  );
}

export function settingsChangedPrompt(
  pages: ReadonlyArray<number>,
  currentPage: number | null
): string {
  const resumeAt = currentPage ?? Math.min(...pages);
  return (
    `Carry on teaching now, without a greeting. This lesson covers ${pageList(pages)}. ` +
    `${MATERIAL_REMINDER} Carry on from page ${resumeAt}.`
  );
}

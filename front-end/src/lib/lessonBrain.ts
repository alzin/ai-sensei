function capitalised(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function brainName(model: string): string {
  const [family, version, ...rest] = model.split("-");
  const line = version ? `${family.toUpperCase()}-${version}` : family.toUpperCase();
  return [line, ...rest.map(capitalised)].join(" ");
}

export function offeredBrain(chosen: string, offered: ReadonlyArray<string>): string | undefined {
  return offered.includes(chosen) ? chosen : undefined;
}

export function brainAmong(chosen: string, offered: ReadonlyArray<string>): string {
  return offeredBrain(chosen, offered) ?? offered[0] ?? "";
}

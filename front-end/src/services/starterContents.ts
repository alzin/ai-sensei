import type { OutlineEntry } from "@/lib/documentOutline";

type PackedEntry = [title: string, page: number, level: number];

let asked: Promise<Record<string, PackedEntry[]>> | null = null;

async function download(): Promise<Record<string, PackedEntry[]>> {
  const response = await fetch("/starter/contents.json");
  if (!response.ok) throw new Error(`The starter chapters could not be loaded (${response.status}).`);
  return (await response.json()) as Record<string, PackedEntry[]>;
}

export async function starterContents(slug: string): Promise<OutlineEntry[]> {
  asked ??= download();
  try {
    return ((await asked)[slug] ?? []).map(([title, page, level]) => ({ title, page, level }));
  } catch {
    asked = null;
    return [];
  }
}

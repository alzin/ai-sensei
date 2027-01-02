import type { OutlineEntry } from "@/lib/documentOutline";

type PackedEntry = [title: string, page: number, level: number];

const WAITS_MS = [1_000, 4_000, 15_000];

let asked: Promise<Record<string, PackedEntry[]>> | null = null;

async function download(): Promise<Record<string, PackedEntry[]>> {
  const response = await fetch("/starter/contents.json");
  if (!response.ok) throw new Error(`The starter chapters could not be loaded (${response.status}).`);
  return (await response.json()) as Record<string, PackedEntry[]>;
}

async function downloadPatiently(): Promise<Record<string, PackedEntry[]>> {
  for (const wait of WAITS_MS) {
    try {
      return await download();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return download();
}

export async function starterContents(slug: string): Promise<OutlineEntry[]> {
  asked ??= downloadPatiently();
  try {
    return ((await asked)[slug] ?? []).map(([title, page, level]) => ({ title, page, level }));
  } catch {
    asked = null;
    return [];
  }
}

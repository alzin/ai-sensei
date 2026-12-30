import type { MathStep } from "./blocks";

export type MathRenderer = (source: string) => string | null;

let loading: Promise<MathRenderer> | null = null;

const cannotRender: MathRenderer = () => null;

export function mathRenderer(): Promise<MathRenderer> {
  loading ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")])
    .then(([katex]): MathRenderer => (source) => {
      try {
        return katex.default.renderToString(source, {
          displayMode: true,
          throwOnError: true,
          strict: "ignore",
          trust: false,
          maxExpand: 200
        });
      } catch {
        return null;
      }
    })
    .catch(() => {
      loading = null;
      return cannotRender;
    });
  return loading;
}

export async function unreadableSteps(steps: MathStep[]): Promise<number[]> {
  const render = await mathRenderer();
  return steps.flatMap((step, index) => (render(step.math) === null ? [index + 1] : []));
}

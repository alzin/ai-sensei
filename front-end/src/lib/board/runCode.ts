import type { RunProblem } from "./blocks";

export interface RunResult {
  output: string;
  problem: RunProblem;
}

const RUNNABLE: ReadonlySet<string> = new Set(["javascript", "js", "node", "nodejs"]);
const RUN_LIMIT_MS = 3000;
const START_LIMIT_MS = 4000;
const OUTPUT_CHARS = 2000;

const WORKER_SOURCE = `
const say = (line) => postMessage({ line });
const show = (value) => {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value) ?? String(value); } catch { return String(value); }
};
const print = (...values) => say(values.map(show).join(" "));
self.console = { log: print, info: print, warn: print, error: print, debug: print };
onmessage = async (event) => {
  try {
    await new (Object.getPrototypeOf(async function () {}).constructor)(event.data)();
    postMessage({ done: true });
  } catch (error) {
    postMessage({ done: true, failed: String(error && error.message ? error.message : error) });
  }
};
`;

const FRAME_SOURCE = `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:">
<script>
let worker = null;
const tell = (message) => parent.postMessage(message, "*");
onmessage = (event) => {
  try {
    const url = URL.createObjectURL(new Blob([event.data.worker], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = (reply) => tell(reply.data);
    worker.onerror = (problem) => tell({ done: true, failed: problem.message || "The code could not run." });
    setTimeout(() => { worker.terminate(); tell({ done: true, timedOut: true }); }, event.data.limit);
    worker.postMessage(event.data.code);
  } catch (problem) {
    tell({ done: true, unavailable: true });
  }
};
tell({ ready: true });
</script>`;

interface FrameMessage {
  ready?: boolean;
  line?: string;
  done?: boolean;
  failed?: string;
  timedOut?: boolean;
  unavailable?: boolean;
}

export function canRun(language: string): boolean {
  return RUNNABLE.has(language.trim().toLowerCase());
}

export function runJavaScript(code: string): Promise<RunResult> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("aria-hidden", "true");
    frame.style.display = "none";
    frame.srcdoc = FRAME_SOURCE;

    const lines: string[] = [];
    let size = 0;
    const finish = (problem: RunResult["problem"], last = "") => {
      window.clearTimeout(startTimer);
      window.removeEventListener("message", listen);
      frame.remove();
      const output = [...lines, last].filter(Boolean).join("\n");
      resolve({ output, problem });
    };
    const listen = (event: MessageEvent<FrameMessage>) => {
      if (event.source !== frame.contentWindow) return;
      const message = event.data;
      if (message.ready) {
        window.clearTimeout(startTimer);
        frame.contentWindow?.postMessage({ worker: WORKER_SOURCE, code, limit: RUN_LIMIT_MS }, "*");
        return;
      }
      if (typeof message.line === "string" && size < OUTPUT_CHARS) {
        const line = message.line.slice(0, OUTPUT_CHARS - size);
        size += line.length + 1;
        lines.push(line);
      }
      if (!message.done) return;
      if (message.unavailable) finish("unavailable");
      else if (message.timedOut) finish("timeout");
      else if (message.failed) finish("error", message.failed);
      else finish("none");
    };
    const startTimer = window.setTimeout(() => finish("unavailable"), START_LIMIT_MS);
    window.addEventListener("message", listen);
    document.body.appendChild(frame);
  });
}

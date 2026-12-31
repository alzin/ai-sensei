import { MIC_OPEN_TIMEOUT_MS } from "@/lib/constants";

export type MicFailure = "blocked" | "missing" | "unavailable";

export class MicrophoneError extends Error {
  constructor(readonly failure: MicFailure) {
    super(`The microphone is ${failure}.`);
    this.name = "MicrophoneError";
  }
}

export function micFailure(error: unknown): MicFailure {
  if (error instanceof MicrophoneError) return error.failure;
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  return "unavailable";
}

export async function openMicrophone(
  constraints: MediaTrackConstraints,
  timeoutMs: number = MIC_OPEN_TIMEOUT_MS
): Promise<MediaStream> {
  try {
    const waitsForLearner = !(await alreadyAllowed());
    const request = navigator.mediaDevices.getUserMedia({ audio: constraints });
    const stream = waitsForLearner ? await request : await within(request, timeoutMs);
    if (stream.getAudioTracks().length === 0) {
      release(stream);
      throw new MicrophoneError("missing");
    }
    return stream;
  } catch (error) {
    throw new MicrophoneError(micFailure(error));
  }
}

async function alreadyAllowed(): Promise<boolean> {
  try {
    const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
    return status.state === "granted";
  } catch {
    return false;
  }
}

function within(request: Promise<MediaStream>, timeoutMs: number): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    let gaveUp = false;
    const timer = setTimeout(() => {
      gaveUp = true;
      reject(new MicrophoneError("unavailable"));
    }, timeoutMs);
    request.then(
      (stream) => {
        clearTimeout(timer);
        if (gaveUp) release(stream);
        else resolve(stream);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function release(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}

const GESTURES = ["click", "keydown"] as const;
const GESTURES_TRIED = 3;

let onGesture: (() => void) | null = null;
let gesturesLeft = 0;

function stopWaitingForGesture(): void {
  if (!onGesture) return;
  const listener = onGesture;
  onGesture = null;
  GESTURES.forEach((gesture) => window.removeEventListener(gesture, listener, true));
}

function enterOnNextGesture(): void {
  stopWaitingForGesture();
  const listener = () => {
    stopWaitingForGesture();
    request();
  };
  onGesture = listener;
  GESTURES.forEach((gesture) => window.addEventListener(gesture, listener, true));
}

function request(): void {
  const page = document.documentElement;
  if (document.fullscreenElement || !page.requestFullscreen) return;
  page.requestFullscreen().then(stopWaitingForGesture, () => {
    if (gesturesLeft <= 0) return;
    gesturesLeft -= 1;
    enterOnNextGesture();
  });
}

export function enterFullscreen(): void {
  gesturesLeft = GESTURES_TRIED;
  request();
}

export function leaveFullscreen(): void {
  gesturesLeft = 0;
  stopWaitingForGesture();
  if (!document.fullscreenElement) return;
  document.exitFullscreen().catch(() => undefined);
}

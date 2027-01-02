const GESTURES = ["click", "keydown"] as const;
const GESTURES_TRIED = 3;

let wanted = false;
let onGesture: ((event?: Event) => void) | null = null;
let gesturesLeft = 0;

function stopWaitingForGesture(): void {
  if (!onGesture) return;
  const listener = onGesture;
  onGesture = null;
  GESTURES.forEach((gesture) => window.removeEventListener(gesture, listener, true));
}

function isEscape(event?: Event): boolean {
  return (event as KeyboardEvent | undefined)?.key === "Escape";
}

function enterOnNextGesture(): void {
  stopWaitingForGesture();
  const listener = (event?: Event) => {
    if (isEscape(event)) return;
    stopWaitingForGesture();
    request();
  };
  onGesture = listener;
  GESTURES.forEach((gesture) => window.addEventListener(gesture, listener, true));
}

function close(): void {
  if (!document.fullscreenElement) return;
  document.exitFullscreen().catch(() => undefined);
}

function granted(): void {
  stopWaitingForGesture();
  if (!wanted) close();
}

function refused(): void {
  if (!wanted || gesturesLeft <= 0) return;
  gesturesLeft -= 1;
  enterOnNextGesture();
}

function request(): void {
  const page = document.documentElement;
  if (document.fullscreenElement || !page.requestFullscreen) return;
  page.requestFullscreen().then(granted, refused);
}

export function enterFullscreen(): void {
  wanted = true;
  gesturesLeft = GESTURES_TRIED;
  request();
}

export function leaveFullscreen(): void {
  wanted = false;
  gesturesLeft = 0;
  stopWaitingForGesture();
  close();
}

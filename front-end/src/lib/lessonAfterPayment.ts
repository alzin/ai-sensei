const KEY = "lesson-after-payment";

export function rememberLessonAfterPayment(documentId: string | null): void {
  try {
    if (documentId) sessionStorage.setItem(KEY, documentId);
    else sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
}

export function lessonAfterPayment(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

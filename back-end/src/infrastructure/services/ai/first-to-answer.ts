export type Attempt<T> = (signal: AbortSignal) => Promise<T>;

export function firstToAnswer<T>(attempt: Attempt<T>, secondAfterMs: number): Promise<T> {
  const first = new AbortController();
  const second = new AbortController();
  return new Promise<T>((resolve, reject) => {
    let running = 1;
    const stop = () => {
      clearTimeout(secondStart);
      first.abort();
      second.abort();
    };
    const answered = (value: T) => {
      stop();
      resolve(value);
    };
    const failed = (error: unknown) => {
      running -= 1;
      if (running > 0) return;
      stop();
      reject(error);
    };
    const secondStart = setTimeout(() => {
      running += 1;
      attempt(second.signal).then(answered, failed);
    }, secondAfterMs);
    attempt(first.signal).then(answered, failed);
  });
}

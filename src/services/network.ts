export class TimeoutError extends Error {
  constructor(message = "Request timed out.") {
    super(message);
    this.name = "TimeoutError";
  }
}

export function createAbortError(message = "Request aborted.") {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

export function isAbortError(error: unknown): error is Error {
  return (
    error instanceof Error &&
    (error.name === "AbortError" ||
      error.message === "Request aborted." ||
      error.message === "This operation was aborted")
  );
}

export function linkAbortSignal(signal: AbortSignal | undefined, controller: AbortController) {
  if (!signal) {
    return () => undefined;
  }

  if (signal.aborted) {
    controller.abort();
    return () => undefined;
  }

  const abort = () => controller.abort();
  signal.addEventListener("abort", abort);
  return () => signal.removeEventListener("abort", abort);
}

export async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs: number,
  signal?: AbortSignal,
  init?: RequestInit,
) {
  if (signal?.aborted) {
    throw createAbortError();
  }

  const controller = new AbortController();
  const unlink = linkAbortSignal(signal, controller);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (timedOut && isAbortError(error) && !signal?.aborted) {
      throw new TimeoutError();
    }

    throw error;
  } finally {
    clearTimeout(timer);
    unlink();
  }
}

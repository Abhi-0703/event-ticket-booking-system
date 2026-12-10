import { tokenStorage } from '../auth/token-storage';
import type { ApiErrorBody, FieldError } from '../types/api';

const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

/**
 * A failed request, carrying the API's error envelope.
 *
 * Components branch on `code` and display `message`; forms use `fieldError()` to put
 * a validation message beside the input it belongs to.
 */
export class ApiError extends Error {
  // Declared as fields rather than constructor parameter properties: this project
  // compiles with `erasableSyntaxOnly`, so type-only syntax that emits runtime code
  // is rejected.
  readonly status: number;
  readonly code: string;
  readonly details: FieldError[];

  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** The message for one field, if the server named it. */
  fieldError(field: string): string | undefined {
    return this.details.find((detail) => detail.field === field)?.message;
  }
}

/**
 * Called when any request comes back 401.
 *
 * The auth provider registers a handler that clears the session, so an expired or
 * revoked token logs the user out wherever they happen to be, rather than leaving
 * them on a page that silently fails to load.
 */
let onUnauthorized: () => void = () => {};

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Query-string parameters; blank and undefined values are dropped. */
  query?: Record<string, string | number | undefined | null>;
  /** Set for the login and register calls, which must not trigger a logout. */
  skipUnauthorizedHandler?: boolean;
}

/**
 * The single place the frontend talks to the API.
 *
 * Owns the base URL, the bearer token, JSON encoding and the translation of the
 * error envelope into an ApiError — so no component ever calls `fetch` or has to
 * remember to attach a header.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, skipUnauthorizedHandler = false } = options;

  const url = new URL(`${BASE_URL}${path}`);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }

  const token = tokenStorage.readToken();

  let response: Response;

  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token !== null && { Authorization: `Bearer ${token}` }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    // fetch only rejects when the request never completed.
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach the server. Check that the API is running.',
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const envelope = (payload as ApiErrorBody | null)?.error;

    if (response.status === 401 && !skipUnauthorizedHandler) {
      onUnauthorized();
    }

    throw new ApiError(
      response.status,
      envelope?.code ?? 'UNKNOWN_ERROR',
      envelope?.message ?? 'Something went wrong. Please try again.',
      envelope?.details ?? [],
    );
  }

  return payload as T;
}

import { auth } from './firebaseClient';

/**
 * Get the current user's ID token for API authentication.
 * This token should be sent as Bearer token in Authorization header.
 */
export async function getIdToken(): Promise<string | null> {
    if (!auth?.currentUser) {
        return null;
    }

    try {
        return await auth.currentUser.getIdToken();
    } catch (error) {
        console.error('Error getting ID token:', error);
        return null;
    }
}

/**
 * Create headers with Authorization token for authenticated API requests.
 */
export async function getAuthHeaders(): Promise<HeadersInit> {
    const token = await getIdToken();

    const headers: HeadersInit = {
        'Content-Type': 'application/json',
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
}

/** Default timeout for all authenticated API requests (ms). */
const AUTH_FETCH_TIMEOUT_MS = 5_000;

/**
 * Make an authenticated fetch request.
 *
 * Applies a default 5-second AbortController timeout so callers never hang
 * indefinitely on a slow or unresponsive server. Callers may pass their own
 * signal to override or combine with custom cancellation logic.
 */
export async function authFetch(
    url: string,
    options: RequestInit = {}
): Promise<Response> {
    const headers = await getAuthHeaders();

    // If the caller already supplied a signal, honour it; otherwise use our timeout.
    let signal = options.signal;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    if (!signal) {
        const controller = new AbortController();
        timeoutId = setTimeout(() => controller.abort(), AUTH_FETCH_TIMEOUT_MS);
        signal = controller.signal;
    }

    try {
        return await fetch(url, {
            ...options,
            signal,
            headers: {
                ...headers,
                ...options.headers,
            },
        });
    } finally {
        if (timeoutId !== undefined) {
            clearTimeout(timeoutId);
        }
    }
}

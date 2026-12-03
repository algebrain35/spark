// Calls to the Spark backend.
// The server address comes from EXPO_PUBLIC_API_URL in frontend/.env.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export type AuthResult = { token: string; user_id: string };

// FastAPI sends errors as {"detail": "..."} or {"detail": [{"msg": "..."}]}.
function errorMessage(data: unknown): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0]?.msg) {
    return String(detail[0].msg).replace('Value error, ', '');
  }
  return 'Something went wrong. Please try again.';
}

async function post<T>(path: string, body: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorMessage(data));
  return data as T;
}

export function signUp(email: string, password: string) {
  return post<AuthResult>('/auth/signup', { email, password });
}

export function signIn(email: string, password: string) {
  return post<AuthResult>('/auth/signin', { email, password });
}

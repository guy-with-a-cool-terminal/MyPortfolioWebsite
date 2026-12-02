// Owner session for the private area (/progress and /wrapped). The session lives in
// an HttpOnly cookie set by api/session.ts, so JavaScript never holds anything secret;
// these calls only ask the server and let it set or clear the cookie.

export async function getOwner(): Promise<boolean> {
  const res = await fetch('/api/session', { credentials: 'same-origin' });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `The server answered ${res.status}.`);
  }
  return (await res.json()).owner === true;
}

export async function login(password: string): Promise<'ok' | 'wrong' | string> {
  const res = await fetch('/api/session', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (res.ok) return 'ok';
  if (res.status === 401) return 'wrong';
  const body = await res.json().catch(() => ({}));
  return body.message ?? `The server answered ${res.status}.`;
}

export async function logout() {
  await fetch('/api/session', { method: 'DELETE', credentials: 'same-origin' });
}

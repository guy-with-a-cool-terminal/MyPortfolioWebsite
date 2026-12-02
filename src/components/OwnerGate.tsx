import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getOwner, login } from '@/lib/auth';

// Wraps a private page (/progress). Shows a login screen until the owner session
// cookie checks out. This only decides what to render; the real protection is that
// the page's data endpoints (api/progress/*, api/wrapped/*) refuse anyone without
// the session, so skipping this screen in devtools gets you an empty page.
const OwnerGate: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const [state, setState] = useState<'checking' | 'locked' | 'open' | { error: string }>('checking');

  const check = useCallback(async () => {
    setState('checking');
    try {
      setState((await getOwner()) ? 'open' : 'locked');
    } catch (e) {
      setState({ error: (e as Error).message });
    }
  }, []);
  useEffect(() => { check(); }, [check]);

  if (state === 'open') return <>{children}</>;

  return (
    <div className="grid min-h-[100dvh] place-items-center bg-background px-6 py-10 text-foreground">
      {state === 'checking' && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Checking your session" />}
      {state === 'locked' && <LoginForm title={title} onUnlocked={() => setState('open')} />}
      {typeof state === 'object' && (
        <div className="grid max-w-sm gap-3 text-center">
          <h1 className="text-2xl font-semibold">{title} didn’t load</h1>
          <p className="text-muted-foreground">{state.error}</p>
          <button type="button" onClick={check} className="text-primary underline underline-offset-4">Try again</button>
        </div>
      )}
    </div>
  );
};

const LoginForm: React.FC<{ title: string; onUnlocked: () => void }> = ({ title, onUnlocked }) => {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      const r = await login(password);
      if (r === 'ok') onUnlocked();
      else setError(r === 'wrong' ? 'That password didn’t work. Try again.' : r);
    } catch {
      setError('Couldn’t reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid w-full max-w-sm gap-6">
      <div className="grid justify-items-start gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-xl font-bold text-primary-foreground" aria-hidden>B</span>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">Private. Enter the password to open it.</p>
      </div>
      <div className="grid gap-2">
        <label htmlFor="owner-password" className="text-sm font-medium text-muted-foreground">Password</label>
        <input
          id="owner-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-12 rounded-xl border border-border bg-card px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <button type="submit" disabled={busy || !password} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground transition-opacity disabled:opacity-50">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Open
      </button>
      <Link to="/" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Back to the portfolio</Link>
    </form>
  );
};

export default OwnerGate;

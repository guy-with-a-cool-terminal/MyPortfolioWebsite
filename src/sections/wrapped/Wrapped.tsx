import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Download, Link2, Loader2, LogOut, Pause, Play, RotateCcw, X } from 'lucide-react';
import { computeWrapped } from '@/lib/wrapped/compute';
import { shareCard } from '@/lib/wrapped/share';
import { createShareLink, loadWrapped, type LoadResult, type WrappedPayload } from '@/lib/wrapped/api';
import { login, logout } from '@/lib/auth';
import { WRAPPED_PERSON as ME } from '@/data/wrapped';
import { buildSlides } from './slides';
import { DISPLAY, Monogram, THEMES, Trail } from './parts';

// /wrapped and /wrapped/:year. A story player in the format Spotify Wrapped and
// YouTube Recap use: one fact per 9:16 card, segmented progress at the top, tap
// right/left to move, hold to pause, any card can be saved as an image.
//
// Private: the data comes from api/wrapped/data.ts, which answers only the owner
// (the same login as /progress: password, then an HttpOnly session cookie) or someone
// holding a share link the owner created (?s=<token>, one year, expires).

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap';
const N = THEMES.night;

function useDisplayFont() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = FONT_HREF;
    l.crossOrigin = 'anonymous'; // lets the image export read and embed the font
    document.head.appendChild(l);
  }, []);
}

// Blend two #rrggbb colours (t = share of `a`). Framer Motion can't animate CSS color-mix().
function mix(a: string, b: string, t: number) {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(ch(a, i) * t + ch(b, i) * (1 - t)).toString(16).padStart(2, '0')).join('');
}

// ---- Page: decides between loading, login and the player ------------------------
const WrappedPage: React.FC = () => {
  useDisplayFont();
  const { year: yearParam } = useParams();
  const [search] = useSearchParams();
  const share = search.get('s');
  const year = yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : null;
  const [state, setState] = useState<LoadResult | { status: 'loading' }>({ status: 'loading' });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    setState(await loadWrapped(year, share));
  }, [year, share]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const before = document.title;
    document.title = `${ME.name} Wrapped${year ? ` ${year}` : ''}`;
    return () => { document.title = before; };
  }, [year]);

  if (state.status === 'ok') return <Player payload={state.data} onSessionChange={load} />;

  return (
    <div className="grid min-h-[100dvh] place-items-center px-6 py-10" style={{ background: N.bg, color: N.ink }}>
      {state.status === 'loading' && <Loader2 className="h-6 w-6 animate-spin" style={{ color: N.sub }} aria-label="Loading" />}
      {state.status === 'locked' && <LoginGate onUnlocked={load} badShare={!!share} />}
      {state.status === 'missing' && (
        <Message title={`No Wrapped for ${yearParam}`}>
          {state.years.length ? <Link className="underline" style={{ color: N.accent }} to={`/wrapped/${state.years[state.years.length - 1]}`}>Open {state.years[state.years.length - 1]}</Link> : 'Run node scripts/build-wrapped.mjs to create one.'}
        </Message>
      )}
      {state.status === 'error' && (
        <Message title="Wrapped didn’t load">
          {state.message}{' '}
          <button type="button" onClick={load} className="underline" style={{ color: N.accent }}>Try again</button>
        </Message>
      )}
    </div>
  );
};

const Message: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="grid max-w-sm gap-3 text-center">
    <h1 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '1.75rem' }}>{title}</h1>
    <p style={{ color: N.sub }}>{children}</p>
  </div>
);

const LoginGate: React.FC<{ onUnlocked: () => void; badShare: boolean }> = ({ onUnlocked, badShare }) => {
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
      <div className="grid justify-items-start gap-4">
        <Monogram name={ME.name} size="3.25rem" bg={N.accent} ink={N.bg} />
        <h1 style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: '2.75rem', lineHeight: 0.95, letterSpacing: '-0.03em' }}>
          {ME.name} <span style={{ color: N.accent }}>Wrapped</span>
        </h1>
        <p style={{ color: N.sub }}>
          {badShare ? `This share link has expired or isn’t valid. Ask ${ME.name} for a new one.` : 'Private. Enter the password to open it.'}
        </p>
      </div>
      <div className="grid gap-2">
        <label htmlFor="wrapped-password" className="text-sm font-medium" style={{ color: N.sub }}>Password</label>
        <input
          id="wrapped-password"
          type="password"
          autoComplete="current-password"
          autoFocus={!badShare}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-12 rounded-xl border bg-transparent px-4 text-base outline-none focus-visible:ring-2"
          style={{ borderColor: N.mute, color: N.ink, ['--tw-ring-color' as string]: N.accent }}
        />
        {error && <p role="alert" className="text-sm" style={{ color: '#f19a4e' }}>{error}</p>}
      </div>
      <button type="submit" disabled={busy || !password} className="inline-flex h-12 items-center justify-center gap-2 rounded-full font-semibold transition-opacity disabled:opacity-50" style={{ background: N.accent, color: N.bg }}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Open Wrapped
      </button>
      <Link to="/" className="text-sm underline-offset-4 hover:underline" style={{ color: N.sub }}>Back to the portfolio</Link>
    </form>
  );
};

// ---- Player ----------------------------------------------------------------------
const IconButton: React.FC<{ label: string; onClick: () => void; children: React.ReactNode; color: string; disabled?: boolean }> = ({ label, onClick, children, color, disabled }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    disabled={disabled}
    onClick={onClick}
    className="grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-black/15 focus-visible:outline focus-visible:outline-2 disabled:opacity-60"
    style={{ color, outlineColor: color }}
  >
    {children}
  </button>
);

const Player: React.FC<{ payload: WrappedPayload; onSessionChange: () => void }> = ({ payload, onSessionChange }) => {
  const navigate = useNavigate();
  const { year, raw, notes, viewer } = payload;
  const owner = viewer === 'owner';
  const exitTo = owner ? '/progress' : '/';

  const slides = useMemo(() => buildSlides(computeWrapped(raw, notes?.landmarks ?? []), notes, ME), [raw, notes]);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState<null | 'image' | 'link'>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const elapsed = useRef(0);
  const holdTimer = useRef<number>();
  const wasHeld = useRef(false);

  const last = slides.length - 1;
  const slide = slides[idx];
  const stopped = paused || held || hidden || busy !== null;

  const go = useCallback((n: number) => {
    elapsed.current = 0;
    setIdx(Math.max(0, Math.min(last, n)));
  }, [last]);
  const next = useCallback(() => go(idx + 1), [go, idx]);
  const prev = useCallback(() => go(idx - 1), [go, idx]);

  // Progress clock: drives the active bar directly through its ref (no re-render per frame).
  useEffect(() => {
    // The clock writes bar widths straight to the DOM, so React can't be trusted to
    // reset them; set every bar for the current position first (matters when going back).
    barRefs.current.forEach((bar, i) => { if (bar && i !== idx) bar.style.width = i < idx ? '100%' : '0%'; });
    let raf = 0;
    let t0 = performance.now();
    const tick = (t: number) => {
      const dt = t - t0;
      t0 = t;
      if (!stopped && slide.duration > 0) elapsed.current += dt;
      const p = slide.duration > 0 ? Math.min(1, elapsed.current / slide.duration) : 1;
      const bar = barRefs.current[idx];
      if (bar) bar.style.width = `${p * 100}%`;
      if (p >= 1 && slide.duration > 0 && idx < last) { next(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idx, slide, stopped, last, next]);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p); }
      else if (e.key === 'Escape') navigate(exitTo);
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('keydown', onKey); };
  }, [next, prev, navigate, exitTo]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    wasHeld.current = false;
    holdTimer.current = window.setTimeout(() => { wasHeld.current = true; setHeld(true); }, 220);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    window.clearTimeout(holdTimer.current);
    if (wasHeld.current) { setHeld(false); return; }
    const r = cardRef.current!.getBoundingClientRect();
    if (e.clientX - r.left < r.width / 3) prev(); else next();
  };
  const cancelHold = () => { window.clearTimeout(holdTimer.current); setHeld(false); };

  const saveImage = async () => {
    if (!cardRef.current) return;
    setBusy('image');
    try {
      const r = await shareCard(cardRef.current, `${ME.name.toLowerCase()}-wrapped-${year}-${slide.id}`);
      if (r !== 'cancelled') setNotice(r === 'shared' ? 'Shared' : 'Image saved');
    } catch (err) {
      setNotice('Couldn’t save the image. Try again.');
      console.error(err);
    } finally {
      setBusy(null);
    }
  };

  const copyShareLink = async () => {
    setBusy('link');
    try {
      const { url } = await createShareLink(year, 30);
      try {
        await navigator.clipboard.writeText(url);
        setNotice('Link copied, opens for 30 days');
      } catch {
        window.prompt('Copy this share link. It opens for 30 days:', url);
      }
    } catch (err) {
      setNotice('Couldn’t create a link. Try again.');
      console.error(err);
    } finally {
      setBusy(null);
    }
  };

  const signOut = async () => {
    await logout();
    onSessionChange();
  };

  const t = slide.theme;
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className="fixed inset-0 flex items-center justify-center gap-6 overflow-hidden"
        animate={{ backgroundColor: mix(t.bg, '#07090c', 0.32) }}
        transition={{ duration: 0.5 }}
      >
        <button type="button" onClick={prev} disabled={idx === 0} aria-label="Previous card" className="hidden h-12 w-12 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30 sm:grid">
          <ChevronLeft className="h-6 w-6" />
        </button>

        <motion.div
          ref={cardRef}
          role="region"
          aria-roledescription="slide"
          aria-label={`${slide.label}, card ${idx + 1} of ${slides.length}`}
          className="relative h-[100dvh] w-full touch-none select-none overflow-hidden sm:aspect-[9/16] sm:h-[min(calc(100dvh-3rem),880px)] sm:w-auto sm:rounded-[28px] sm:shadow-2xl"
          style={{ containerType: 'inline-size' }}
          animate={{ backgroundColor: t.bg }}
          transition={{ duration: 0.45 }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          {slide.trail !== null && <Trail key={`trail-${slide.id}`} variant={slide.trail} color={t.accent} opacity={0.35} />}

          {/* Crossfade (no mode="wait"): with "wait", tapping faster than the exit
              animation can leave an old card stuck on screen. */}
          <AnimatePresence initial={false}>
            <motion.div key={slide.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2 } }} transition={{ duration: 0.3 }}>
              {slide.node}
            </motion.div>
          </AnimatePresence>

          {/* Chrome: left out of saved images */}
          <div data-no-capture className="absolute inset-x-0 top-0 transition-opacity duration-200" style={{ opacity: held ? 0 : 1, padding: 'max(12px, env(safe-area-inset-top, 0px)) 14px 0' }}>
            <div className="flex gap-1" aria-hidden>
              {slides.map((s, i) => (
                <span key={s.id} className="relative h-[3px] flex-1 overflow-hidden rounded-full" style={{ background: `${t.ink}47` }}>
                  <span ref={(el) => (barRefs.current[i] = el)} className="absolute inset-y-0 left-0 rounded-full" style={{ background: t.ink, width: i < idx ? '100%' : '0%' }} />
                </span>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="truncate pl-1 text-[13px] font-semibold tracking-wide" style={{ color: t.ink }}>
                {ME.name} Wrapped · {year}{owner ? '' : ' · shared'}
              </span>
              <div className="flex shrink-0 items-center">
                {notice && <span role="status" className="mr-1 text-[13px]" style={{ color: t.ink }}>{notice}</span>}
                <IconButton label={paused ? 'Play' : 'Pause'} onClick={() => setPaused((p) => !p)} color={t.ink}>
                  {paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
                </IconButton>
                <IconButton label="Save this card as an image" onClick={saveImage} color={t.ink} disabled={busy !== null}>
                  {busy === 'image' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
                </IconButton>
                {owner && (
                  <IconButton label="Copy a share link (opens for 30 days)" onClick={copyShareLink} color={t.ink} disabled={busy !== null}>
                    {busy === 'link' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Link2 className="h-5 w-5" />}
                  </IconButton>
                )}
                <IconButton label="Close" onClick={() => navigate(exitTo)} color={t.ink}>
                  <X className="h-5 w-5" />
                </IconButton>
              </div>
            </div>
          </div>

          {idx === last && (
            <div data-no-capture className="absolute inset-x-0 bottom-0 grid justify-items-center gap-3" style={{ padding: '0 16px max(20px, env(safe-area-inset-bottom, 0px))' }}>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={saveImage} disabled={busy !== null} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold" style={{ background: t.accent, color: t.bg }}>
                  {busy === 'image' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Save image
                </button>
                <button type="button" onClick={() => go(0)} className="inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold" style={{ borderColor: t.sub, color: t.ink }}>
                  <RotateCcw className="h-4 w-4" /> Watch again
                </button>
              </div>
              {owner && (
                <button type="button" onClick={signOut} className="inline-flex items-center gap-1.5 text-xs underline-offset-4 hover:underline" style={{ color: t.sub }}>
                  <LogOut className="h-3.5 w-3.5" /> Log out on this device
                </button>
              )}
            </div>
          )}

          <p className="sr-only" aria-live="polite">{`Card ${idx + 1} of ${slides.length}: ${slide.label}${paused ? ', paused' : ''}`}</p>
        </motion.div>

        <button type="button" onClick={next} disabled={idx === last} aria-label="Next card" className="hidden h-12 w-12 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30 sm:grid">
          <ChevronRight className="h-6 w-6" />
        </button>
      </motion.div>
    </MotionConfig>
  );
};

export default WrappedPage;

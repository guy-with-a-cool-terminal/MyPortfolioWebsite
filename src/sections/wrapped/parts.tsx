import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Landmark, Month } from '@/lib/wrapped/compute';
import { fmtShort } from '@/lib/wrapped/compute';

// ---- Card themes ---------------------------------------------------------------
// Built from the site's Deep Slate Comfort tokens: slate ground, cyan primary,
// violet secondary, pink accent, plus the dashboard's reserved good/warning
// colours, used here only for cards that are literally about a climb or a fall.
export interface Theme { bg: string; ink: string; sub: string; accent: string; mute: string }
export const THEMES = {
  night: { bg: '#14181f', ink: '#f4f4f6', sub: '#9da3af', accent: '#0dccf2', mute: '#2a303c' },
  cyan: { bg: '#0dccf2', ink: '#071318', sub: '#0b3a46', accent: '#14181f', mute: '#64dcf5' },
  violet: { bg: '#4b2ea3', ink: '#f6f2ff', sub: '#c9bcf2', accent: '#0dccf2', mute: '#6a4fc0' },
  pink: { bg: '#ea3e94', ink: '#1a0710', sub: '#5c1236', accent: '#ffffff', mute: '#f17ab5' },
  climb: { bg: '#1f9463', ink: '#04140c', sub: '#0b3d27', accent: '#f4f4f6', mute: '#4fb388' },
  fall: { bg: '#e9730c', ink: '#1c0c00', sub: '#5a2a03', accent: '#ffffff', mute: '#f19a4e' },
  ember: { bg: '#231109', ink: '#fbe9dc', sub: '#c99a7a', accent: '#e9730c', mute: '#3d2014' },
} satisfies Record<string, Theme>;

export const DISPLAY = '"Bricolage Grotesque", "Space Grotesk", system-ui, sans-serif';

// A round monogram badge, standing in for a profile photo.
export const Monogram: React.FC<{ name: string; size: string; bg: string; ink: string }> = ({ name, size, bg, ink }) => (
  <span className="inline-grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: bg, color: ink, fontFamily: DISPLAY, fontWeight: 800, fontSize: `calc(${size} * 0.5)`, lineHeight: 1 }} aria-hidden>
    {name.slice(0, 1).toUpperCase()}
  </span>
);

// ---- Motion helpers ------------------------------------------------------------
export const Reveal: React.FC<{ delay?: number; className?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({ delay = 0, className, style, children }) => (
  <motion.div
    className={className}
    style={style}
    initial={{ opacity: 0, y: 28 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
  >
    {children}
  </motion.div>
);

export function useCountUp(value: number, duration = 1100, delay = 250) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setV(value); return; }
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / duration));
      setV(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, delay, reduce]);
  return v;
}

// The hero figure. Sized in container units so it fills the card width without
// overflowing: shorter strings get bigger, the way Wrapped fills the frame with one
// number. Widths are approximate advance widths (in em) of Bricolage Grotesque 800.
const GLYPH: Record<string, number> = { '%': 0.98, '−': 0.62, '-': 0.45, '×': 0.6, ',': 0.26, '.': 0.26, ' ': 0.25 };
const textEm = (s: string) => [...s].reduce((w, ch) => w + (GLYPH[ch] ?? (/\d/.test(ch) ? 0.56 : 0.53)), 0);
export const Big: React.FC<{ text: string; color?: string; max?: number }> = ({ text, color, max = 38 }) => (
  <div
    style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: `${Math.min(max, 82 / Math.max(textEm(text), 0.5))}cqw`, lineHeight: 0.86, letterSpacing: '-0.04em', color, fontVariationSettings: '"opsz" 96', whiteSpace: 'nowrap' }}
  >
    {text}
  </div>
);

export const CountBig: React.FC<{ value: number; format?: (n: number) => string; color?: string; max?: number }> = ({ value, format = (n) => Math.round(n).toLocaleString('en-GB'), color, max }) => {
  const v = useCountUp(value);
  // Reserve the final width so the layout doesn't jump while counting.
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ visibility: 'hidden' }} aria-hidden><Big text={format(value)} max={max} /></div>
      <div style={{ position: 'absolute', inset: 0 }} aria-label={format(value)}><Big text={format(v)} color={color} max={max} /></div>
    </div>
  );
};

// ---- The footpath motif --------------------------------------------------------
// A dotted trail that walks across each card. The dots march slowly along it.
const TRAILS = [
  'M-10 150 C 20 118, 42 172, 62 128 S 96 86, 112 108',
  'M112 22 C 82 44, 70 8, 44 36 S 8 64, -12 44',
  'M-12 36 C 24 66, 52 18, 72 56 S 92 124, 112 96',
  'M-12 168 C 28 148, 30 108, 56 120 S 88 162, 112 140',
];
export const Trail: React.FC<{ variant?: number; color: string; opacity?: number }> = ({ variant = 0, color, opacity = 0.55 }) => {
  const reduce = useReducedMotion();
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 178" preserveAspectRatio="none" aria-hidden>
      <motion.path
        d={TRAILS[variant % TRAILS.length]}
        fill="none"
        stroke={color}
        strokeOpacity={opacity}
        strokeWidth={7}
        strokeLinecap="round"
        strokeDasharray="0.01 16"
        vectorEffect="non-scaling-stroke"
        initial={{ strokeDashoffset: 0 }}
        animate={reduce ? undefined : { strokeDashoffset: -160 }}
        transition={{ duration: 14, ease: 'linear', repeat: Infinity }}
      />
    </svg>
  );
};

// ---- Charts --------------------------------------------------------------------
const MONTH_INITIAL = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const KIND_COLOR = { climb: '#22a06b', fall: '#e9730c', event: '#9da3af' } as const;

// Rolling 14-day activity as one line, with numbered landmarks listed underneath
// (a numbered list instead of in-chart labels, so nothing collides on a phone).
export const PathChart: React.FC<{ rolling: number[]; from: string; landmarks: Landmark[]; theme: Theme }> = ({ rolling, from, landmarks, theme }) => {
  const W = 300, H = 150, L = 16, R = 6, T = 10, B = 20, n = rolling.length;
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / 14) * (H - T - B);
  const d = rolling.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const idx = (iso: string) => Math.round((Date.parse(iso) - Date.parse(from)) / 864e5);
  const months: { i: number; m: number }[] = [];
  for (let i = 0; i < n; i++) {
    const dt = new Date(Date.parse(from) + i * 864e5);
    if (dt.getUTCDate() === 1) months.push({ i, m: dt.getUTCMonth() });
  }
  const marks = landmarks.filter((l) => idx(l.date) >= 0 && idx(l.date) < n);
  return (
    <div className="flex flex-col" style={{ gap: '4cqw' }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Days with work in the trailing 14 days, across the year">
        {[0, 7, 14].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={theme.mute} strokeWidth={0.75} />
            <text x={L - 4} y={y(v) + 3} textAnchor="end" fontSize={8} fill={theme.sub}>{v}</text>
          </g>
        ))}
        {months.map(({ i, m }) => (
          <text key={i} x={x(i) + 2} y={H - 6} fontSize={8} fill={theme.sub}>{MONTH_INITIAL[m]}</text>
        ))}
        <motion.path d={`${d} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={theme.accent} initial={{ opacity: 0 }} animate={{ opacity: 0.12 }} transition={{ delay: 1.6, duration: 0.8 }} />
        <motion.path d={d} fill="none" stroke={theme.accent} strokeWidth={1.75} strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, ease: 'easeInOut', delay: 0.3 }} />
        {marks.map((l, k) => {
          const i = idx(l.date);
          return (
            <motion.g key={l.date + l.label} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 + (i / n) * 2.2 }} style={{ transformOrigin: `${x(i)}px ${y(rolling[i])}px` }}>
              <circle cx={x(i)} cy={y(rolling[i])} r={6} fill={KIND_COLOR[l.kind]} stroke={theme.bg} strokeWidth={1.5} />
              <text x={x(i)} y={y(rolling[i]) + 2.6} textAnchor="middle" fontSize={7} fontWeight={700} fill={theme.bg}>{k + 1}</text>
            </motion.g>
          );
        })}
      </svg>
      <ol className="grid" style={{ gap: '1.6cqw', fontSize: '3.5cqw', lineHeight: 1.25 }}>
        {marks.map((l, k) => (
          <motion.li key={l.date + l.label} className="flex items-baseline" style={{ gap: '2.4cqw' }} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 2.4 + k * 0.12 }}>
            <span className="inline-flex shrink-0 items-center justify-center rounded-full font-bold" style={{ width: '4.6cqw', height: '4.6cqw', fontSize: '2.7cqw', background: KIND_COLOR[l.kind], color: theme.bg }}>{k + 1}</span>
            <span style={{ color: theme.sub, minWidth: '13cqw' }}>{fmtShort(l.date)}</span>
            <span style={{ color: theme.ink }}>{l.label}</span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
};

// Commits per month, one bar each. Peak months in the accent, months right after
// a drop in the fall colour, everything else recessive.
export const MonthBars: React.FC<{ months: Month[]; peak: string[]; dropped: string[]; theme: Theme }> = ({ months, peak, dropped, theme }) => {
  const W = 300, H = 170, T = 16, B = 18, gap = 4;
  const max = Math.max(...months.map((m) => m.commits));
  const bw = (W - gap * (months.length - 1)) / months.length;
  const lo = months.reduce((a, b) => (b.commits < a.commits ? b : a));
  const hi = months.reduce((a, b) => (b.commits > a.commits ? b : a));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Commits per month">
      <line x1={0} x2={W} y1={H - B} y2={H - B} stroke={theme.mute} strokeWidth={0.75} />
      {months.map((m, k) => {
        const h = Math.max(2, (m.commits / max) * (H - T - B));
        const fill = peak.includes(m.key) ? theme.accent : dropped.includes(m.key) ? '#e9730c' : theme.mute;
        const xx = k * (bw + gap);
        return (
          <g key={m.key}>
            <motion.rect x={xx} width={bw} rx={3} fill={fill} initial={{ height: 0, y: H - B }} animate={{ height: h, y: H - B - h }} transition={{ delay: 0.3 + k * 0.07, duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} />
            <text x={xx + bw / 2} y={H - 5} textAnchor="middle" fontSize={8} fill={theme.sub}>{m.label[0]}</text>
            {(m === hi || m === lo) && (
              <motion.text x={xx + bw / 2} y={H - B - h - 4} textAnchor="middle" fontSize={8} fontWeight={600} fill={theme.ink} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}>{m.commits}</motion.text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

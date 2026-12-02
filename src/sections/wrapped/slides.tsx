import React from 'react';
import { motion } from 'framer-motion';
import type { Wrapped } from '@/lib/wrapped/compute';
import { fmtDay, fmtShort } from '@/lib/wrapped/compute';
import type { WrappedNotes, WrappedPerson } from '@/data/wrapped';
import { Big, CountBig, DISPLAY, Monogram, MonthBars, PathChart, Reveal, THEMES, Theme } from './parts';

// trail: which footpath motif to draw, or null on text-heavy cards where it would cross the copy.
export interface Slide { id: string; theme: Theme; trail: number | null; duration: number; label: string; node: React.ReactNode }

const pct = (x: number) => `${Math.round(x * 100)}%`;
const one = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

// ---- Type scale (container units: 1cqw = 1% of the card's width) ----------------
const Eyebrow: React.FC<{ t: Theme; children: React.ReactNode; delay?: number }> = ({ t, children, delay = 0 }) => (
  <Reveal delay={delay}><p style={{ color: t.sub, fontSize: '3.5cqw', letterSpacing: '0.09em', fontWeight: 600, textTransform: 'uppercase' }}>{children}</p></Reveal>
);
const Head: React.FC<{ t: Theme; children: React.ReactNode; delay?: number; size?: number }> = ({ t, children, delay = 0.1, size = 9.5 }) => (
  <Reveal delay={delay}><h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: `${size}cqw`, lineHeight: 1.02, letterSpacing: '-0.025em', color: t.ink, textWrap: 'balance' } as React.CSSProperties}>{children}</h2></Reveal>
);
const Body: React.FC<{ t: Theme; children: React.ReactNode; delay?: number }> = ({ t, children, delay = 0.9 }) => (
  <Reveal delay={delay}><p style={{ color: t.ink, fontSize: '4.6cqw', lineHeight: 1.38, maxWidth: '72cqw', opacity: 0.92 }}>{children}</p></Reveal>
);
const Rows: React.FC<{ t: Theme; rows: [string, string][]; delay?: number }> = ({ t, rows, delay = 1.1 }) => (
  <div className="grid" style={{ gap: '2.6cqw' }}>
    {rows.map(([k, v], i) => (
      <Reveal key={k} delay={delay + i * 0.15}>
        <div className="flex items-baseline justify-between" style={{ gap: '4cqw', borderTop: `1px solid ${t.mute}`, paddingTop: '2.4cqw', fontSize: '4.1cqw' }}>
          <span style={{ color: t.sub }}>{k}</span>
          <span style={{ color: t.ink, fontWeight: 600, textAlign: 'right' }}>{v}</span>
        </div>
      </Reveal>
    ))}
  </div>
);
// Content area: leaves room at the top for the progress bar and buttons.
const Frame: React.FC<{ children: React.ReactNode; justify?: 'center' | 'end' | 'between'; bottom?: string }> = ({ children, justify = 'center', bottom = '9cqw' }) => (
  <div className="relative flex h-full flex-col" style={{ padding: `19cqw 7.5cqw ${bottom}`, gap: '5cqw', justifyContent: justify === 'between' ? 'space-between' : justify === 'end' ? 'flex-end' : 'center' }}>
    {children}
  </div>
);

export function buildSlides(w: Wrapped, notes: WrappedNotes | undefined, me: WrappedPerson): Slide[] {
  const T = THEMES;
  const s: (Slide | null)[] = [];
  const range = `${fmtDay(w.from)} – ${fmtDay(w.to)}`;
  const peakName = w.peak.from.key === w.peak.to.key ? w.peak.from.long : `${w.peak.from.long} – ${w.peak.to.long}`;

  // 1. Intro
  s.push({
    id: 'intro', theme: T.night, trail: 0, duration: 5500, label: 'Intro',
    node: (
      <Frame justify="between">
        <Reveal>
          <div className="flex items-center" style={{ gap: '3cqw' }}>
            <Monogram name={me.name} size="11cqw" bg={T.night.accent} ink={T.night.bg} />
            <div className="grid" style={{ gap: '0.6cqw' }}>
              <span style={{ color: T.night.ink, fontSize: '4.2cqw', fontWeight: 600 }}>{me.fullName}</span>
              <span style={{ color: T.night.sub, fontSize: '3.4cqw' }}>{range}</span>
            </div>
          </div>
        </Reveal>
        <div className="grid" style={{ gap: '2cqw' }}>
          <Reveal delay={0.15}><Big text={me.name} color={T.night.accent} max={34} /></Reveal>
          <Head t={T.night} size={14} delay={0.35}>Wrapped <span style={{ color: T.night.sub }}>{w.year}</span></Head>
        </div>
        <div className="grid" style={{ gap: '4cqw' }}>
          <Body t={T.night} delay={0.7}>{me.name}, this is your {w.year} in commits and tasks. The climbs, the falls, and where you stand right now.</Body>
          <Reveal delay={1.1}><p style={{ color: T.night.sub, fontSize: '3.6cqw' }}>Tap the right side to move on, the left to go back. Hold to pause.</p></Reveal>
        </div>
      </Frame>
    ),
  });

  // 2. Days showed up
  s.push({
    id: 'days', theme: T.cyan, trail: 1, duration: 6500, label: 'Days with work',
    node: (
      <Frame>
        <Eyebrow t={T.cyan}>{me.name}, you showed up on</Eyebrow>
        <CountBig value={w.total.active} color={T.cyan.ink} />
        <Head t={T.cyan} delay={0.6}>days</Head>
        <Body t={T.cyan}>{pct(w.total.share)} of the {w.total.days} days so far. A day counts when it has a commit or a finished task.</Body>
      </Frame>
    ),
  });

  // 3. Commits and tasks
  s.push({
    id: 'commits', theme: T.violet, trail: 2, duration: 6500, label: 'Commits',
    node: (
      <Frame>
        <Eyebrow t={T.violet}>You pushed</Eyebrow>
        <CountBig value={w.total.commits} color={T.violet.ink} />
        <Head t={T.violet} delay={0.6}>commits</Head>
        <Rows t={T.violet} delay={1} rows={[
          ['Tasks finished', w.total.tasks.toLocaleString('en-GB')],
          ['Biggest day', `${fmtDay(w.biggestDay.date)}, ${w.biggestDay.commits} commits`],
          ['Private repos', 'included'],
        ]} />
      </Frame>
    ),
  });

  // 4. Longest streak
  s.push({
    id: 'streak', theme: T.pink, trail: 3, duration: 7000, label: 'Longest streak',
    node: (
      <Frame>
        <Eyebrow t={T.pink}>Your longest run</Eyebrow>
        <CountBig value={w.streak.n} color={T.pink.ink} />
        <Head t={T.pink} delay={0.6}>days straight</Head>
        <Reveal delay={0.9}>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: '1.8cqw', maxWidth: '64cqw' }}>
            {Array.from({ length: w.streak.n }, (_, i) => (
              <motion.span key={i} className="block rounded-full" style={{ aspectRatio: '1', background: T.pink.ink }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1 + i * 0.035, type: 'spring', stiffness: 420, damping: 18 }} />
            ))}
          </div>
        </Reveal>
        <Body t={T.pink} delay={2}>{fmtDay(w.streak.from)} to {fmtDay(w.streak.to)}.</Body>
      </Frame>
    ),
  });

  // 5. Weekly rhythm
  s.push({
    id: 'rhythm', theme: T.night, trail: null, duration: 7000, label: 'Weekly rhythm',
    node: (
      <Frame>
        <Eyebrow t={T.night}>Your day is</Eyebrow>
        <Reveal delay={0.15}><Big text={w.bestWeekday.label} color={T.night.accent} max={22} /></Reveal>
        <Body t={T.night} delay={0.5}>{w.bestWeekday.active} of {w.bestWeekday.total} {w.bestWeekday.label}s had work. {w.restWeekday.label} is the one you rest: {w.restWeekday.active} of {w.restWeekday.total}.</Body>
        <div className="grid" style={{ gap: '2.2cqw' }}>
          {w.weekdays.map((d, i) => (
            <div key={d.label} className="grid items-center" style={{ gridTemplateColumns: '12cqw 1fr 12cqw', gap: '3cqw', fontSize: '3.6cqw' }}>
              <span style={{ color: T.night.sub }}>{d.label.slice(0, 3)}</span>
              <span className="relative block overflow-hidden" style={{ height: '2.6cqw', background: T.night.mute, borderRadius: '0 4px 4px 0' }}>
                <motion.span className="absolute inset-y-0 left-0 block" style={{ background: d === w.bestWeekday ? T.night.accent : '#5d6573', borderRadius: '0 4px 4px 0' }} initial={{ width: 0 }} animate={{ width: `${(d.active / d.total) * 100}%` }} transition={{ delay: 0.9 + i * 0.08, duration: 0.6 }} />
              </span>
              <span className="text-right" style={{ color: T.night.ink, fontVariantNumeric: 'tabular-nums' }}>{pct(d.active / d.total)}</span>
            </div>
          ))}
        </div>
      </Frame>
    ),
  });

  // 6. Top projects
  if (w.projects.length) s.push({
    id: 'projects', theme: T.violet, trail: null, duration: 8000, label: 'Top projects',
    node: (
      <Frame>
        <Eyebrow t={T.violet}>Where the days went</Eyebrow>
        <Head t={T.violet}>Your top projects</Head>
        <ol className="grid" style={{ gap: '3.4cqw' }}>
          {w.projects.map((p, i) => (
            <Reveal key={p.name} delay={0.6 + i * 0.25}>
              <li className="grid items-baseline" style={{ gridTemplateColumns: '9cqw 1fr auto', gap: '3cqw', borderTop: i ? `1px solid ${T.violet.mute}` : 'none', paddingTop: i ? '3cqw' : 0 }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: i ? '6cqw' : '9cqw', color: T.violet.accent }}>{i + 1}</span>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: i ? '5.6cqw' : '8cqw', color: T.violet.ink, lineHeight: 1.05 }}>{p.name}</span>
                <span style={{ color: T.violet.sub, fontSize: '3.6cqw', whiteSpace: 'nowrap' }}>{p.days} days</span>
              </li>
            </Reveal>
          ))}
        </ol>
      </Frame>
    ),
  });

  // 7. The path
  s.push({
    id: 'path', theme: T.night, trail: null, duration: 11000, label: 'The year as a path',
    node: (
      <Frame>
        <Eyebrow t={T.night}>Your year, as a footpath</Eyebrow>
        <Head t={T.night} size={8}>Days with work, out of the last 14</Head>
        <PathChart rolling={w.rolling} from={w.from} landmarks={w.landmarks} theme={T.night} />
      </Frame>
    ),
  });

  // 8. Months
  s.push({
    id: 'months', theme: T.night, trail: null, duration: 8000, label: 'Month by month',
    node: (
      <Frame>
        <Eyebrow t={T.night}>Month by month</Eyebrow>
        <Head t={T.night} size={8}>Commits each month</Head>
        <MonthBars months={w.months} peak={w.months.filter((m) => m.key >= w.peak.from.key && m.key <= w.peak.to.key).map((m) => m.key)} dropped={w.drops.map((d) => d.to.key)} theme={T.night} />
        <Reveal delay={1.2}>
          <div className="flex flex-wrap" style={{ gap: '2cqw 5cqw', fontSize: '3.4cqw', color: T.night.sub }}>
            <span className="inline-flex items-center" style={{ gap: '1.6cqw' }}><i className="inline-block rounded-sm" style={{ width: '3cqw', height: '3cqw', background: T.night.accent }} />Peak</span>
            <span className="inline-flex items-center" style={{ gap: '1.6cqw' }}><i className="inline-block rounded-sm" style={{ width: '3cqw', height: '3cqw', background: '#e9730c' }} />Fell 40%+ on the month before</span>
          </div>
        </Reveal>
      </Frame>
    ),
  });

  // 9. Peak
  s.push({
    id: 'peak', theme: T.climb, trail: 0, duration: 7000, label: 'Your peak',
    node: (
      <Frame>
        <Eyebrow t={T.climb}>Your peak · {peakName}</Eyebrow>
        <CountBig value={w.peak.stats.cpd} format={one} color={T.climb.ink} />
        <Head t={T.climb} delay={0.6}>commits a day</Head>
        <Rows t={T.climb} rows={[
          ['Days with work', pct(w.peak.stats.share)],
          ['Pace vs the rest of the year', `${one(w.peak.times)}×`],
        ]} />
      </Frame>
    ),
  });

  // 10. The cost of the peak
  s.push({
    id: 'cost', theme: T.ember, trail: 1, duration: 7500, label: 'What the peak cost',
    node: (
      <Frame>
        <Eyebrow t={T.ember}>What the peak cost</Eyebrow>
        <CountBig value={w.peak.stats.restPerWeek} format={one} color={T.ember.accent} />
        <Head t={T.ember} delay={0.6}>rest days a week</Head>
        <Rows t={T.ember} rows={[
          ['Weekend days worked', `${w.peak.stats.weekendWorked} of ${w.peak.stats.weekendTotal}`],
          ['Days over 40 commits', String(w.peak.stats.heavyDays)],
          ['Rest of the year', `${one(w.peak.restOfYear.restPerWeek)} rest days a week`],
        ]} />
      </Frame>
    ),
  });

  // 11. The biggest drop
  const drop = w.drops[0];
  if (drop) s.push({
    id: 'drop', theme: T.fall, trail: 2, duration: 7000, label: 'The biggest drop',
    node: (
      <Frame>
        <Eyebrow t={T.fall}>Then it dropped</Eyebrow>
        <Reveal delay={0.15}><Big text={`−${Math.round(-drop.pct * 100)}%`} color={T.fall.ink} /></Reveal>
        <Head t={T.fall} delay={0.5}>{drop.from.long} to {drop.to.long}</Head>
        <Body t={T.fall}>
          {drop.from.commits} commits, then {drop.to.commits}.
          {w.abandoned && w.abandoned.month === drop.to.long ? ` And ${w.abandoned.count} tasks planned for ${w.abandoned.month} were never started.` : ''}
        </Body>
      </Frame>
    ),
  });

  // 12. Other slips
  const slips: [string, string][] = [
    ...w.drops.slice(1).map((d): [string, string] => [`${d.to.long}`, `commits fell ${Math.round(-d.pct * 100)}% on ${d.from.long} (${d.from.commits} → ${d.to.commits})`]),
    ...(w.planning ? [[w.planning.month.long, `${w.planning.late} of ${w.planning.dated} dated tasks finished late`] as [string, string]] : []),
    ...(w.learning.faded && w.learning.last ? [['Learning', `${w.learning.total} tasks, the last on ${fmtDay(w.learning.last)}. None since.`] as [string, string]] : []),
    ...(w.abandoned && (!drop || w.abandoned.month !== drop.to.long) ? [[w.abandoned.month, `${w.abandoned.count} planned tasks never started`] as [string, string]] : []),
  ];
  if (slips.length) s.push({
    id: 'slips', theme: T.night, trail: null, duration: 8500, label: 'Where else it slipped',
    node: (
      <Frame>
        <Eyebrow t={T.night}>Where else it slipped</Eyebrow>
        <div className="grid" style={{ gap: '5cqw' }}>
          {slips.map(([k, v], i) => (
            <Reveal key={k + v} delay={0.3 + i * 0.3}>
              <div className="grid" style={{ gap: '1.4cqw', borderLeft: '3px solid #e9730c', paddingLeft: '4cqw' }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '7cqw', color: T.night.ink, lineHeight: 1.05 }}>{k}</span>
                <span style={{ color: T.night.sub, fontSize: '4.2cqw', lineHeight: 1.35 }}>{v}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </Frame>
    ),
  });

  // 13. Comeback
  const cb = w.comeback;
  if (cb) s.push({
    id: 'comeback', theme: T.climb, trail: 1, duration: 7000, label: 'Best comeback',
    node: (
      <Frame>
        <Eyebrow t={T.climb}>Your best comeback</Eyebrow>
        <CountBig value={cb.factor} format={(n) => `${one(n)}×`} color={T.climb.ink} />
        <Head t={T.climb} delay={0.6}>{cb.from.long} to {cb.to.long}</Head>
        <Body t={T.climb}>{cb.from.commits} commits in {cb.from.long}. {cb.to.commits} in {cb.to.long}. You've come back from a low before, {me.name}.</Body>
      </Frame>
    ),
  });

  // 14. Focus
  const f = w.focus;
  if (f.peak.top && f.peak.share - f.recent.share >= 0.15) s.push({
    id: 'focus', theme: T.violet, trail: 3, duration: 7500, label: 'Focus',
    node: (
      <Frame>
        <Eyebrow t={T.violet}>At your peak</Eyebrow>
        <CountBig value={Math.round(f.peak.share * 100)} format={(n) => `${Math.round(n)}%`} color={T.violet.ink} />
        <Head t={T.violet} delay={0.6}>of project days went to {f.peak.top}</Head>
        <Rows t={T.violet} delay={1.1} rows={[
          ['Last six weeks', pct(f.recent.share)],
          ['Top project lately', f.recent.top ?? '–'],
          ['Projects in that time', String(f.recent.projects)],
        ]} />
      </Frame>
    ),
  });

  // 15. Personality
  s.push({
    id: 'type', theme: T.pink, trail: 0, duration: 8000, label: 'Your work type',
    node: (
      <Frame>
        <Eyebrow t={T.pink}>{me.name}, your work type is</Eyebrow>
        <Reveal delay={0.2}><Big text={w.personality.name} color={T.pink.ink} max={17} /></Reveal>
        <Body t={T.pink} delay={0.6}>{w.personality.line}</Body>
        <ul className="grid" style={{ gap: '2.4cqw' }}>
          {w.personality.reasons.map((r, i) => (
            <Reveal key={r} delay={1 + i * 0.2}>
              <li style={{ fontSize: '4.1cqw', color: T.pink.ink, borderTop: `1px solid ${T.pink.mute}`, paddingTop: '2.4cqw' }}>{r}</li>
            </Reveal>
          ))}
        </ul>
      </Frame>
    ),
  });

  // 16. Where you stand
  const vColor = w.verdict.label === 'Recovering' ? '#22a06b' : w.verdict.label === 'Sliding' ? '#e9730c' : T.night.accent;
  s.push({
    id: 'verdict', theme: T.night, trail: null, duration: 8500, label: 'Where you stand',
    node: (
      <Frame>
        <Eyebrow t={T.night}>Right now, {me.name}, you're</Eyebrow>
        <Reveal delay={0.2}><Big text={w.verdict.label} color={vColor} max={24} /></Reveal>
        <Body t={T.night} delay={0.6}>{w.verdict.line}</Body>
        <Reveal delay={1.1}>
          <div className="grid grid-cols-3" style={{ gap: '4cqw', borderTop: `1px solid ${T.night.mute}`, paddingTop: '3cqw' }}>
            {([
              ['Last 6 weeks', w.verdict.recent, vColor],
              ['6 weeks before', w.verdict.previous, T.night.ink],
              ['Peak', w.peak.stats, T.night.ink],
            ] as const).map(([k, v, c]) => (
              <div key={k} className="grid content-start" style={{ gap: '1cqw' }}>
                <span style={{ color: T.night.sub, fontSize: '3.2cqw' }}>{k}</span>
                <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: '8.5cqw', lineHeight: 1, color: c }}>{one(v.cpd)}</span>
                <span style={{ color: T.night.sub, fontSize: '3.2cqw', lineHeight: 1.3 }}>a day, {pct(v.share)} of days</span>
              </div>
            ))}
          </div>
        </Reveal>
      </Frame>
    ),
  });

  // 17. Blind spots
  if (notes?.blindSpots.length) s.push({
    id: 'blind', theme: T.night, trail: null, duration: 8500, label: 'What this can’t see',
    node: (
      <Frame>
        <Eyebrow t={T.night}>What this can't see</Eyebrow>
        <div className="grid" style={{ gap: '4.4cqw' }}>
          {notes.blindSpots.map((b, i) => (
            <Reveal key={b.title} delay={0.3 + i * 0.25}>
              <div className="grid" style={{ gap: '1cqw' }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: '5.6cqw', color: T.night.ink }}>{b.title}</span>
                <span style={{ color: T.night.sub, fontSize: '3.9cqw', lineHeight: 1.35 }}>{b.body}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </Frame>
    ),
  });

  // 18. Targets
  if (w.targets.length) s.push({
    id: 'next', theme: T.cyan, trail: null, duration: 9000, label: 'What would count as a climb',
    node: (
      <Frame>
        <Eyebrow t={T.cyan}>What would count as a climb</Eyebrow>
        <div className="grid" style={{ gap: '5cqw' }}>
          {w.targets.map((g, i) => (
            <Reveal key={g.title} delay={0.3 + i * 0.3}>
              <div className="grid" style={{ gap: '1.6cqw' }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: '7.2cqw', lineHeight: 1.02, color: T.cyan.ink }}>{g.title}</span>
                <span style={{ color: T.cyan.sub, fontSize: '4cqw', lineHeight: 1.35 }}>{g.detail}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </Frame>
    ),
  });

  // 19. Summary (the card made for sharing)
  const tile = (k: string, v: string, accent?: string) => (
    <div className="grid content-start" style={{ gap: '1cqw', borderTop: `1px solid ${T.night.mute}`, paddingTop: '2.6cqw' }}>
      <span style={{ color: T.night.sub, fontSize: '3.2cqw', letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 600 }}>{k}</span>
      <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: v.length > 12 ? '5cqw' : v.length > 7 ? '6.4cqw' : '8.4cqw', lineHeight: 1, color: accent ?? T.night.ink, overflowWrap: 'anywhere' }}>{v}</span>
    </div>
  );
  s.push({
    id: 'summary', theme: T.night, trail: null, duration: 0, label: 'Summary',
    node: (
      <Frame justify="between" bottom="calc(9cqw + 104px)">
        <div className="grid" style={{ gap: '3cqw' }}>
          <Reveal>
            <div className="flex items-center" style={{ gap: '3cqw' }}>
              <Monogram name={me.name} size="13cqw" bg={T.night.accent} ink={T.night.bg} />
              <div className="grid" style={{ gap: '0.6cqw' }}>
                <span style={{ color: T.night.ink, fontSize: '4.4cqw', fontWeight: 600 }}>{me.fullName}</span>
                <span style={{ color: T.night.sub, fontSize: '3.4cqw' }}>{range}</span>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.1}><div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: '13.5cqw', lineHeight: 0.92, letterSpacing: '-0.04em', color: T.night.ink }}>{me.name} <span style={{ color: T.night.accent }}>Wrapped</span> <span style={{ color: T.night.sub }}>{w.year}</span></div></Reveal>
        </div>
        <Reveal delay={0.4}>
          <div className="grid grid-cols-2" style={{ gap: '5cqw 6cqw' }}>
            {tile('Days with work', String(w.total.active))}
            {tile('Commits', w.total.commits.toLocaleString('en-GB'))}
            {tile('Longest streak', `${w.streak.n} days`)}
            {tile('Top project', w.projects[0]?.name ?? '–')}
            {tile('Work type', w.personality.name.replace(/^The /, ''), '#ea3e94')}
            {tile('Right now', w.verdict.label, vColor)}
          </div>
        </Reveal>
        <Reveal delay={0.8}>
          <div className="grid" style={{ gap: '1.4cqw' }}>
            <p style={{ color: T.night.ink, fontSize: '4.4cqw', fontWeight: 600 }}>That's your {w.year}, {me.name}.</p>
            <p style={{ color: T.night.sub, fontSize: '3.3cqw' }}>{me.site}/wrapped · data to {fmtShort(w.to)}</p>
          </div>
        </Reveal>
      </Frame>
    ),
  });

  return s.filter(Boolean) as Slide[];
}

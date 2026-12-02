// Everything /wrapped says is computed here from the raw snapshot written by
// scripts/build-wrapped.mjs. No hand-typed numbers in the slides: if a card states
// a figure, it comes from this file, so re-running the script keeps every card true.
//
// Tone rule: these functions report what happened. A drop is reported as a drop,
// a comeback as a comeback; nothing is softened or rounded in your favour.

export interface RawWrapped {
  year: number;
  from: string; // YYYY-MM-DD
  to: string;
  generatedAt: string;
  commits: number[]; // per day, index 0 = `from`
  tasks: { d: string; cat: string; project: string | null; due: string | null }[]; // completed tasks
  open: { due: string; status: string }[]; // Not Started / Postponed
}

export interface Day { i: number; iso: string; dow: number; commits: number; tasks: number; on: boolean }
export interface Run { n: number; from: string; to: string }
export interface Window {
  days: number; active: number; share: number; commits: number; cpd: number;
  restPerWeek: number; weekendWorked: number; weekendTotal: number; heavyDays: number;
}
export interface Month extends Window { key: string; label: string; long: string; tasks: number; late: number; dated: number }
export interface Week { from: string; to: string; full: boolean; commits: number; active: number }
export interface Landmark { date: string; kind: 'climb' | 'fall' | 'event'; label: string }
export type VerdictLabel = 'Recovering' | 'Holding' | 'Sliding';

export interface Wrapped {
  year: number; from: string; to: string; generatedAt: string;
  days: Day[];
  total: Window & { tasks: number };
  streak: Run; gap: Run;
  biggestDay: { date: string; commits: number };
  months: Month[];
  weeks: Week[];
  rolling: number[]; // days with work in the trailing 14 days
  weekdays: { label: string; active: number; total: number }[];
  bestWeekday: { label: string; active: number; total: number };
  restWeekday: { label: string; active: number; total: number };
  projects: { name: string; days: number }[];
  projectCount: number;
  peak: { from: Month; to: Month; stats: Window; restOfYear: Window; times: number };
  drops: { from: Month; to: Month; pct: number }[]; // month-on-month drops of 40%+, biggest first
  comeback: { from: Month; to: Month; factor: number } | null;
  planning: { month: Month; late: number; dated: number } | null;
  abandoned: { month: string; count: number } | null;
  learning: { total: number; last: string | null; faded: boolean };
  verdict: { label: VerdictLabel; line: string; recent: Window & Run; previous: Window & Run };
  personality: { name: string; line: string; reasons: string[] };
  targets: { title: string; detail: string }[];
  landmarks: Landmark[];
  focus: { peak: Focus; recent: Focus };
}
export interface Focus { top: string | null; share: number; projects: number }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const fmtDay = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
export const fmtShort = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}`;
};
const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
const round1 = (x: number) => Math.round(x * 10) / 10;

function longestRun(days: Day[], pred: (d: Day) => boolean): Run {
  let best: Run = { n: 0, from: days[0]?.iso ?? '', to: days[0]?.iso ?? '' };
  let n = 0, start = '';
  for (const d of days) {
    if (pred(d)) { n++; if (n === 1) start = d.iso; if (n > best.n) best = { n, from: start, to: d.iso }; }
    else n = 0;
  }
  return best;
}

export function windowStats(days: Day[]): Window {
  const weekend = days.filter((d) => d.dow >= 5);
  const active = days.filter((d) => d.on).length;
  const commits = sum(days, (d) => d.commits);
  return {
    days: days.length, active, share: days.length ? active / days.length : 0, commits,
    cpd: days.length ? commits / days.length : 0,
    restPerWeek: days.length ? ((days.length - active) / days.length) * 7 : 0,
    weekendWorked: weekend.filter((d) => d.on).length, weekendTotal: weekend.length,
    heavyDays: days.filter((d) => d.commits >= 40).length,
  };
}

export function computeWrapped(raw: RawWrapped, notes: Landmark[] = []): Wrapped {
  const taskCount = new Map<string, number>();
  for (const t of raw.tasks) taskCount.set(t.d, (taskCount.get(t.d) ?? 0) + 1);

  const days: Day[] = raw.commits.map((c, i) => {
    const iso = addDays(raw.from, i);
    const tasks = taskCount.get(iso) ?? 0;
    return { i, iso, dow: (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7, commits: c, tasks, on: c > 0 || tasks > 0 };
  });
  const total = { ...windowStats(days), tasks: raw.tasks.length };

  const streak = longestRun(days, (d) => d.on);
  const gap = longestRun(days, (d) => !d.on);
  const big = days.reduce((m, d) => (d.commits > m.commits ? d : m), days[0]);

  // Months (only those the range covers in full count as "complete" for comparisons).
  const months: Month[] = [];
  for (let m = 0; m < 12; m++) {
    const key = `${raw.year}-${String(m + 1).padStart(2, '0')}`;
    const ds = days.filter((d) => d.iso.startsWith(key));
    if (!ds.length) continue;
    const mt = raw.tasks.filter((t) => t.d.startsWith(key));
    const dated = mt.filter((t) => t.due);
    months.push({
      ...windowStats(ds), key, label: MONTHS[m].slice(0, 3), long: MONTHS[m],
      tasks: mt.length, dated: dated.length, late: dated.filter((t) => t.d > (t.due as string)).length,
    });
  }
  const lastComplete = addDays(raw.to, 1).slice(8) === '01' ? months.length : months.length - 1;
  const complete = months.slice(0, Math.max(lastComplete, 0));

  // Weeks, Monday-start.
  const weeks: Week[] = [];
  for (const d of days) {
    if (!weeks.length || d.dow === 0) weeks.push({ from: d.iso, to: d.iso, full: false, commits: 0, active: 0 });
    const w = weeks[weeks.length - 1];
    w.to = d.iso; w.commits += d.commits; w.active += d.on ? 1 : 0;
  }
  for (const w of weeks) w.full = addDays(w.from, 6) === w.to && new Date(w.from + 'T00:00:00Z').getUTCDay() === 1;

  const rolling = days.map((_, i) => {
    const s = days.slice(Math.max(0, i - 13), i + 1);
    return (s.filter((d) => d.on).length * 14) / s.length;
  });

  const weekdays = WEEKDAYS.map((label, k) => {
    const ds = days.filter((d) => d.dow === k);
    return { label, active: ds.filter((d) => d.on).length, total: ds.length };
  });
  const byShare = [...weekdays].sort((a, b) => b.active / b.total - a.active / a.total);

  const pdays = new Map<string, Set<string>>();
  for (const t of raw.tasks) {
    if (!t.project || !['Work', 'Programming'].includes(t.cat)) continue;
    if (!pdays.has(t.project)) pdays.set(t.project, new Set());
    pdays.get(t.project)!.add(t.d);
  }
  const projects = [...pdays].map(([name, s]) => ({ name, days: s.size })).sort((a, b) => b.days - a.days);

  // Peak: the run of back-to-back complete months each at 2x+ your median month,
  // with the most commits in total. No month qualifies -> your single best month.
  const med = [...complete].sort((a, b) => a.commits - b.commits)[Math.floor(complete.length / 2)]?.commits ?? 0;
  let best: [number, number] | null = null;
  for (let i = 0; i < complete.length; i++) {
    if (complete[i].commits < med * 2) continue;
    let j = i;
    while (j + 1 < complete.length && complete[j + 1].commits >= med * 2) j++;
    const tot = sum(complete.slice(i, j + 1), (m) => m.commits);
    if (!best || tot > sum(complete.slice(best[0], best[1] + 1), (m) => m.commits)) best = [i, j];
    i = j;
  }
  if (!best) { const b = complete.indexOf([...complete].sort((a, c) => c.commits - a.commits)[0]); best = [b, b]; }
  const pFrom = complete[best[0]], pTo = complete[best[1]];
  const peakStats = windowStats(days.filter((d) => d.iso.slice(0, 7) >= pFrom.key && d.iso.slice(0, 7) <= pTo.key));
  const restOfYear = windowStats(days.filter((d) => d.iso.slice(0, 7) < pFrom.key || d.iso.slice(0, 7) > pTo.key));

  // Drops: month-on-month falls of 40% or more, from a month with a real base.
  const drops: Wrapped['drops'] = [];
  for (let i = 1; i < complete.length; i++) {
    const a = complete[i - 1], b = complete[i];
    if (a.commits >= 50 && b.commits <= a.commits * 0.6) drops.push({ from: a, to: b, pct: (b.commits - a.commits) / a.commits });
  }
  drops.sort((x, y) => x.pct - y.pct);

  // Comeback: from a dip (a month lower than the one before it) to the best month after it.
  let comeback: Wrapped['comeback'] = null;
  for (let i = 1; i < complete.length; i++) {
    if (complete[i].commits >= complete[i - 1].commits || complete[i].commits === 0) continue;
    for (let j = i + 1; j < complete.length; j++) {
      const factor = complete[j].commits / complete[i].commits;
      if (factor > 1.5 && (!comeback || factor > comeback.factor)) comeback = { from: complete[i], to: complete[j], factor };
    }
  }

  const plan = complete.filter((m) => m.dated >= 10).sort((a, b) => b.late / b.dated - a.late / a.dated)[0];
  const planning = plan && plan.late / plan.dated >= 0.25 ? { month: plan, late: plan.late, dated: plan.dated } : null;

  const openByMonth = new Map<string, number>();
  for (const o of raw.open) if (o.status === 'Not Started') openByMonth.set(o.due.slice(0, 7), (openByMonth.get(o.due.slice(0, 7)) ?? 0) + 1);
  const ab = [...openByMonth].sort((a, b) => b[1] - a[1])[0];
  const abandoned = ab && ab[1] >= 3 ? { month: MONTHS[Number(ab[0].slice(5)) - 1], count: ab[1] } : null;

  const learn = raw.tasks.filter((t) => t.cat === 'Learning');
  const lastLearn = learn.length ? learn[learn.length - 1].d : null;
  const learning = { total: learn.length, last: lastLearn, faded: !!lastLearn && lastLearn < addDays(raw.to, -90) };

  // Verdict: the last six weeks against the six before them.
  const recentDays = days.slice(-42), prevDays = days.slice(-84, -42);
  const recent = { ...windowStats(recentDays), n: recentDays.length, from: recentDays[0].iso, to: recentDays[recentDays.length - 1].iso };
  const previous = { ...windowStats(prevDays), n: prevDays.length, from: prevDays[0].iso, to: prevDays[prevDays.length - 1].iso };
  const r = previous.cpd ? recent.cpd / previous.cpd : 1;
  const label: VerdictLabel =
    r >= 1.15 && recent.share >= previous.share - 0.03 ? 'Recovering'
      : r <= 0.85 || recent.share < previous.share - 0.08 ? 'Sliding' : 'Holding';
  const vsPeak = Math.round((recent.cpd / peakStats.cpd) * 100);
  const line = label === 'Recovering'
    ? `Output is up ${Math.round((r - 1) * 100)}% on the six weeks before. Still at ${vsPeak}% of your peak pace.`
    : label === 'Sliding'
      ? `Output is down ${Math.round((1 - r) * 100)}% on the six weeks before, and at ${vsPeak}% of your peak pace.`
      : `Output is within ${Math.max(1, Math.round(Math.abs(r - 1) * 100))}% of the six weeks before. Flat, at ${vsPeak}% of your peak pace.`;

  // Personality: first rule that matches, with the numbers that triggered it.
  const weekly = weeks.filter((w) => w.full).map((w) => w.commits);
  const mean = sum(weekly, (x) => x) / Math.max(1, weekly.length);
  const cv = Math.sqrt(sum(weekly, (x) => (x - mean) ** 2) / Math.max(1, weekly.length)) / (mean || 1);
  const sortedM = [...complete].sort((a, b) => a.commits - b.commits);
  const median = sortedM[Math.floor(sortedM.length / 2)]?.commits || 1;
  const top = [...complete].sort((a, b) => b.commits - a.commits)[0];
  const peakX = top ? top.commits / median : 0;
  let personality: Wrapped['personality'];
  if (streak.n >= 21 && peakX >= 3) {
    personality = {
      name: 'The Sprinter',
      line: 'You go all in, then you pay for it.',
      reasons: [
        `A ${streak.n}-day streak, ${fmtShort(streak.from)} – ${fmtShort(streak.to)}`,
        `${top.long} ran at ${round1(peakX)}× your typical month`,
        drops[0] ? `${drops[0].to.long} fell ${Math.round(-drops[0].pct * 100)}% straight after a peak` : `Weekly output swings widely (variation ${round1(cv)})`,
      ],
    };
  } else if (total.share >= 0.85 && cv < 0.6) {
    personality = { name: 'The Marathoner', line: 'Steady, nearly every day, no big swings.', reasons: [`Work on ${Math.round(total.share * 100)}% of days`, `Low week-to-week variation (${round1(cv)})`] };
  } else if (projects.length >= 12) {
    personality = { name: 'The Explorer', line: 'Many projects, short visits.', reasons: [`${projects.length} projects logged`, `Top project: ${projects[0]?.name}`] };
  } else {
    personality = { name: 'The Builder', line: 'Showing up and shipping.', reasons: [`Work on ${Math.round(total.share * 100)}% of days`, `${total.commits.toLocaleString('en-GB')} commits`] };
  }

  // Focus: share of project-days that went to the single biggest project.
  const focusOf = (a: string, b: string) => {
    const per = new Map<string, Set<string>>();
    for (const t of raw.tasks) {
      if (t.d < a || t.d > b || !t.project || !['Work', 'Programming'].includes(t.cat)) continue;
      if (!per.has(t.project)) per.set(t.project, new Set());
      per.get(t.project)!.add(t.d);
    }
    const counts = [...per].map(([name, s]) => ({ name, n: s.size })).sort((x, y) => y.n - x.n);
    const all = sum(counts, (c) => c.n);
    return { top: counts[0]?.name ?? null, share: all ? counts[0].n / all : 0, projects: counts.length };
  };
  const monthEnd = (key: string) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7), 0)).toISOString().slice(0, 10);
  const focus = { peak: focusOf(`${pFrom.key}-01`, monthEnd(pTo.key)), recent: focusOf(recent.from, recent.to) };

  // Targets: only for what the data shows is actually weak, each checked against your own history.
  const recentFull = weeks.filter((w) => w.full).slice(-6);
  const fivePlus = recentFull.filter((w) => w.active >= 5).length;
  const peakWeeks = weeks.filter((w) => w.full && w.from.slice(0, 7) >= pFrom.key && w.to.slice(0, 7) <= pTo.key);
  const peakRest = peakWeeks.filter((w) => w.active <= 6).length;
  const targets: Wrapped['targets'] = [];
  if (fivePlus < 4) targets.push({ title: '5+ days with work, 4 weeks running', detail: `Only ${fivePlus} of your last ${recentFull.length} full weeks reached 5 days.` });
  if (focus.peak.share - focus.recent.share >= 0.15 && focus.peak.top)
    targets.push({ title: 'One main project each week', detail: `At your peak, ${Math.round(focus.peak.share * 100)}% of project days went to ${focus.peak.top}. In the last six weeks, ${Math.round(focus.recent.share * 100)}% went to your top project, across ${focus.recent.projects} projects.` });
  if (abandoned) targets.push({ title: 'Start every task you plan', detail: `${abandoned.count} tasks planned for ${abandoned.month} were never started.` });
  if (peakWeeks.length && peakRest / peakWeeks.length < 0.75)
    targets.push({ title: 'Keep a full rest day every week', detail: `During your peak only ${peakRest} of ${peakWeeks.length} full weeks had one, and the drop came right after.` });

  const landmarks: Landmark[] = [
    { date: streak.from, kind: 'climb' as const, label: `${streak.n} days straight` },
    { date: gap.from, kind: 'fall' as const, label: `Longest gap, ${gap.n} days` },
    { date: big.iso, kind: 'climb' as const, label: `${big.commits} commits in a day` },
    ...notes,
  ].sort((a, b) => a.date.localeCompare(b.date));

  return {
    year: raw.year, from: raw.from, to: raw.to, generatedAt: raw.generatedAt,
    days, total, streak, gap, biggestDay: { date: big.iso, commits: big.commits },
    months, weeks, rolling, weekdays, bestWeekday: byShare[0], restWeekday: byShare[byShare.length - 1],
    projects: projects.slice(0, 5), projectCount: projects.length,
    peak: { from: pFrom, to: pTo, stats: peakStats, restOfYear, times: restOfYear.cpd ? peakStats.cpd / restOfYear.cpd : 0 },
    drops, comeback, planning, abandoned, learning,
    verdict: { label, line, recent, previous },
    personality, targets: targets.slice(0, 3), landmarks, focus,
  };
}

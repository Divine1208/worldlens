import { useMemo, useState } from 'react';
import type { Category, NewsStory } from '../types';
import { useApp } from '../store/AppContext';
import { archiveDates } from '../lib/lifecycle';
import { daysLeftText, friendlyDate, friendlyWhen, greeting, hourHeading, hourOf } from '../lib/time';
import { StoryList, primarySource } from '../components/StoryCard';
import { Btn, Card, Chips, DaysPill, Empty, cx } from '../components/ui';
import { CATEGORY_META } from '../lib/copy';
import { OPEN_JOBS } from '../data/govtJobs';
import { activeOpportunities, daysRemaining } from '../lib/opportunities';
import { usePollProgress } from '../components/Header';

type Cat = 'all' | Category;
const CHIPS: { v: Cat; label: string }[] = [
  { v: 'all', label: 'All' },
  { v: 'india', label: 'India' },
  { v: 'markets', label: 'Money' },
  { v: 'ai-tech', label: 'Tech & AI' },
  { v: 'world', label: 'World' },
  { v: 'startups', label: 'Startups' },
];

function matches(s: NewsStory, q: string) {
  if (!q) return true;
  const hay = (s.title + ' ' + s.summary + ' ' + s.sources.map((x) => x.publisher).join(' ') + ' ' + s.concepts.join(' ')).toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/** Group stories under simple hour headings ("7 pm"). Hours with no stories are skipped. */
function HourGroups({ stories, tz }: { stories: NewsStory[]; tz: string }) {
  const groups = new Map<number, NewsStory[]>();
  [...stories]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .forEach((s) => {
      const h = hourOf(s.publishedAt, tz);
      groups.set(h, [...(groups.get(h) ?? []), s]);
    });
  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([h, list]) => (
        <section key={h} aria-label={hourHeading(h)}>
          <h3 className="mb-2 text-sm font-semibold text-stone-500">{hourHeading(h)}</h3>
          <StoryList stories={list} />
        </section>
      ))}
    </div>
  );
}

function LoadingOrEmpty() {
  const { polling, done, total } = usePollProgress();
  const { loaded, poll } = useApp();
  if (!loaded || polling)
    return (
      <div className="space-y-2" aria-label="Loading">
        <p className="text-sm text-stone-500">{polling ? `Fetching news (${done}/${total} sources)…` : 'Loading…'}</p>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-800" />
        ))}
      </div>
    );
  return (
    <Empty>
      No stories yet today. <button className="font-semibold underline" onClick={poll}>Refresh</button> to fetch the latest. If nothing shows up, some news sites may be slow
      right now — check <b>⋯ → News sources</b>. We never add made-up filler.
    </Empty>
  );
}

/* ------------------------------ HOME ------------------------------ */
export function Home() {
  const { todayStories, user, now, go, allOpps, search } = useApp();
  const tz = user.timezone;
  const [cat, setCat] = useState<Cat>('all');
  const pool = todayStories.filter((s) => matches(s, search));
  const top = [...pool].sort((a, b) => b.importance - a.importance || b.publishedAt.localeCompare(a.publishedAt))[0];
  const list = pool.filter((s) => s.id !== top?.id && (cat === 'all' || s.category === cat)).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const unread = pool.filter((s) => !user.readMap[s.id]).length;

  const closing = useMemo(() => {
    const jobs = OPEN_JOBS.map((j) => ({ id: j.id, name: j.title, d: daysRemaining(j.lastDateISO, now, tz), kind: 'job' as const }));
    const opps = activeOpportunities(allOpps, now).map((o) => ({ id: o.id, name: o.name, d: daysRemaining(o.deadlineISO, now, tz), kind: 'opp' as const }));
    return [...jobs, ...opps].filter((x) => x.d !== null && x.d >= 0).sort((a, b) => a.d! - b.d!).slice(0, 4);
  }, [allOpps, now, tz]);
  const closingWeek = closing.filter((c) => c.d! <= 7).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{greeting(now, tz)} 👋</h1>
        <p className="mt-1 text-stone-500">
          {pool.length ? `${pool.length} stories today${unread ? `, ${unread} unread` : ''}.` : 'Here’s what matters today.'}
          {closingWeek > 0 && ` ${closingWeek} deadline${closingWeek > 1 ? 's' : ''} this week.`}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {top ? (
          <Card className="p-5 md:col-span-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-orange-600">Top story</div>
            <button className="mt-2 text-left text-2xl font-bold leading-snug hover:underline" onClick={() => go({ name: 'story', id: top.id })}>
              {top.title}
            </button>
            {(top.summary || primarySource(top).summary) && <p className="mt-2 line-clamp-3 text-stone-600 dark:text-stone-300">{top.summary || primarySource(top).summary}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-stone-500">
              <span>{friendlyWhen(top.publishedAt, tz, now)}</span>·<span>{primarySource(top).publisher}{top.sources.length > 1 ? ` + ${top.sources.length - 1} more` : ''}</span>
              <Btn variant="primary" className="ml-auto" onClick={() => go({ name: 'story', id: top.id })}>Read</Btn>
            </div>
          </Card>
        ) : (
          <div className="md:col-span-2"><LoadingOrEmpty /></div>
        )}
        <Card className="p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Closing soon</div>
          <ul className="mt-3 space-y-3 text-[15px]">
            {closing.map((c) => (
              <li key={c.id}>
                <button className="flex w-full items-start justify-between gap-3 text-left hover:underline" onClick={() => go({ name: c.kind === 'job' ? 'jobs' : 'opps' })}>
                  <span className="line-clamp-2">{c.name}</span>
                  <span className={cx('shrink-0 text-sm font-semibold', c.d! <= 3 ? 'text-rose-600' : c.d! <= 15 ? 'text-amber-600' : 'text-emerald-700')}>{daysLeftText(c.d)}</span>
                </button>
              </li>
            ))}
            {!closing.length && <li className="text-sm text-stone-500">Nothing closing soon.</li>}
          </ul>
          <button className="mt-4 w-full rounded-full bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500" onClick={() => go({ name: 'jobs' })}>
            See govt jobs
          </button>
        </Card>
      </div>

      {top && (
        <div className="space-y-4">
          <Chips items={CHIPS} value={cat} onChange={setCat} />
          {list.length ? <HourGroups stories={list.slice(0, 15)} tz={tz} /> : <Empty>No other stories in this section today yet.</Empty>}
          {list.length > 15 && (
            <Btn variant="outline" onClick={() => go({ name: 'news' })}>
              See all {list.length} stories →
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ NEWS ------------------------------ */
export function News({ initialCat }: { initialCat?: Category }) {
  const { todayStories, archive, user, now, search, markManyRead } = useApp();
  const tz = user.timezone;
  const [cat, setCat] = useState<Cat>(initialCat ?? 'all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [day, setDay] = useState<string>('today');
  const dates = useMemo(() => archiveDates(archive), [archive]);
  const base = (day === 'today' ? todayStories : archive.filter((s) => s.dateKeyIST === day))
    .filter((s) => cat === 'all' || s.category === cat)
    .filter((s) => matches(s, search));
  const visible = base.filter((s) => !unreadOnly || !user.readMap[s.id]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{cat === 'all' ? 'News' : CATEGORY_META[cat].label}</h1>
          <p className="mt-1 text-stone-500">{day === 'today' ? 'Today' : friendlyDate(day, tz, now)} · {base.length} stories</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select value={day} onChange={(e) => setDay(e.target.value)} aria-label="Pick a day" className="rounded-full bg-white px-3 py-1.5 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
            <option value="today">Today</option>
            {dates.map((d) => (
              <option key={d} value={d}>{friendlyDate(d, tz, now)}</option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Unread only
          </label>
          {visible.length > 0 && (
            <button className="text-stone-500 underline-offset-2 hover:underline" onClick={() => markManyRead(visible.map((s) => s.id))}>
              Mark all read
            </button>
          )}
        </div>
      </div>
      <Chips items={CHIPS} value={cat} onChange={setCat} />
      {visible.length ? (
        <>
          <HourGroups stories={visible} tz={tz} />
          <p className="text-xs text-stone-400">Only hours with real stories are shown — we never add filler.</p>
        </>
      ) : day === 'today' && !todayStories.length ? (
        <LoadingOrEmpty />
      ) : (
        <Empty>No stories match. Try another section{day === 'today' && dates.length ? ' or an earlier day' : ''}.</Empty>
      )}
    </div>
  );
}

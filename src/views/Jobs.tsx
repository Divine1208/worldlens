import { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';
import { JOB_PORTALS, NEXT_ROUND, OPEN_JOBS, type GovtJob, type JobGroup } from '../data/govtJobs';
import { daysRemaining } from '../lib/opportunities';
import { friendlyDate, friendlyTime, friendlyWhen } from '../lib/time';
import { Card, Chips, DaysPill, Empty, cx } from '../components/ui';
import type { JobStatus } from '../types';
import { fetchText } from '../adapters/http';
import { fetchLiveJobs, LIVE_JOBS_SOURCES, type LiveJob, type LiveJobGroup } from '../adapters/jobsLive';
import { useEffect } from 'react';
import { parseFeed } from '../adapters/rss';
import { validateArticleTimestamp } from '../lib/timestamps';

type Filter = 'all' | 'any-grad' | JobGroup;
const STATUSES: JobStatus[] = ['Interested', 'Applied', 'Admit card', 'Exam done', 'Selected'];

export function JobCard({ j }: { j: GovtJob }) {
  const { now, user, toggleSaveJob, setJobStatus } = useApp();
  const tz = user.timezone;
  const d = daysRemaining(j.lastDateISO, now, tz);
  const saved = user.savedJobs.includes(j.id);
  const st = user.jobStatus[j.id];
  const [more, setMore] = useState(false);
  const last = new Date(j.lastDateISO);
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-stone-500">{j.org}</div>
          <h3 className="text-lg font-bold leading-snug">{j.title}</h3>
        </div>
        <DaysPill days={d} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
        <Fact k="Last date" v={`${friendlyDate(last, tz, now)}${friendlyTime(last, tz) !== '11:59 pm' ? `, ${friendlyTime(last, tz)}` : ''}`} />
        <Fact k="Age" v={j.age.length > 14 ? j.age.split(/[·(]/)[0].trim() : j.age} />
        <Fact k="Posts" v={j.posts.split(' ')[0]} />
      </div>
      <p className="mt-3 text-sm">
        <span className={cx('mr-1.5 rounded-full px-2 py-0.5 text-xs font-semibold', j.anyGraduate ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300')}>
          🎓 {j.anyGraduate ? 'Any graduate' : 'Specific degree'}
        </span>
        <span className="text-stone-600 dark:text-stone-300">{j.qualification}</span>
      </p>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{j.whatYouDo}</p>
      {more && (
        <div className="mt-3 space-y-1.5 rounded-xl bg-stone-100 p-3 text-sm dark:bg-stone-800/60">
          <div><b>Posts:</b> {j.posts}</div>
          <div><b>Age:</b> {j.age}</div>
          {j.fee && <div><b>Fee:</b> {j.fee}</div>}
          <div><b>Where:</b> {j.location}</div>
          {j.lastDateNote && <div><b>Note:</b> {j.lastDateNote}</div>}
          {j.infoUrl && <div><a className="font-semibold text-sky-700 hover:underline dark:text-sky-300" href={j.infoUrl} target="_blank" rel="noreferrer">Official notice / details ↗</a></div>}
          <div className="text-xs text-stone-500">
            Checked {friendlyDate(j.checked, tz, now)} using: {j.sources.map((s, i) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="underline">{s.label}{i < j.sources.length - 1 ? ', ' : ''}</a>)}. Always confirm on the official site before paying any fee.
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a href={j.applyUrl} target="_blank" rel="noreferrer" className="flex-1 rounded-full bg-emerald-600 py-2.5 text-center font-semibold text-white hover:bg-emerald-500">
          Apply on official site ↗
        </a>
        <button onClick={() => toggleSaveJob(j.id)} aria-label={saved ? 'Unsave job' : 'Save job'} className={cx('h-10 w-10 rounded-full text-lg ring-1 ring-stone-300 dark:ring-stone-700', saved && 'text-amber-500')}>
          {saved ? '★' : '☆'}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <select
          value={st ?? ''}
          onChange={(e) => setJobStatus(j.id, (e.target.value || null) as JobStatus | null)}
          aria-label={`My status for ${j.title}`}
          className="rounded-full bg-transparent px-2 py-1 text-stone-600 ring-1 ring-stone-200 dark:text-stone-300 dark:ring-stone-700 dark:bg-stone-900"
        >
          <option value="">My status: not started</option>
          {STATUSES.map((s) => <option key={s} value={s}>My status: {s}</option>)}
        </select>
        <button onClick={() => setMore((m) => !m)} className="text-stone-500 hover:underline">{more ? 'Less' : 'Fee, notice & details'}</button>
      </div>
    </Card>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-stone-100 p-2 dark:bg-stone-800/60">
      <div className="text-[11px] text-stone-500">{k}</div>
      <div className="font-bold">{v}</div>
    </div>
  );
}


interface JobNews { title: string; url: string; publisher: string; at: string }

/* ---------------- live jobs cache ---------------- */
const LJ_KEY = 'worldlens.livejobs.v1';
interface LjCache { at: string; jobs: LiveJob[]; route: string }
function readLj(): LjCache | null {
  try {
    return JSON.parse(localStorage.getItem(LJ_KEY) || 'null');
  } catch {
    return null;
  }
}
function writeLj(c: LjCache) {
  try {
    localStorage.setItem(LJ_KEY, JSON.stringify(c));
  } catch {
    /* quota — cache optional */
  }
}

export function useLiveJobs() {
  const [cache, setCache] = useState<LjCache | null>(() => readLj());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = async () => {
    setBusy(true);
    setErr('');
    const r = await fetchLiveJobs(new Date());
    if (r.jobs.length) {
      const c = { at: new Date().toISOString(), jobs: r.jobs, route: r.route };
      writeLj(c);
      setCache(c);
    } else {
      setErr(r.errors.length ? 'The live job list didn’t load this time (the source site was slow or blocked). Showing the last saved list — try Refresh in a minute.' : 'The source returned no rows.');
    }
    setBusy(false);
  };
  useEffect(() => {
    const stale = !cache || Date.now() - new Date(cache.at).getTime() > 3 * 3600000;
    if (stale) load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const now = Date.now();
  const jobs = (cache?.jobs ?? []).filter((j) => new Date(j.lastDateISO).getTime() >= now);
  return { jobs, at: cache?.at ?? null, busy, err, reload: load };
}

function LiveJobRow({ j }: { j: LiveJob }) {
  const { now, user, toggleSaveJob, setJobStatus } = useApp();
  const tz = user.timezone;
  const d = daysRemaining(j.lastDateISO, now, tz);
  const saved = user.savedJobs.includes(j.id);
  const st = user.jobStatus[j.id];
  return (
    <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-stone-500">{j.org} · {j.group}</div>
        <div className="font-semibold leading-snug">{j.post}</div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={cx('rounded-full px-2 py-0.5 font-semibold', j.level === 'Any graduate' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : j.level === 'Postgraduate' ? 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300' : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300')}>
            🎓 {j.level}
          </span>
          <span className="text-stone-500">{j.qualification}</span>
          {j.posts !== '—' && <span className="text-stone-500">· {j.posts} post{j.posts === '1' ? '' : 's'}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="text-right text-xs">
          <DaysPill days={d} />
          <div className="mt-1 text-stone-500">Last date {friendlyDate(j.lastDateISO, tz, now)}</div>
        </div>
        <a href={j.url} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-500">
          Details & apply ↗
        </a>
        <button onClick={() => toggleSaveJob(j.id)} aria-label={saved ? 'Unsave job' : 'Save job'} className={cx('h-9 w-9 rounded-full ring-1 ring-stone-300 dark:ring-stone-700', saved && 'text-amber-500')}>
          {saved ? '★' : '☆'}
        </button>
        <select
          value={st ?? ''}
          onChange={(e) => setJobStatus(j.id, (e.target.value || null) as JobStatus | null)}
          aria-label={`My status for ${j.post}`}
          className="hidden rounded-full bg-transparent px-2 py-1.5 text-xs ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700 sm:block"
        >
          <option value="">Status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
    </div>
  );
}

const GROUP_CHIPS: ('All' | LiveJobGroup)[] = ['All', 'Electricity', 'Water', 'Banks & Finance', 'PSC / State Govt', 'PSU', 'Courts & Legal', 'Railways & Metro', 'Universities & Research', 'Health', 'Defence & Police', 'Central Govt'];

function AllOpenJobs() {
  const { user, now, search } = useApp();
  const tz = user.timezone;
  const { jobs, at, busy, err, reload } = useLiveJobs();
  const [g, setG] = useState<'All' | LiveJobGroup>('All');
  const [level, setLevel] = useState<'' | LiveJob['level']>('');
  const [within, setWithin] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(40);
  const query = [q, search].filter(Boolean).join(' ').toLowerCase();
  const list = jobs
    .filter((j) => g === 'All' || j.group === g)
    .filter((j) => !level || j.level === level)
    .filter((j) => within === null || (daysRemaining(j.lastDateISO, now, tz) ?? 999) <= within)
    .filter((j) => !query || query.split(/\s+/).every((w) => `${j.org} ${j.post} ${j.qualification} ${j.group}`.toLowerCase().includes(w)));
  const counts = new Map<string, number>();
  jobs.forEach((j) => counts.set(j.group, (counts.get(j.group) ?? 0) + 1));

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">All open govt jobs for graduates</h2>
          <p className="text-sm text-stone-500">
            {jobs.length ? `${jobs.length} open jobs` : busy ? 'Loading the full list…' : 'Not loaded yet'}
            {at && ` · updated ${friendlyWhen(at, tz, now)}`} · expired jobs are removed automatically · 10th/12th-only jobs are left out
          </p>
        </div>
        <button onClick={reload} disabled={busy} className="text-sm font-semibold text-stone-600 hover:underline disabled:opacity-50 dark:text-stone-300">
          {busy ? 'Loading…' : 'Refresh list'}
        </button>
      </div>
      <Chips<'All' | LiveJobGroup> items={GROUP_CHIPS.map((c) => ({ v: c, label: c === 'All' ? `All (${jobs.length})` : `${c} (${counts.get(c) ?? 0})` }))} value={g} onChange={(v) => { setG(v); setLimit(40); }} />
      <div className="flex flex-wrap gap-2 text-sm">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search post, department, state, degree…" aria-label="Search jobs" className="min-w-[200px] flex-1 rounded-full bg-white px-4 py-2 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700" />
        <select value={level} onChange={(e) => setLevel(e.target.value as '' | LiveJob['level'])} aria-label="Degree level" className="rounded-full bg-white px-3 py-2 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
          <option value="">Any degree level</option>
          <option value="Any graduate">Any graduate</option>
          <option value="Specific degree">Specific degree (B.Tech, B.Com…)</option>
          <option value="Postgraduate">Postgraduate</option>
        </select>
        <select value={within ?? ''} onChange={(e) => setWithin(e.target.value ? +e.target.value : null)} aria-label="Closing within" className="rounded-full bg-white px-3 py-2 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
          <option value="">Any last date</option>
          <option value={3}>Closing in 3 days</option>
          <option value={7}>Closing in 7 days</option>
          <option value={30}>Closing in 30 days</option>
        </select>
      </div>
      {err && <Empty>{err}</Empty>}
      {busy && !jobs.length && (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-stone-800" />)}
        </div>
      )}
      {list.length > 0 && (
        <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-800">
          {list.slice(0, limit).map((j) => <LiveJobRow key={j.id} j={j} />)}
        </div>
      )}
      {list.length > limit && (
        <button onClick={() => setLimit((l) => l + 60)} className="w-full rounded-full bg-white py-2.5 text-sm font-semibold ring-1 ring-stone-200 hover:ring-stone-400 dark:bg-stone-900 dark:ring-stone-700">
          Show more ({list.length - limit} left)
        </button>
      )}
      {!busy && jobs.length > 0 && !list.length && <Empty>No open jobs match these filters.</Empty>}
      <p className="text-xs text-stone-400">
        Source: <a className="underline" href={LIVE_JOBS_SOURCES[0].url} target="_blank" rel="noreferrer">{LIVE_JOBS_SOURCES[0].name}</a> — a job-listing site, not a government site. “Details & apply” opens its page or the official notice; always apply on the official website and never pay anyone else.
      </p>
    </section>
  );
}

const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

const FULL_LISTS: { name: string; url: string; what: string }[] = [
  { name: 'All graduate govt jobs (GovtJobGuru)', url: 'https://govtjobguru.in/jobs-by-qualification/jobs-for-graduate/', what: 'Hundreds of open jobs with last dates' },
  { name: 'Last-date reminder (FreeJobAlert)', url: 'https://www.freejobalert.com/last-date-reminder/', what: 'Every job closing each day' },
  { name: 'Electricity board jobs', url: 'https://www.mysarkarinaukri.com/find/electricity-board-jobs', what: 'State power boards & discoms' },
  { name: 'State power board jobs', url: 'https://www.mysarkarinaukri.com/find/state-power-boards-jobs', what: 'Transco, genco, discom posts' },
  { name: 'Water supply jobs', url: 'https://www.mysarkarinaukri.com/find/water-supply-jobs', what: 'Jal boards & water departments' },
  { name: 'Water management jobs', url: 'https://www.mysarkarinaukri.com/find/water-management-jobs', what: 'CGWB, NWDA, irrigation' },
  { name: 'PSU officer jobs', url: 'https://www.mysarkarinaukri.com/find/psu-officer-jobs', what: 'Officer posts in PSUs' },
  { name: 'All India govt jobs list (IndGovtJobs)', url: 'https://www.indgovtjobs.in/2015/10/Government-Jobs.html', what: 'Big daily list by qualification' },
];

function FullLists() {
  const [state, setState] = useState('');
  return (
    <section>
      <h2 className="mb-1 text-lg font-bold">Complete job lists — check these too</h2>
      <p className="mb-2 text-sm text-stone-500">No single site catches every notice, so these cover the gaps by type and by state.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {FULL_LISTS.map((p) => (
          <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-2xl bg-white p-3 ring-1 ring-stone-200 hover:ring-stone-400 dark:bg-stone-900 dark:ring-stone-800">
            <span><b>{p.name}</b><span className="block text-sm text-stone-500">{p.what}</span></span>
            <span className="text-stone-400">↗</span>
          </a>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">Jobs in my state:</span>
        <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State" className="rounded-full bg-white px-3 py-2 ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
          <option value="">Pick a state</option>
          {STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
        {state && (
          <a
            className="rounded-full bg-stone-900 px-4 py-2 font-semibold text-white dark:bg-white dark:text-stone-900"
            target="_blank"
            rel="noreferrer"
            href={`https://www.google.com/search?q=${encodeURIComponent(`${state} govt jobs for graduates last date apply online`)}`}
          >
            Search {state} jobs ↗
          </a>
        )}
      </div>
    </section>
  );
}

function FreshJobNews() {
  const { user, now } = useApp();
  const [items, setItems] = useState<JobNews[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setErr('');
    try {
      const q = encodeURIComponent('(recruitment OR "apply online" OR vacancy OR notification) (graduate OR degree) (board OR commission OR corporation OR bank OR court OR university) 2026 when:7d');
      const r = await fetchText(`https://news.google.com/rss/search?q=${q}&hl=en-IN&gl=IN&ceid=IN:en`, { direct: false });
      const parsed = parseFeed(r.text, { adapter: 'jobs-news', sourceType: 'news', credibilityTier: 4 })
        .map((a) => ({ a, v: validateArticleTimestamp(a.publishedAtRaw, new Date()) }))
        .filter((x) => x.v.ok)
        .map(({ a, v }) => ({ title: a.title.replace(/\s+-\s+[^-]+$/, ''), url: a.url, publisher: a.publisher, at: v.iso! }))
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 15);
      setItems(parsed);
    } catch {
      setErr('Couldn’t reach the news feed right now. Try again in a minute.');
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold">New recruitment news (last 7 days)</h2>
        <button onClick={load} disabled={busy} className="text-sm font-semibold text-stone-600 hover:underline dark:text-stone-300">{busy ? 'Loading…' : 'Refresh'}</button>
      </div>
      {err && <Empty>{err}</Empty>}
      {items && (
        <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-800">
          {items.map((i) => (
            <a key={i.url} href={i.url} target="_blank" rel="noreferrer" className="block p-4 hover:bg-stone-50 dark:hover:bg-stone-800/40">
              <div className="font-semibold leading-snug">{i.title}</div>
              <div className="mt-0.5 text-sm text-stone-500">{friendlyWhen(i.at, user.timezone, now)} · {i.publisher}</div>
            </a>
          ))}
          {!items.length && <div className="p-4 text-sm text-stone-500">No recruitment news found right now.</div>}
        </div>
      )}
    </section>
  );
}

export function Jobs() {
  const { now, user, search } = useApp();
  const tz = user.timezone;
  const [f, setF] = useState<Filter>('all');
  const open = useMemo(
    () =>
      OPEN_JOBS.filter((j) => (daysRemaining(j.lastDateISO, now, tz) ?? -1) >= 0)
        .filter((j) => (f === 'all' ? true : f === 'any-grad' ? j.anyGraduate : j.group === f))
        .filter((j) => !search || `${j.title} ${j.org} ${j.qualification} ${j.location}`.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => a.lastDateISO.localeCompare(b.lastDateISO)),
    [f, now, tz, search],
  );
  const groups = Array.from(new Set(OPEN_JOBS.map((j) => j.group)));

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Government Jobs</h1>
        <p className="mt-1 text-stone-500">Every open job we can find that needs a graduation degree — closed ones disappear automatically.</p>
      </div>

      <AllOpenJobs />

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Checked by hand — full details ({open.length})</h2>
        <Chips<Filter>
          items={[{ v: 'all', label: 'All' }, { v: 'any-grad', label: 'Any graduate' }, ...groups.map((g) => ({ v: g as Filter, label: g }))]}
          value={f}
          onChange={setF}
        />
        <div className="grid gap-3 md:grid-cols-2">
          {open.map((j) => <JobCard key={j.id} j={j} />)}
        </div>
        {!open.length && <Empty>No hand-checked jobs match — see the full list below.</Empty>}
      </section>


      <section>
        <h2 className="mb-1 text-lg font-bold">Big exams — get ready for the next round</h2>
        <p className="mb-2 text-sm text-stone-500">This year’s window has closed. Save the official site and check back.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {NEXT_ROUND.map((x) => (
            <Card key={x.id} className="p-4">
              <div className="text-xs font-semibold text-stone-500">{x.org}</div>
              <div className="font-bold">{x.title}</div>
              <div className="mt-1 text-sm text-stone-600 dark:text-stone-300">Closed {x.closed}. {x.note}</div>
              <div className="mt-2 flex gap-3 text-sm">
                <a href={x.url} target="_blank" rel="noreferrer" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400">Official site ↗</a>
                <a href={x.source} target="_blank" rel="noreferrer" className="text-stone-500 hover:underline">source</a>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <FreshJobNews />
      <FullLists />

      <section>
        <h2 className="mb-2 text-lg font-bold">Official job portals</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {JOB_PORTALS.map((p) => (
            <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-2xl bg-white p-3 ring-1 ring-stone-200 hover:ring-stone-400 dark:bg-stone-900 dark:ring-stone-800">
              <span><b>{p.name}</b><span className="block text-sm text-stone-500">{p.what}</span></span>
              <span className="text-stone-400">↗</span>
            </a>
          ))}
        </div>
      </section>
      <p className="text-xs text-stone-400">WorldLens doesn’t fill or submit forms for you — “Apply” opens the recruitment page, where you register and apply yourself.</p>
    </div>
  );
}

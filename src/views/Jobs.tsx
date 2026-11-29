import { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';
import { JOB_PORTALS, NEXT_ROUND, OPEN_JOBS, type GovtJob, type JobGroup } from '../data/govtJobs';
import { daysRemaining } from '../lib/opportunities';
import { friendlyDate, friendlyTime, friendlyWhen } from '../lib/time';
import { Card, Chips, DaysPill, Empty, cx } from '../components/ui';
import type { JobStatus } from '../types';
import { fetchText } from '../adapters/http';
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

function FreshJobNews() {
  const { user, now } = useApp();
  const [items, setItems] = useState<JobNews[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setErr('');
    try {
      const q = encodeURIComponent('(recruitment OR "apply online" OR vacancy) (graduate OR "any degree") government 2026 when:7d');
      const r = await fetchText(`https://news.google.com/rss/search?q=${q}&hl=en-IN&gl=IN&ceid=IN:en`, { direct: false });
      const parsed = parseFeed(r.text, { adapter: 'jobs-news', sourceType: 'news', credibilityTier: 4 })
        .map((a) => ({ a, v: validateArticleTimestamp(a.publishedAtRaw, new Date()) }))
        .filter((x) => x.v.ok)
        .map(({ a, v }) => ({ title: a.title.replace(/\s+-\s+[^-]+$/, ''), url: a.url, publisher: a.publisher, at: v.iso! }))
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 12);
      setItems(parsed);
    } catch (e) {
      setErr('Couldn’t reach the news feed right now. Try again in a minute.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold">Fresh job news</h2>
        <button onClick={load} disabled={busy} className="text-sm font-semibold text-stone-600 hover:underline dark:text-stone-300">{busy ? 'Loading…' : items ? 'Refresh' : 'Load latest'}</button>
      </div>
      <p className="mb-2 text-sm text-stone-500">New recruitment headlines from the last 7 days. These are news reports — always apply through the official site.</p>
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
  const week = open.filter((j) => (daysRemaining(j.lastDateISO, now, tz) ?? 99) <= 7).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Government Jobs</h1>
        <p className="mt-1 text-stone-500">For graduates · {open.length} open now{week ? ` · ${week} closing this week` : ''}</p>
      </div>
      <Chips<Filter>
        items={[{ v: 'all', label: 'All' }, { v: 'any-grad', label: 'Any graduate' }, ...groups.map((g) => ({ v: g as Filter, label: g }))]}
        value={f}
        onChange={setF}
      />
      <div className="space-y-3">
        {open.map((j) => <JobCard key={j.id} j={j} />)}
        {!open.length && <Empty>No open jobs match this filter right now. Check “Fresh job news” below or the official portals.</Empty>}
      </div>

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
      <p className="text-xs text-stone-400">WorldLens doesn’t fill or submit forms for you — “Apply” opens the official recruitment site, where you register and apply yourself. Job details were checked on {friendlyDate(OPEN_JOBS[0].checked, tz, now)}.</p>
    </div>
  );
}

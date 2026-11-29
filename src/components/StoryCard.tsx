import type { NewsStory } from '../types';
import { useApp } from '../store/AppContext';
import { Badge, Inset, cx } from './ui';
import { friendlyWhen } from '../lib/time';
import { CATEGORY_META } from '../lib/copy';

const CAT_BG: Record<NewsStory['category'], string> = {
  india: 'bg-orange-100 dark:bg-orange-500/15',
  world: 'bg-sky-100 dark:bg-sky-500/15',
  markets: 'bg-emerald-100 dark:bg-emerald-500/15',
  'ai-tech': 'bg-indigo-100 dark:bg-indigo-500/15',
  startups: 'bg-violet-100 dark:bg-violet-500/15',
};

export function primarySource(s: NewsStory) {
  return [...s.sources].sort((a, b) => a.credibilityTier - b.credibilityTier)[0];
}

export function OriginBadge({ s }: { s: NewsStory }) {
  return s.origin === 'LIVE_WEB' ? <Badge tone="emerald">Live</Badge> : s.origin === 'ARCHIVE_RECORD' ? <Badge tone="amber">From an earlier day</Badge> : <Badge tone="rose">Demo data</Badge>;
}

/** One calm list row: icon · headline · "7:30 pm · Mint + 2 more" */
export function StoryRow({ s }: { s: NewsStory }) {
  const { user, go, toggleSaveStory, now } = useApp();
  const read = !!user.readMap[s.id];
  const saved = user.savedStories.includes(s.id);
  const p = primarySource(s);
  const others = new Set(s.sources.map((x) => x.publisher)).size - 1;
  const discoveryOnly = s.sources.every((x) => x.sourceType === 'community');
  return (
    <article className={cx('group flex items-start gap-4 p-4 transition hover:bg-stone-50 dark:hover:bg-stone-800/40', read && 'opacity-55')}>
      <div className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl', CAT_BG[s.category])} aria-hidden>
        {CATEGORY_META[s.category].emoji}
      </div>
      <button className="min-w-0 flex-1 text-left" onClick={() => go({ name: 'story', id: s.id })}>
        <h3 className="font-semibold leading-snug text-stone-900 dark:text-stone-100">{s.title}</h3>
        <p className="mt-0.5 text-sm text-stone-500">
          {friendlyWhen(s.publishedAt, user.timezone, now)} · {p.publisher}
          {others > 0 && ` + ${others} more`}
          {read && ' · Read'}
          {discoveryOnly && ' · community post'}
        </p>
      </button>
      <button
        onClick={() => toggleSaveStory(s.id)}
        aria-label={saved ? 'Unsave story' : 'Save story'}
        className={cx('self-center rounded-full p-1.5 text-lg', saved ? 'text-amber-500' : 'text-stone-300 opacity-0 group-hover:opacity-100 focus:opacity-100 dark:text-stone-600')}
      >
        {saved ? '★' : '☆'}
      </button>
    </article>
  );
}

export function StoryList({ stories }: { stories: NewsStory[] }) {
  return <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200 dark:divide-stone-800 dark:bg-stone-900 dark:ring-stone-800">{stories.map((s) => <StoryRow key={s.id} s={s} />)}</div>;
}

/** "Where this came from" — the four timestamps, in plain words. */
export function TimestampReceipt({ s }: { s: NewsStory }) {
  const { user, now } = useApp();
  const tz = user.timezone;
  const firstSeen = s.sources.every((x) => x.timestampKind === 'first-seen');
  const cells: [string, string][] = [
    [firstSeen ? 'First seen online' : 'Published', friendlyWhen(s.publishedAt, tz, now)],
    ['Last updated', friendlyWhen(s.updatedAt, tz, now)],
    ['Picked up by WorldLens', friendlyWhen(s.collectedAt, tz, now)],
    ['When it happened', s.eventDate ? friendlyWhen(s.eventDate, tz, now) : 'Same day as reported'],
  ];
  return (
    <Inset className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-4">
      {cells.map(([k, v]) => (
        <div key={k}>
          <div className="text-xs text-stone-500">{k}</div>
          <div className="text-sm font-medium">{v}</div>
        </div>
      ))}
    </Inset>
  );
}

import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../config';
import { useApp, type View } from '../store/AppContext';
import { headerStamp } from '../lib/time';
import { cx } from './ui';
import { NEWS_ADAPTERS } from '../adapters';

const NAV: { key: View['name']; label: string; short: string; icon: string }[] = [
  { key: 'home', label: 'Home', short: 'Home', icon: '⌂' },
  { key: 'news', label: 'News', short: 'News', icon: '☰' },
  { key: 'jobs', label: 'Govt Jobs', short: 'Jobs', icon: '🏛' },
  { key: 'opps', label: 'Opportunities', short: 'Chances', icon: '◎' },
  { key: 'saved', label: 'Saved', short: 'Saved', icon: '☆' },
];

function useNow(ms = 15000) {
  const [n, setN] = useState(new Date());
  useEffect(() => {
    const iv = setInterval(() => setN(new Date()), ms);
    return () => clearInterval(iv);
  }, [ms]);
  return n;
}

export function usePollProgress() {
  const { log, polling, user } = useApp();
  const total = NEWS_ADAPTERS.filter((a) => !user.disabledAdapters.includes(a.id)).length;
  const done = log.filter((l) => /^[✓✗]/.test(l.msg) && !/Devpost|Unstop/.test(l.msg)).length;
  return { polling, done: Math.min(done, total), total };
}

export function Header() {
  const { user, setUser, go, view, search, setSearch, poll } = useApp();
  const now = useNow();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { polling, done, total } = usePollProgress();
  const active = view.name === 'story' ? 'news' : view.name;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
        {polling && (
          <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-stone-100 dark:bg-stone-800" aria-label="Loading news">
            <div className="wl-loadbar h-full w-1/3 bg-emerald-500" />
          </div>
        )}
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-5">
          <button className="flex items-center gap-2" onClick={() => go({ name: 'home' })} aria-label={`${BRAND.name} home`}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-stone-900 text-sm text-white dark:bg-white dark:text-stone-900">◉</span>
            <span className="text-lg font-bold tracking-tight">{BRAND.name}</span>
          </button>
          <nav className="hidden gap-1 text-[15px] md:flex" aria-label="Primary">
            {NAV.map((n) => (
              <button
                key={n.key}
                onClick={() => go({ name: n.key } as View)}
                className={cx(
                  'rounded-full px-4 py-1.5 font-medium transition',
                  active === n.key ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900' : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800',
                )}
              >
                {n.label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 text-stone-500 dark:text-stone-400">
            <span className="mr-2 hidden text-sm lg:inline" data-testid="header-time">
              {headerStamp(now, user.timezone)}
            </span>
            <IconBtn label="Search" onClick={() => setSearchOpen((o) => !o)}>⌕</IconBtn>
            <IconBtn label="Refresh news" onClick={poll} disabled={polling}>
              <span className={cx('inline-block', polling && 'animate-spin')}>⟳</span>
            </IconBtn>
            <IconBtn label="Switch light / dark" onClick={() => setUser((u) => ({ ...u, theme: u.theme === 'dark' ? 'light' : 'dark' }))}>
              {user.theme === 'dark' ? '☀' : '☾'}
            </IconBtn>
            <div className="relative">
              <IconBtn label="More" onClick={() => setMenu((m) => !m)}>⋯</IconBtn>
              {menu && <Menu onClose={() => setMenu(false)} />}
            </div>
          </div>
        </div>
        {(searchOpen || search) && (
          <div className="mx-auto max-w-6xl px-4 pb-3 sm:px-5">
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search news, jobs, opportunities…"
              aria-label="Search"
              className="w-full rounded-full bg-stone-100 px-4 py-2.5 text-[15px] outline-none ring-stone-300 focus:ring-2 dark:bg-stone-900 dark:ring-stone-700"
            />
          </div>
        )}
        {polling && (
          <div className="mx-auto max-w-6xl px-4 pb-2 text-xs text-stone-500 sm:px-5">
            Getting the latest news… {done} of {total} sources done. Stories appear as they arrive.
          </div>
        )}
      </header>

      {/* phone bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95 md:hidden" aria-label="Bottom">
        {NAV.map((n) => (
          <button
            key={n.key}
            onClick={() => go({ name: n.key } as View)}
            className={cx('flex w-16 flex-col items-center py-1 text-[11px]', active === n.key ? 'font-bold text-stone-900 dark:text-white' : 'text-stone-400')}
          >
            <span className="text-lg leading-5">{n.icon}</span>
            {n.short}
          </button>
        ))}
      </nav>
    </>
  );
}

function IconBtn({ children, label, onClick, disabled }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid h-9 w-9 place-items-center rounded-full text-lg hover:bg-stone-100 disabled:opacity-60 dark:hover:bg-stone-800"
    >
      {children}
    </button>
  );
}

function Menu({ onClose }: { onClose: () => void }) {
  const { setModal, go, user, setUser, health } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onClose();
    setTimeout(() => document.addEventListener('mousedown', h));
    return () => document.removeEventListener('mousedown', h);
  }, [onClose]);
  const down = health.filter((h) => h.status === 'DEGRADED').length;
  const item = (label: string, sub: string, fn: () => void) => (
    <button
      role="menuitem"
      onClick={() => {
        fn();
        onClose();
      }}
      className="block w-full rounded-xl px-3 py-2 text-left hover:bg-stone-100 dark:hover:bg-stone-800"
    >
      <div className="text-[15px] font-medium text-stone-900 dark:text-stone-100">{label}</div>
      <div className="text-xs text-stone-500">{sub}</div>
    </button>
  );
  return (
    <div ref={ref} role="menu" className="absolute right-0 top-11 z-40 w-72 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-700">
      {item(user.tone === 'genz' ? 'Writing: Simple ✓' : 'Writing: Expert ✓', user.tone === 'genz' ? 'Tap for formal, exam-style writing' : 'Tap for simple, friendly writing', () =>
        setUser((u) => ({ ...u, tone: u.tone === 'genz' ? 'analyst' : 'genz' })),
      )}
      {item('My learning & tracker', 'Read history, terms you learned, applications', () => go({ name: 'knowledge' }))}
      {item('Business ideas', 'Real business gaps, with proof', () => go({ name: 'gaps' }))}
      {item('AI & keys', 'Add a free Groq or Gemini key for AI answers', () => setModal('vault'))}
      {item('News sources', down ? `${down} source(s) not responding` : 'All sources and their status', () => setModal('health'))}
    </div>
  );
}

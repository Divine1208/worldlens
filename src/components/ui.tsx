import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useEffect } from 'react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Tone = 'sky' | 'emerald' | 'amber' | 'rose' | 'purple' | 'slate' | 'indigo';
const TONES: Record<Tone, string> = {
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  purple: 'bg-purple-100 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300',
  slate: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
};

export function Badge({ tone = 'slate', children, className, title, onClick }: { tone?: Tone; children: ReactNode; className?: string; title?: string; onClick?: () => void }) {
  const Cmp = onClick ? 'button' : 'span';
  return (
    <Cmp
      title={title}
      onClick={onClick}
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap',
        TONES[tone],
        onClick && 'hover:brightness-110 cursor-pointer',
        className,
      )}
    >
      {children}
    </Cmp>
  );
}

export function Btn({
  variant = 'ghost',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' | 'danger' }) {
  const v = {
    primary: 'bg-stone-900 hover:bg-stone-700 text-white dark:bg-white dark:text-stone-900 dark:hover:bg-stone-200',
    ghost: 'hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200',
    outline: 'ring-1 ring-stone-300 dark:ring-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200',
    danger: 'bg-rose-600 hover:bg-rose-500 text-white',
  }[variant];
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500',
        v,
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl bg-white ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800', className)}>
      {children}
    </div>
  );
}

export function Inset({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-xl bg-stone-100 dark:bg-stone-800/60', className)}>{children}</div>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-950/50 p-3 backdrop-blur-sm sm:p-8" onMouseDown={onClose} role="dialog" aria-modal="true">
      <div
        className={cx('w-full rounded-2xl bg-white shadow-2xl ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800', wide ? 'max-w-5xl' : 'max-w-2xl')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3 dark:border-stone-800">
          <h2 className="text-base font-bold">{title}</h2>
          <Btn onClick={onClose} aria-label="Close">✕</Btn>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function SectionTitle({ children, sub, right }: { children: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{children}</h1>
        {sub && <p className="mt-1 text-stone-500 dark:text-stone-400">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-stone-300 p-5 text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">{children}</div>;
}

export function Spinner({ spinning }: { spinning: boolean }) {
  return <span className={cx('inline-block', spinning && 'animate-spin')}>⟳</span>;
}

export function Chips<T extends string>({ items, value, onChange }: { items: { v: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 text-sm">
      {items.map((i) => (
        <button
          key={i.v}
          onClick={() => onChange(i.v)}
          className={cx(
            'shrink-0 rounded-full px-3.5 py-1.5 font-medium transition',
            value === i.v ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900' : 'bg-white ring-1 ring-stone-200 hover:ring-stone-400 dark:bg-stone-900 dark:ring-stone-700',
          )}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

export function DaysPill({ days }: { days: number | null }) {
  if (days === null) return <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">No date yet</span>;
  const tone = days <= 3 ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' : days <= 15 ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300';
  return <span className={cx('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', tone)}>{days === 0 ? 'Last day' : days === 1 ? '1 day left' : `${days} days left`}</span>;
}

/** Timezone-aware helpers. Everything is computed with Intl — no hardcoded dates, no fixed offsets. */

function parts(d: Date, tz: string) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const o: Record<string, string> = {};
  for (const p of fmt.formatToParts(d)) o[p.type] = p.value;
  return {
    year: +o.year,
    month: +o.month,
    day: +o.day,
    hour: +o.hour,
    minute: +o.minute,
    second: +o.second,
  };
}

/** YYYY-MM-DD for the given instant in the given timezone. */
export function dateKey(d: Date | string | number, tz: string): string {
  const p = parts(new Date(d), tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** 0..23 hour for the instant in timezone. */
export function hourOf(d: Date | string | number, tz: string): number {
  return parts(new Date(d), tz).hour;
}

/** Offset of tz from UTC at instant, in minutes (e.g. +330 for IST). */
export function tzOffsetMin(d: Date, tz: string): number {
  const p = parts(d, tz);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUTC - Math.floor(d.getTime() / 1000) * 1000) / 60000);
}

/** The UTC instant at which the next local midnight occurs in tz. */
export function nextMidnight(now: Date, tz: string): Date {
  const p = parts(now, tz);
  // local midnight of the next day, expressed as if UTC, then corrected by offset
  const guess = Date.UTC(p.year, p.month - 1, p.day + 1, 0, 0, 0);
  const off = tzOffsetMin(new Date(guess), tz);
  return new Date(guess - off * 60000);
}

export function msUntilMidnight(now: Date, tz: string): number {
  return nextMidnight(now, tz).getTime() - now.getTime();
}

export function formatDateTime(d: Date | string | number | undefined | null, tz: string): string {
  if (d === undefined || d === null || d === '') return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatClock(d: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(d);
}

export function formatDateOnly(d: string | Date, tz: string): string {
  const date = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00Z') : new Date(d);
  return new Intl.DateTimeFormat('en-IN', { timeZone: tz, day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export function hourLabel(h: number): string {
  const fmt = (x: number) => {
    const ampm = x < 12 ? 'AM' : 'PM';
    const hh = x % 12 === 0 ? 12 : x % 12;
    return `${String(hh).padStart(2, '0')}:`;
  };
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${fmt(h)}00–${fmt(h)}59 ${ampm}`;
}

export function tzShort(tz: string): string {
  if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'IST';
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' })
      .formatToParts(new Date())
      .find((x) => x.type === 'timeZoneName');
    return p?.value ?? tz;
  } catch {
    return tz;
  }
}

export function relativeAgo(iso: string, now = new Date()): string {
  const diff = now.getTime() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  return `${Math.round(h / 24)} d ago`;
}

/* ---------- Friendly, human formats (no timezone codes) ---------- */

/** "7:30 pm" (drops ":00" → "7 pm") */
export function friendlyTime(d: Date | string | number, tz: string): string {
  const s = new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true })
    .format(new Date(d))
    .replace(/\s?(am|pm)/i, (m) => ' ' + m.trim().toLowerCase())
    .replace(':00 ', ' ');
  return s;
}

/** "29 Nov" or "29 Nov 2025" when not this year */
export function friendlyDate(d: Date | string | number, tz: string, now: Date = new Date()): string {
  const date = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00Z') : new Date(d);
  const sameYear = dateKey(date, tz).slice(0, 4) === dateKey(now, tz).slice(0, 4);
  return new Intl.DateTimeFormat('en-IN', { timeZone: tz, day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(date);
}

/** "7:30 pm" today · "Yesterday, 7:30 pm" · "28 Nov, 7:30 pm" */
export function friendlyWhen(d: Date | string | number | null | undefined, tz: string, now: Date = new Date()): string {
  if (d === null || d === undefined || d === '') return '—';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '—';
  const k = dateKey(date, tz);
  const today = dateKey(now, tz);
  const y = dateKey(new Date(now.getTime() - 86400000), tz);
  if (k === today) return friendlyTime(date, tz);
  if (k === y) return `Yesterday, ${friendlyTime(date, tz)}`;
  return `${friendlyDate(date, tz, now)}, ${friendlyTime(date, tz)}`;
}

/** Hour heading for the hourly feed: "7 pm", "12 am" */
export function hourHeading(h: number): string {
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh} ${h < 12 ? 'am' : 'pm'}`;
}

/** "Sun, 29 Nov · 7:54 pm" */
export function headerStamp(d: Date, tz: string): string {
  const day = new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(d);
  return `${day} · ${friendlyTime(d, tz)}`;
}

export function greeting(d: Date, tz: string): string {
  const h = hourOf(d, tz);
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Days left phrase */
export function daysLeftText(n: number | null): string {
  if (n === null) return 'No date yet';
  if (n < 0) return 'Closed';
  if (n === 0) return 'Last day today';
  if (n === 1) return '1 day left';
  return `${n} days left`;
}

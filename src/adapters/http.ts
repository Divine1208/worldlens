import { DEFAULTS } from '../config';

export interface FetchResult {
  text: string;
  route: string;
}

export interface HttpOptions {
  /** Try direct browser fetch first (APIs that send CORS headers). */
  direct?: boolean;
  /** Allow same-origin server proxy (/api/proxy) — present in dev server and Vercel/Netlify deploys. */
  serverProxy?: boolean;
  /** Allow public CORS relays as last resort (zero-install mode). */
  relays?: boolean;
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
}

const memo = new Map<string, { at: number; text: string; route: string }>();
const CACHE_MS = 4 * 60 * 1000;

async function withTimeout(url: string, ms: number, headers?: Record<string, string>): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { signal: ctl.signal, headers });
  } finally {
    clearTimeout(t);
  }
}

let serverProbe: Promise<boolean> | null = null;
/** Is there a same-origin /api (dev server, preview, Vercel)? Checked once per session so static hosts skip it. */
export function hasServerProxy(): Promise<boolean> {
  if (!serverProbe) {
    serverProbe = (async () => {
      try {
        const r = await withTimeout('./api/health', 2500);
        if (!r.ok) return false;
        const j = await r.json().catch(() => null);
        return !!j?.server;
      } catch {
        return false;
      }
    })();
  }
  return serverProbe;
}

async function attempt(name: string, url: string, timeoutMs: number, headers?: Record<string, string>): Promise<FetchResult> {
  const res = await withTimeout(url, timeoutMs, headers);
  if (res.status === 429) throw new Error(`${name}: rate-limited (429)`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const text = await res.text();
  if (!text.trim()) throw new Error(`${name}: empty response`);
  return { text, route: name };
}

/**
 * Fast, resilient text fetch: direct → own server proxy (if this host has one) → public relays
 * raced in parallel (first good answer wins). Short in-memory cache avoids repeat calls.
 */
export async function fetchText(url: string, opts: HttpOptions = {}): Promise<FetchResult> {
  const { direct = true, serverProxy = true, relays = true, timeoutMs = 9000, headers } = opts;
  const hit = memo.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return { text: hit.text, route: hit.route + ' (cached)' };
  const errors: string[] = [];
  const done = (r: FetchResult) => {
    memo.set(url, { at: Date.now(), text: r.text, route: r.route });
    return r;
  };
  const msg = (e: unknown) => (e instanceof Error ? (e.name === 'AbortError' ? 'timeout' : e.message) : String(e));

  if (direct) {
    try {
      return done(await attempt('direct', url, timeoutMs, headers));
    } catch (e) {
      errors.push(`direct: ${msg(e)}`);
    }
  }
  if (serverProxy && (await hasServerProxy())) {
    try {
      return done(await attempt('server-proxy', `./api/proxy?url=${encodeURIComponent(url)}`, timeoutMs + 6000));
    } catch (e) {
      errors.push(msg(e));
    }
  }
  if (relays && DEFAULTS.corsRelays.length) {
    try {
      return done(
        await Promise.any(DEFAULTS.corsRelays.map((r, i) => attempt(`relay-${i + 1}`, r + encodeURIComponent(url), timeoutMs + 3000))),
      );
    } catch (e) {
      const agg = e as AggregateError;
      (agg.errors ?? [e]).forEach((x: unknown) => errors.push(msg(x)));
    }
  }
  throw new Error(errors.slice(-3).join(' | ') || 'all routes failed');
}

export async function fetchJSON<T = unknown>(url: string, opts: HttpOptions = {}): Promise<{ data: T; route: string }> {
  const r = await fetchText(url, opts);
  try {
    return { data: JSON.parse(r.text) as T, route: r.route };
  } catch {
    throw new Error('invalid JSON from source');
  }
}

export function clearHttpCache() {
  memo.clear();
  serverProbe = null;
}

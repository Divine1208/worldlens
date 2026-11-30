/**
 * Live "every open govt job for graduates" feed.
 *
 * Source: the public "Govt Jobs for Graduates" table on govtjobguru.in, which lists every open
 * notification it tracks with organisation, posts, post name, qualification and last date
 * (hundreds of rows, updated daily). The user's browser downloads the page (through our proxy or a
 * public CORS relay), we parse every row, keep only graduate-level jobs and drop expired ones.
 * Each row links to the source's detail page or the official notice PDF.
 */
import { fetchText } from './http';

export type LiveJobGroup =
  | 'Electricity'
  | 'Water'
  | 'Banks & Finance'
  | 'PSC / State Govt'
  | 'Courts & Legal'
  | 'Railways & Metro'
  | 'Defence & Police'
  | 'Universities & Research'
  | 'Health'
  | 'PSU'
  | 'Central Govt';

export interface LiveJob {
  id: string;
  org: string;
  posts: string;
  post: string;
  qualification: string;
  lastDateISO: string; // end of day IST
  url: string;
  group: LiveJobGroup;
  level: 'Any graduate' | 'Specific degree' | 'Postgraduate';
  source: string;
}

export const LIVE_JOBS_SOURCES = [
  { name: 'GovtJobGuru — Govt jobs for graduates', url: 'https://govtjobguru.in/jobs-by-qualification/jobs-for-graduate/' },
];

const DEGREE =
  /\b(graduate|graduation|degree|b\.?\s?a\b|b\.?\s?sc|b\.?\s?com|b\.?\s?tech|b\.?\s?e\b|be\/|bba|bca|bbm|llb|l\.l\.b|mbbs|b\.?\s?ed|b\.?\s?pharm|bds|bams|bhms|bums|bpt|bvsc|b\.?\s?arch|nursing|post ?graduate|\bpg\b|m\.?\s?sc|m\.?\s?a\b|mba|pgdm|m\.?\s?tech|m\.?\s?e\b|m\.?\s?com|mca|llm|ca\b|cma|icwa|\bcs\b|ph\.?\s?d|md\b|ms\b|m\.?\s?ed|m\.?\s?pharm)/i;
const ANY_GRAD = /\b(any )?graduate\b|\bgraduation\b|\bany degree\b/i;
const PG = /\b(post ?graduate|\bpg\b|m\.?\s?sc|m\.?\s?a\b|mba|pgdm|m\.?\s?tech|m\.?\s?com|mca|llm|ph\.?\s?d|md\b|ms\b|m\.?\s?ed|m\.?\s?pharm)/i;
const UG_SPECIFIC = /\b(b\.?\s?a\b|b\.?\s?sc|b\.?\s?com|b\.?\s?tech|b\.?\s?e\b|bba|bca|llb|mbbs|b\.?\s?ed|b\.?\s?pharm|bds|bams|bhms|nursing|b\.?\s?arch|ca\b|cma)/i;

export function isGraduateLevel(q: string): boolean {
  return DEGREE.test(q);
}

export function levelOf(q: string): LiveJob['level'] {
  if (ANY_GRAD.test(q)) return 'Any graduate';
  if (PG.test(q) && !UG_SPECIFIC.test(q)) return 'Postgraduate';
  return 'Specific degree';
}

const GROUPS: [LiveJobGroup, RegExp][] = [
  ['Electricity', /electric|power|vidyut|bijli|transco|genco|discom|pspcl|bescom|tangedco|tnpdcl|tneb|mseb|mahadiscom|mahatransco|wbsedcl|pgcil|powergrid|ntpc|nhpc|sjvn|thdc|neepco|ntpc|jserc|erc\b|energy/i],
  ['Water', /\bjal\b|water|sewerage|cmwssb|djb|cgwb|nwda|irrigation|i&fc|phed|wapcos/i],
  ['Banks & Finance', /\bbank|\bnabard|\bsbi\b|\bibps|\brbi\b|\bsidbi|\bexim|\blic\b|\bgic\b|insurance|\bnabfid|\bsebi\b|\bifsca|\bpfrda|\bifci\b|\bnhb\b/i],
  ['PSC / State Govt', /psc\b|public service commission|sssb|dsssb|osssc|hssc|upsssc|kea\b|state|district|collector|zilla|panchayat|municipal|corporation of|dcpu|dcwss|icds/i],
  ['Courts & Legal', /court|dlsa|slsa|legal services|tribunal|gstat|judicial|judge/i],
  ['Railways & Metro', /rail|\brrb|\brrc\b|metro|irctc|ircon|rites|konkan|dfccil|mrvc|rvnl|cris\b/i],
  ['Defence & Police', /\barmy\b|\bnavy\b|air force|\biaf\b|coast guard|\bdrdo|\blrde|\bbsf\b|\bcrpf|\bcisf|\bitbp|\bssb\b|assam rifles|police|defence|ordnance|\bhal\b|\bbel\b|\bbdl\b|\bgrse|\bmdl\b|goa shipyard/i],
  ['Universities & Research', /universit|iit\b|iit |nit\b|nit |iiit|iiser|iisc|iim\b|iim |csir|icar|icmr|isro|barc|bric|institute|college|school|kvs|nvs|amu\b|bhu\b|jnu\b|research|centre for|center for/i],
  ['Health', /nhm|aiims|hospital|health|medical|esic|pgimer|jipmer|nursing/i],
  ['PSU', /limited|ltd\b|ltd\.|corporation|nigam|bhel|ongc|iocl|gail|bpcl|hpcl|sail|nmdc|coal|ecil|rcf\b|nfl\b|bhavini|npcil/i],
];

export function groupOf(org: string, post: string): LiveJobGroup {
  const s = `${org} ${post}`;
  for (const [g, re] of GROUPS) if (re.test(s)) return g;
  return 'Central Govt';
}

/** "07-12-26" (DD-MM-YY) → end of that day in IST. */
export function parseDdMmYy(s: string): string | null {
  const m = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (!m) return null;
  const d = +m[1],
    mo = +m[2];
  let y = +m[3];
  if (y < 100) y += 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}T23:59:00+05:30`;
}

function clean(s: string | null | undefined) {
  return (s ?? '').replace(/\s+/g, ' ').trim();
}

interface RawRow {
  cells: string[];
  href: string;
}

/** Row groups from real <table>s: each table → its rows of cells. */
function tableRowGroups(doc: Document): RawRow[][] {
  const groups: RawRow[][] = [];
  for (const table of Array.from(doc.querySelectorAll('table'))) {
    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length < 2) continue;
    groups.push(
      rows.map((r) => ({
        cells: Array.from(r.querySelectorAll('th,td')).map((c) => clean(c.textContent)),
        href: (r.querySelector('a[href]') as HTMLAnchorElement | null)?.getAttribute('href') ?? '',
      })),
    );
  }
  return groups;
}

const DATE_RE = /\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}/;

/**
 * Fallback for div/list layouts (rows rendered as <li> or <div> with one child element per column).
 * The header row is the one whose text contains both "organi[sz]ation" and "deadline/last date".
 */
function listRowGroups(doc: Document): RawRow[][] {
  const candidates = Array.from(doc.querySelectorAll('li, [role="row"], .row, .tr, .job-row'));
  const header = candidates.find((el) => {
    const t = clean(el.textContent).toLowerCase();
    return /organi[sz]ation/.test(t) && /deadline|last date/.test(t) && t.length < 200;
  });
  const parent = header?.parentElement;
  const pool = parent ? Array.from(parent.children) : candidates;
  const rows: RawRow[] = [];
  for (const el of pool) {
    const kids = Array.from(el.children).filter((k) => clean(k.textContent));
    const href = (el.querySelector('a[href]') as HTMLAnchorElement | null)?.getAttribute('href') ?? '';
    if (kids.length >= 5) {
      rows.push({ cells: kids.map((k) => clean(k.textContent)), href });
      continue;
    }
    // Flat text row: "<Org link> 130 Staff Nurse GNM / B.Sc. Nursing 07-12-26 (7 days left) Detail"
    const text = clean(el.textContent);
    const date = text.match(DATE_RE);
    const orgText = clean(el.querySelector('a')?.textContent);
    if (!date || !orgText || !text.startsWith(orgText)) continue;
    const middle = text.slice(orgText.length, date.index).trim();
    const pm = middle.match(/^([\d,]+)\s+(.*)$/);
    const posts = pm ? pm[1] : '';
    const rest = pm ? pm[2] : middle;
    rows.push({ cells: [orgText, posts, rest, rest, date[0]], href });
  }
  if (!rows.length) return [];
  const headRow: RawRow = header
    ? { cells: Array.from(header.children).map((c) => clean(c.textContent)), href: '' }
    : { cells: [], href: '' };
  return [[headRow.cells.length >= 5 ? headRow : { cells: ['organization', 'posts', 'post name', 'qualification', 'deadline'], href: '' }, ...rows]];
}

function parseRowGroups(groups: RawRow[][], baseUrl: string, source: string, now: Date, seen: Set<string>): LiveJob[] {
  const out: LiveJob[] = [];
  for (const rows of groups) {
    const head = rows.find((r) => /organi[sz]ation|deadline|last date/i.test(r.cells.join(' ')) && !DATE_RE.test(r.cells.join(' '))) ?? rows[0];
    const labels = head.cells.map((l) => l.toLowerCase());
    const idx = (re: RegExp, fallback: number) => {
      const i = labels.findIndex((l) => re.test(l));
      return i >= 0 ? i : fallback;
    };
    const iOrg = idx(/organi[sz]ation|recruit|board|department|org/, 0);
    const iPosts = idx(/^posts?$|vacanc|no\.? of/, 1);
    const iPost = idx(/post name|name of post|post$/, 2);
    const iQual = idx(/qualif|education|eligib/, 3);
    const iDate = idx(/deadline|last date|closing/, 4);
    for (const r of rows) {
      if (r === head) continue;
      const text = r.cells;
      if (text.length < 4) continue;
      const dateCell = text[iDate] ?? text.find((t) => DATE_RE.test(t)) ?? '';
      const lastDateISO = parseDdMmYy(dateCell);
      if (!lastDateISO) continue;
      if (new Date(lastDateISO).getTime() < now.getTime()) continue; // expired → drop
      const qualification = text[iQual] ?? '';
      if (!isGraduateLevel(qualification)) continue; // 10th/12th/ITI/diploma-only → drop
      let url = '';
      try {
        url = r.href ? new URL(r.href, baseUrl).toString() : baseUrl;
      } catch {
        url = baseUrl;
      }
      const org = text[iOrg] ?? '';
      const post = text[iPost] ?? '';
      const key = `${org}|${post}|${lastDateISO}`.toLowerCase();
      if (!org || !post || seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: 'lj-' + key.replace(/[^a-z0-9]+/g, '-').slice(0, 80),
        org,
        posts: (text[iPosts] ?? '').replace(/[^\d,]/g, '') || '—',
        post,
        qualification,
        lastDateISO,
        url,
        group: groupOf(org, post),
        level: levelOf(qualification),
        source,
      });
    }
  }
  return out;
}

/**
 * Parse every job row of an aggregator page. Real HTML tables are read first (column order from the header row);
 * if the page has no usable table, a list/div layout with the same columns is tried.
 */
export function parseJobsTable(html: string, baseUrl: string, source: string, now: Date): LiveJob[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const seen = new Set<string>();
  const fromTables = parseRowGroups(tableRowGroups(doc), baseUrl, source, now, seen);
  if (fromTables.length) return fromTables;
  return parseRowGroups(listRowGroups(doc), baseUrl, source, now, seen);
}

export async function fetchLiveJobs(now: Date = new Date()): Promise<{ jobs: LiveJob[]; route: string; errors: string[] }> {
  const all: LiveJob[] = [];
  const errors: string[] = [];
  let route = '';
  for (const s of LIVE_JOBS_SOURCES) {
    try {
      const r = await fetchText(s.url, { direct: false, timeoutMs: 20000 });
      route = r.route;
      all.push(...parseJobsTable(r.text, s.url, s.name, now));
    } catch (e) {
      errors.push(`${s.name}: ${(e as Error).message}`);
    }
  }
  all.sort((a, b) => a.lastDateISO.localeCompare(b.lastDateISO));
  return { jobs: all, route, errors };
}

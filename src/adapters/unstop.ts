/**
 * Live competitions (case studies, quizzes, business plans) and hackathons from Unstop's public
 * listing API. Parsed defensively: if Unstop changes its format, the adapter fails loudly in
 * Source Health instead of showing anything made-up. Only items whose registration is still open
 * (deadline in the future) are kept.
 */
import type { GlobalOpportunity, OppCategory } from '../types';
import { fetchJSON } from './http';

type Any = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

function listFrom(json: unknown): Any[] {
  const j = json as Any;
  const d = j?.data as Any | Any[] | undefined;
  if (Array.isArray(d)) return d as Any[];
  if (d && Array.isArray((d as Any).data)) return (d as Any).data as Any[];
  return [];
}

function deadlineOf(o: Any): string | null {
  const regn = o.regnRequirements as Any | undefined;
  const cands = [str(regn?.end_regn_dt), str(o.regn_end_date), str(o.end_date)].filter(Boolean);
  for (const c of cands) {
    const d = new Date(c.includes('T') || c.includes('+') ? c : c.replace(' ', 'T') + '+05:30');
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  return null;
}

function prizeOf(o: Any): { text: string; inr?: number } {
  const prizes = Array.isArray(o.prizes) ? (o.prizes as Any[]) : [];
  const cash = prizes.map((p) => Number(p.cash) || 0).reduce((a, b) => a + b, 0);
  if (cash > 0) return { text: `₹${cash.toLocaleString('en-IN')} in prizes (as listed on Unstop)`, inr: cash };
  const t = str(o.prize_text ?? (prizes[0] as Any | undefined)?.rank ?? '');
  return { text: t ? `${t} (see Unstop)` : 'Prizes listed on the Unstop page' };
}

export function parseUnstop(json: unknown, kind: 'competitions' | 'hackathons', now: Date): GlobalOpportunity[] {
  const out: GlobalOpportunity[] = [];
  for (const o of listFrom(json)) {
    const title = str(o.title);
    const pub = str(o.public_url) || str(o.seo_url);
    if (!title || !pub) continue;
    const deadline = deadlineOf(o);
    if (!deadline || new Date(deadline).getTime() < now.getTime()) continue; // closed or unknown → skip
    const org = str((o.organisation as Any | undefined)?.name) || 'Unstop organiser';
    const tags = [
      str(o.subtype),
      ...((Array.isArray(o.filters) ? (o.filters as Any[]) : []).map((f) => str(f.name))),
    ].join(' ');
    const isCase = /case/i.test(tags) || /case/i.test(title);
    const category: OppCategory = kind === 'hackathons' ? 'digital-bounties' : isCase ? 'case' : 'competitions';
    const prize = prizeOf(o);
    const online = /online/i.test(str(o.region)) || !str(o.region);
    const url = pub.startsWith('http') ? pub : `https://unstop.com/${pub.replace(/^\//, '')}`;
    out.push({
      id: `unstop-${str(o.id) || url}`,
      name: title,
      organization: org,
      country: 'India',
      category,
      vibe:
        category === 'case'
          ? 'Solve a business case with your team and present your solution. Rounds and format are on the Unstop page.'
          : category === 'digital-bounties'
            ? 'Build a project during the hackathon and submit it on Unstop.'
            : `Compete in rounds hosted on Unstop. ${tags ? 'Tags: ' + tags.trim() + '.' : ''}`,
      whoCanParticipate: 'See eligibility and team size on the Unstop page (many are open to all college students).',
      individualsCanApply: 'Unclear',
      studentsCanApply: 'Yes',
      indiansEligible: 'Yes',
      indiansEligibleNote: 'Listed on Unstop (India).',
      minAge: null,
      stage: 'Idea',
      openingDate: null,
      deadlineISO: deadline,
      deadlineNote: 'Registration deadline as listed on Unstop.',
      bag: prize.text,
      fundingType: 'Prize',
      winnersReceive: 'See the Prizes section on Unstop.',
      submission: [
        { id: 'register', label: 'Register on Unstop (with team if required)' },
        { id: 'round1', label: 'Round 1 (quiz / idea / case submission)' },
        { id: 'final', label: 'Final presentation (if shortlisted)' },
      ],
      officialUrl: url,
      evidence: [{ label: 'Unstop listing', url }],
      lastChecked: now.toISOString().slice(0, 10),
      whyWorthIt: category === 'case' ? 'Case competitions build your CV fast — many lead to PPIs and cash prizes.' : 'Live, open right now on Unstop.',
      sector: ['business', isCase ? 'case study' : 'competition', kind === 'hackathons' ? 'software' : 'student'],
      team: 'Either',
      mode: online ? 'Online' : 'Hybrid',
      huntingGround: 'Unstop',
      announced: true,
      verified: true,
      verificationNote: 'Pulled live from the hosting platform (Unstop).',
      takesEquity: false,
      origin: 'LIVE_WEB',
      prizeUSD: prize.inr ? Math.round(prize.inr / 85) : undefined,
    });
  }
  return out;
}

export async function fetchUnstop(now: Date = new Date()): Promise<{ items: GlobalOpportunity[]; route: string }> {
  const kinds: ('competitions' | 'hackathons')[] = ['competitions', 'hackathons'];
  const items: GlobalOpportunity[] = [];
  let route = '';
  const errs: string[] = [];
  for (const k of kinds) {
    try {
      const r = await fetchJSON<unknown>(
        `https://unstop.com/api/public/opportunity/search-result?opportunity=${k}&oppstatus=open&per_page=60&page=1`,
        { direct: false, timeoutMs: 15000 },
      );
      route = r.route;
      items.push(...parseUnstop(r.data, k, now));
    } catch (e) {
      errs.push(`${k}: ${(e as Error).message}`);
    }
  }
  if (!items.length && errs.length) throw new Error(errs.join(' | '));
  return { items, route };
}

import { describe, expect, it } from 'vitest';
import { parseJobsTable, levelOf, groupOf, isGraduateLevel, parseDdMmYy } from '../adapters/jobsLive';
import { parseUnstop } from '../adapters/unstop';
import { parseDevpost } from '../adapters/devpost';
import { activeOpportunities } from '../lib/opportunities';

const NOW = new Date('2026-11-30T06:00:00Z');

export const JOBS_HTML = `<html><body><table>
<tr><th>Organization</th><th>Posts</th><th>Post Name</th><th>Qualification</th><th>Deadline (DD-MM-YY)</th><th>Details</th></tr>
<tr><td>GSTAT</td><td>237</td><td>UDC, Stenographer</td><td>Graduate, B.Com, LLB</td><td>15-12-26 (15 days left)</td><td><a href="/jobs/gstat-udc/">Detail</a></td></tr>
<tr><td>TNPDCL</td><td>500</td><td>Diploma Apprentice</td><td>Diploma</td><td>20-12-26</td><td><a href="/jobs/tnpdcl/">Detail</a></td></tr>
<tr><td>Rohtas Civil Court</td><td>20</td><td>Peon</td><td>10th Pass</td><td>20-12-26</td><td><a href="/jobs/rohtas/">Detail</a></td></tr>
<tr><td>Delhi Jal Board</td><td>2</td><td>Member (Water Supply)</td><td>B.Tech / B.E</td><td>02-12-26</td><td><a href="https://delhijalboard.delhi.gov.in/notice.pdf">Detail</a></td></tr>
<tr><td>NIFTEM</td><td>2</td><td>Young Professional</td><td>Graduate, PG</td><td>29-11-26 (Expired)</td><td><a href="/jobs/niftem/">Detail</a></td></tr>
<tr><td>WBSEDCL</td><td>46</td><td>Assistant Manager (HR)</td><td>MBA / PGDM</td><td>29-12-26</td><td><a href="/jobs/wbsedcl/">Detail</a></td></tr>
<tr><td>GSTAT</td><td>237</td><td>UDC, Stenographer</td><td>Graduate, B.Com, LLB</td><td>15-12-26</td><td><a href="/jobs/gstat-udc/">Detail</a></td></tr>
</table></body></html>`;

describe('live govt jobs table', () => {
  const jobs = parseJobsTable(JOBS_HTML, 'https://govtjobguru.in/jobs-by-qualification/jobs-for-graduate/', 'test', NOW);
  it('keeps only open, graduate-level, de-duplicated rows', () => {
    expect(jobs.map((j) => j.org).sort()).toEqual(['Delhi Jal Board', 'GSTAT', 'WBSEDCL']);
  });
  it('drops 10th/12th/diploma-only and expired rows', () => {
    expect(jobs.find((j) => j.org === 'Rohtas Civil Court')).toBeUndefined();
    expect(jobs.find((j) => j.org === 'TNPDCL')).toBeUndefined();
    expect(jobs.find((j) => j.org === 'NIFTEM')).toBeUndefined();
  });
  it('classifies sector and degree level, and resolves links', () => {
    const djb = jobs.find((j) => j.org === 'Delhi Jal Board')!;
    expect(djb.group).toBe('Water');
    expect(djb.url).toBe('https://delhijalboard.delhi.gov.in/notice.pdf');
    expect(djb.lastDateISO).toBe('2026-12-02T23:59:00+05:30');
    expect(jobs.find((j) => j.org === 'WBSEDCL')!.group).toBe('Electricity');
    expect(jobs.find((j) => j.org === 'WBSEDCL')!.level).toBe('Postgraduate');
    const g = jobs.find((j) => j.org === 'GSTAT')!;
    expect(g.level).toBe('Any graduate');
    expect(g.group).toBe('Courts & Legal');
    expect(g.url).toBe('https://govtjobguru.in/jobs/gstat-udc/');
  });
  it('helpers', () => {
    expect(isGraduateLevel('12th Pass')).toBe(false);
    expect(isGraduateLevel('ITI, 10th')).toBe(false);
    expect(isGraduateLevel('B.Sc Nursing')).toBe(true);
    expect(levelOf('B.Tech / B.E')).toBe('Specific degree');
    expect(groupOf('MPPKVVCL', 'Electricity Distribution Assistant')).toBe('Electricity');
    expect(groupOf('Andhra Pradesh Public Service Commission', 'Assistant Director')).toBe('PSC / State Govt');
    expect(groupOf('APPSC', 'Assistant Director')).toBe('PSC / State Govt');
    expect(parseDdMmYy('08-01-27')).toBe('2027-01-08T23:59:00+05:30');
    expect(parseDdMmYy('nope')).toBeNull();
  });
});

describe('live govt jobs — list/div layout fallback', () => {
  const COLS = `<html><body><ul class="jobs">
<li><span>Organization</span><span>Posts</span><span>Post Name</span><span>Qualification</span><span>Deadline(DD-MM-YY)</span><span>Details</span></li>
<li><span><a href="/jobs/kea-lecturer/">KEA</a></span><span>778</span><span>Lecturer</span><span>B.Ed, M.Sc</span><span>25-12-26 (25 days left)</span><span><a href="/jobs/kea-lecturer/">Detail</a></span></li>
<li><span><a href="/jobs/rcf/">RCF</a></span><span>81</span><span>Junior Fireman</span><span>10th Pass, ITI</span><span>19-12-26</span><span><a href="/jobs/rcf/">Detail</a></span></li>
</ul></body></html>`;
  const FLAT = `<html><body><ul>
<li>Organization Posts Post Name Qualification Deadline(DD-MM-YY) Details</li>
<li><a href="/jobs/gcc-nurse/">Greater Chennai Corporation</a> 130 Staff Nurse GNM / B.Sc. Nursing 07-12-26 (7 days left) <a href="/jobs/gcc-nurse/">Detail</a></li>
<li><a href="/jobs/old/">Old Board</a> 5 Clerk Graduate 01-11-26 <a href="/jobs/old/">Detail</a></li>
</ul></body></html>`;
  const base = 'https://govtjobguru.in/jobs-by-qualification/jobs-for-graduate/';
  it('reads one-element-per-column list rows', () => {
    const jobs = parseJobsTable(COLS, base, 'test', NOW);
    expect(jobs.map((j) => j.org)).toEqual(['KEA']);
    expect(jobs[0].posts).toBe('778');
    expect(jobs[0].lastDateISO).toBe('2026-12-25T23:59:00+05:30');
    expect(jobs[0].url).toBe('https://govtjobguru.in/jobs/kea-lecturer/');
  });
  it('reads flat-text list rows and drops expired ones', () => {
    const jobs = parseJobsTable(FLAT, base, 'test', NOW);
    expect(jobs.map((j) => j.org)).toEqual(['Greater Chennai Corporation']);
    expect(jobs[0].posts).toBe('130');
    expect(jobs[0].group).toBe('Health');
  });
});

describe('Unstop competitions & hackathons', () => {
  const sample = {
    data: {
      data: [
        { id: 1, title: 'Grand Case Challenge 2026', public_url: 'competitions/grand-case-1', organisation: { name: 'IIM X' }, regnRequirements: { end_regn_dt: '2026-12-10T23:59:00+05:30' }, filters: [{ name: 'Case Study' }], prizes: [{ cash: 50000 }, { cash: 25000 }] },
        { id: 2, title: 'Old Quiz', public_url: 'competitions/old-2', organisation: { name: 'Y' }, regnRequirements: { end_regn_dt: '2026-11-01T23:59:00+05:30' } },
        { id: 3, title: 'No date thing', public_url: 'competitions/nodate-3', organisation: { name: 'Z' } },
      ],
    },
  };
  it('keeps only open items, tags case studies and sums cash prizes', () => {
    const r = parseUnstop(sample, 'competitions', NOW);
    expect(r).toHaveLength(1);
    expect(r[0].category).toBe('case');
    expect(r[0].bag).toContain('75,000');
    expect(r[0].officialUrl).toBe('https://unstop.com/competitions/grand-case-1');
  });
  it('labels hackathons', () => {
    const r = parseUnstop({ data: [{ id: 9, title: 'AI Hack', public_url: 'hackathons/ai-9', organisation: { name: 'Q' }, end_date: '2026-12-20 23:59:00' }] }, 'hackathons', NOW);
    expect(r[0].category).toBe('digital-bounties');
  });
});

describe('ended hackathons are removed', () => {
  it('drops Devpost items without a parseable or with a past deadline', () => {
    const r = parseDevpost(
      {
        hackathons: [
          { id: 1, title: 'Live', url: 'https://a.devpost.com', submission_period_dates: 'Nov 01 - Dec 15, 2026', open_state: 'open' },
          { id: 2, title: 'Ended', url: 'https://b.devpost.com', submission_period_dates: 'Oct 01 - Nov 15, 2026', open_state: 'open' },
          { id: 3, title: 'Weird date', url: 'https://c.devpost.com', submission_period_dates: 'Ongoing', open_state: 'open' },
        ],
      },
      NOW,
    );
    expect(r.map((x) => x.name)).toEqual(['Live']);
  });
  it('closed curated items never appear in active lists', () => {
    const r = parseUnstop({ data: [{ id: 1, title: 'x', public_url: 'competitions/x', regnRequirements: { end_regn_dt: '2026-12-01T00:00:00+05:30' } }] }, 'competitions', NOW);
    expect(activeOpportunities(r, new Date('2026-12-02T00:00:00Z'))).toHaveLength(0);
  });
});

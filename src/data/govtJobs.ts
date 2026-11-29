/**
 * Government jobs for graduates — checked on 29 Nov 2026.
 * Details were cross-checked across job-news sites (named in `sources`) because most official
 * recruitment pages are PDFs that could not be opened from our build machine. Every card therefore
 * says "Confirm on the official site" and links the official apply page. Nothing is invented:
 * unknown values are written as "See notification".
 */
export type JobGroup = 'Banking' | 'Central Govt' | 'PSU' | 'University' | 'UPSC' | 'Railways' | 'SSC' | 'State';

export interface GovtJob {
  id: string;
  title: string; // plain-English post name
  org: string;
  group: JobGroup;
  posts: string;
  qualification: string; // plain words
  anyGraduate: boolean; // true only if any-discipline degree is enough
  age: string;
  lastDateISO: string; // absolute instant (IST offset written out)
  lastDateNote?: string;
  fee?: string;
  location: string;
  applyUrl: string;
  infoUrl?: string;
  whatYouDo: string;
  sources: { label: string; url: string }[];
  checked: string;
}

const CHECKED = '2026-11-29';

export const OPEN_JOBS: GovtJob[] = [
  {
    id: 'gbpnihe-field-assistant-2026',
    title: 'Field Assistant (project post)',
    org: 'G.B. Pant National Institute of Himalayan Environment',
    group: 'Central Govt',
    posts: '1',
    qualification: 'Graduate in any subject',
    anyGraduate: true,
    age: 'Up to 50',
    lastDateISO: '2026-12-02T23:59:00+05:30',
    lastDateNote: 'Walk-in interview on 4 Dec, 10 am at Kosi-Katarmal, Almora. Temporary, project-based post · ₹18,000/month.',
    location: 'Almora, Uttarakhand',
    applyUrl: 'https://gbpihed.gov.in/vacancy.php',
    whatYouDo: 'Help with field data collection in the Himalayas. Computer skills and soil/water/air monitoring experience are a plus, not a must.',
    sources: [{ label: 'FreeJobAlert summary of the notice', url: 'https://www.freejobalert.com/articles/gbpnihe-field-assistant-recruitment-2026-3085373' }],
    checked: CHECKED,
  },
  {
    id: 'upsc-advt-12-2026',
    title: 'Dental Surgeon, Ayurveda / Homeopathy Physician, Scientist ‘B’',
    org: 'UPSC (Advt. 12/2026)',
    group: 'UPSC',
    posts: '13',
    qualification: 'Professional degree for the post (e.g. BDS, BAMS, BHMS) — see notification',
    anyGraduate: false,
    age: 'Post-wise — see notification',
    lastDateISO: '2026-12-04T18:00:00+05:30',
    lastDateNote: 'Apply on UPSC’s ORA portal before 6 pm.',
    location: 'Central Govt / NDMC',
    applyUrl: 'https://upsconline.nic.in',
    infoUrl: 'https://www.upsc.gov.in/recruitment/recruitment-advertisement',
    whatYouDo: 'Permanent Group A gazetted posts for doctors and scientists.',
    sources: [
      { label: 'JobYaari summary', url: 'https://www.jobyaari.com/blogdetails/upsc-recruitment-2026-apply-online-for-13-dental-surgeon-scientist-b-physician-posts' },
      { label: 'MySarkariNaukri summary', url: 'https://www.mysarkarinaukri.com/upsc-jobs/168808/' },
    ],
    checked: CHECKED,
  },
  {
    id: 'exim-mt-manager-2026',
    title: 'Management Trainee & Manager',
    org: 'EXIM Bank (Export-Import Bank of India)',
    group: 'Banking',
    posts: '120 (90 Trainee + 30 Manager)',
    qualification: 'Graduation (60%) plus MBA/CA, or LLB, or B.E./B.Tech — depends on the post',
    anyGraduate: false,
    age: 'Trainee 21–28 · Manager 24–30 (relaxation for reserved categories)',
    lastDateISO: '2026-12-11T23:59:00+05:30',
    lastDateNote: 'Closing time not stated in the summary we checked — apply early. Written exam expected in December.',
    fee: '₹600 (₹100 for SC/ST/PwBD/EWS/women)',
    location: 'All India',
    applyUrl: 'https://www.eximbankindia.in/careers',
    whatYouDo: 'Officer roles in credit, treasury, legal, IT, HR and more at India’s export bank.',
    sources: [{ label: 'Odisha Jobs Desk summary (Advt. HRM/MT/M/2026-27/05)', url: 'https://odishajobsdesk.in/?p=26016' }],
    checked: CHECKED,
  },
  {
    id: 'nlc-graduate-executive-2026',
    title: 'Graduate Executive (Engineering)',
    org: 'NLC India Ltd (Advt. 10/2026)',
    group: 'PSU',
    posts: '143 (Mechanical 66, Electrical 44, Civil 23, Mining 10)',
    qualification: 'Engineering degree in the branch + GATE score (check which GATE year)',
    anyGraduate: false,
    age: 'Up to 30',
    lastDateISO: '2026-12-14T17:00:00+05:30',
    fee: '₹854 (₹354 for SC/ST/PwBD)',
    location: 'All India (NLC units)',
    applyUrl: 'https://web.nlcindia.in/rec102026/index.php',
    infoUrl: 'https://www.nlcindia.in/nlcilapi/cmp/static/downloadfile/96733',
    whatYouDo: 'Entry-level engineer at a central power & mining PSU.',
    sources: [{ label: 'SarkariResult summary', url: 'https://www.sarkariresult.com/2026/nlc-graduate-executive-2026/' }],
    checked: CHECKED,
  },
  {
    id: 'bhu-non-teaching-medical-2026',
    title: 'Non-teaching posts (medical units) — Group A, B, C',
    org: 'Banaras Hindu University (Advt. 06/2026-27)',
    group: 'University',
    posts: 'About 600 (sites differ: 601 vs 633)',
    qualification: 'Varies — many need a specific degree (B.Sc Nursing, B.Sc MLT, MBBS…); some need only 12th/diploma',
    anyGraduate: false,
    age: 'Group A up to 40 · Group B up to 35 · Group C up to 32 (as on 15 Dec)',
    lastDateISO: '2026-12-15T17:00:00+05:30',
    fee: 'Group A ₹1,000 · Group B/C ₹500 · Nil for SC/ST/PwBD/women',
    location: 'Varanasi',
    applyUrl: 'https://bhunt.samarth.edu.in/index.php/site/login',
    infoUrl: 'https://www.bhu.ac.in/rac/non-teaching',
    whatYouDo: 'Hospital and medical-unit jobs: nursing, technicians, therapists, medical records, officers.',
    sources: [
      { label: 'FreeJobAlert summary', url: 'https://www.freejobalert.com/articles/bhu-recruitment-2026-apply-online-for-601-group-a-b-and-c-posts-3082050' },
      { label: 'Careers360 summary', url: 'https://competition.careers360.com/articles/bhu-non-teaching-recruitment' },
    ],
    checked: CHECKED,
  },
  {
    id: 'cdb-35-posts-2026',
    title: 'Officers, Field Officer, Clerk & more (35 posts)',
    org: 'Coconut Development Board (Ministry of Agriculture)',
    group: 'Central Govt',
    posts: '35 (incl. 13 Lower Division Clerk, 5 Field Officer)',
    qualification: 'Varies by post — officer posts need a degree; check each post in the notice',
    anyGraduate: false,
    age: 'Post-wise — counted on the last date',
    lastDateISO: '2026-12-21T23:59:00+05:30',
    fee: '₹300 where applicable (Nil for SC/ST/PwBD/ex-servicemen/women)',
    location: 'Kochi & offices across India',
    applyUrl: 'https://www.coconutboard.gov.in',
    whatYouDo: 'Admin, field and office jobs at a central government board.',
    sources: [
      { label: 'SarkariJobs summary', url: 'https://www.sarkarijobs.com/coconut-development-board-recruitment-2026-announced-apply-to-35-officer-clerk-and-other-vacancies-now/' },
      { label: 'BankersAdda summary', url: 'https://www.bankersadda.com/cdb-recruitment-2026-notification-out/' },
    ],
    checked: CHECKED,
  },
];

/** Big yearly exams whose 2026 window has closed — shown as "next round" so nobody misses the next one. */
export const NEXT_ROUND: { id: string; title: string; org: string; closed: string; note: string; url: string; source: string }[] = [
  { id: 'ssc-cgl', title: 'Combined Graduate Level (CGL)', org: 'Staff Selection Commission', closed: '22 Jun 2026', note: 'Any graduate · 12,256 posts last time. Next notification not announced yet.', url: 'https://ssc.gov.in', source: 'https://business-standard.com/education/news/ssc-cgl-2026-notification-released-for-12-256-vacancies-applications-begin-nc-126052200772_1.html' },
  { id: 'sbi-po', title: 'Probationary Officer (PO)', org: 'State Bank of India', closed: '8 Jul 2026', note: 'Any graduate, 21–30 · 1,500 posts last time.', url: 'https://sbi.bank.in/web/careers', source: 'https://www.businesstoday.in/education/exams/story/sbi-po-2026-notification-out-1500-vacancies-open-check-eligibility-criteria-exam-date-how-to-apply-and-more-538035-2026-06-19' },
  { id: 'ibps-po', title: 'Probationary Officer / Management Trainee', org: 'IBPS (public sector banks)', closed: '21 Jul 2026', note: 'Any graduate · usually notified mid-year.', url: 'https://www.ibps.in', source: 'https://centralstatejobs.in/hi/jobs/ibps-pomt-recruitment-2026-6715-vacancies' },
  { id: 'rrb-ntpc-grad', title: 'NTPC Graduate posts (CEN 06/2026)', org: 'Railway Recruitment Boards', closed: '6 Nov 2026', note: '3,548 posts · exam expected in the 4th week of Dec 2026.', url: 'https://www.rrbapply.gov.in', source: 'https://testbook.com/news/rrb-ntpc-graduate-level-recruitment-2026-out/' },
];

export const JOB_PORTALS: { name: string; url: string; what: string }[] = [
  { name: 'SSC', url: 'https://ssc.gov.in', what: 'CGL, CHSL, Stenographer, CPO' },
  { name: 'UPSC', url: 'https://www.upsc.gov.in', what: 'Civil Services & direct recruitment' },
  { name: 'IBPS', url: 'https://www.ibps.in', what: 'Bank PO, Clerk, SO, RRB' },
  { name: 'SBI Careers', url: 'https://sbi.bank.in/web/careers', what: 'SBI PO, Clerk, specialists' },
  { name: 'Railways (RRB)', url: 'https://www.rrbapply.gov.in', what: 'NTPC, Group D, JE' },
  { name: 'Employment News', url: 'https://www.employmentnews.gov.in', what: 'Weekly official job paper' },
  { name: 'National Career Service', url: 'https://www.ncs.gov.in', what: 'Govt job portal for all' },
];

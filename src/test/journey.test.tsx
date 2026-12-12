import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { AppProvider } from '../store/AppContext';
import { installFetchMock, NOW } from './fixtures';
import { clearHttpCache } from '../adapters/http';
import { STORAGE_KEYS } from '../config';
import { DEFAULT_VAULT } from '../lib/storage';
import { OPEN_JOBS } from '../data/govtJobs';

function mount() {
  return render(
    <AppProvider autoPoll={false} clock={() => NOW}>
      <App />
    </AppProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  clearHttpCache();
  history.replaceState(null, '', '/#home');
  window.scrollTo = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe('E2E primary user journey', () => {
  it('home → story (auto-read) → term → AI follow-up → my words → source → earlier day → opportunities → checklist → govt job → my tracker', async () => {
    localStorage.setItem(STORAGE_KEYS.vault, JSON.stringify({ ...DEFAULT_VAULT, gemini: 'test-key', routerOrder: ['gemini', 'groq', 'openrouter'] }));
    installFetchMock();
    const user = userEvent.setup();
    mount();

    // 1. Home: refresh, top story appears with a simple time (no IST/UTC)
    await user.click(screen.getByRole('button', { name: 'Refresh news' }));
    const headline = await screen.findByRole('button', { name: /^RBI keeps repo rate unchanged/ }, { timeout: 4000 });
    expect(screen.getByText(/Top story/i)).toBeInTheDocument();
    expect(screen.queryByText(/\bIST\b/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Good (morning|afternoon|evening)|Up late/ })).toBeInTheDocument();

    // 2. Story — auto-marks read
    await user.click(headline);
    expect(await screen.findByText(/Plain-English TL;DR/i, {}, { timeout: 4000 })).toBeInTheDocument();
    await waitFor(() => {
      const u = JSON.parse(localStorage.getItem(STORAGE_KEYS.user)!);
      expect(Object.keys(u.readMap)).toHaveLength(1);
    });
    expect(screen.getByText(/written by Gemini/)).toBeInTheDocument();

    // 3. Tap a term
    await user.click(screen.getAllByRole('button', { name: /^repo rate$/i })[0]);
    const drawer = screen.getByRole('complementary', { name: /Research drawer/i });
    expect(await within(drawer).findByText(/17yo everyday analogy/i)).toBeInTheDocument();

    // 4. Ask AI
    await user.click(within(drawer).getByRole('button', { name: /Story AI Research Chat/i }));
    await user.click(within(drawer).getByRole('button', { name: /Who benefits most\?/i }));
    expect(await within(drawer).findByText(/Borrowers and banks benefit most/)).toBeInTheDocument();
    await user.click(within(drawer).getByRole('button', { name: /Close drawer/i }));

    // 5. Write it in my words
    await user.type(screen.getByLabelText('My framing'), 'RBI chilled on rates. EMIs same for now.');
    await user.click(screen.getByRole('button', { name: /Save my framing/i }));
    expect(screen.getByText(/Saved to My Knowledge/)).toBeInTheDocument();

    // 6. Source link
    expect(screen.getByRole('link', { name: /Read original/ })).toHaveAttribute('href', 'https://www.rbi.org.in/pr/1');

    // 7. News → earlier day (archive)
    await user.click(screen.getAllByRole('button', { name: /^News$/ })[0]);
    const daySel = await screen.findByLabelText('Pick a day');
    await user.selectOptions(daySel, (daySel as HTMLSelectElement).options[1].value);
    expect(await screen.findByText(/GST council meeting outcome/)).toBeInTheDocument();

    // 8. Opportunities — idea-stage + India-eligible
    await user.click(screen.getAllByRole('button', { name: /^Opportunities$/ })[0]);
    await user.click(screen.getByRole('button', { name: 'More filters' }));
    await user.selectOptions(screen.getByLabelText('Stage'), 'Idea');
    await user.selectOptions(screen.getByLabelText('Eligibility'), 'india');
    expect(screen.queryByText('D-Prize Global Competition 2026/27')).toBeInTheDocument();
    expect(screen.queryByText('L’Oréal Brandstorm 2027')).not.toBeInTheDocument();
    const thielCard = screen.getByText('Thiel Fellowship').closest('div.rounded-2xl') as HTMLElement;
    await user.click(within(thielCard).getByRole('button', { name: /Full details/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/21 · /)).toBeInTheDocument();
    await user.click(within(dialog).getByLabelText(/Online application/));
    await user.selectOptions(within(dialog).getByLabelText('Tracker stage'), 'Drafting Application');
    expect(within(dialog).getByText(/1\/3 Done/)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    // 9. Govt jobs — official apply link + my status
    await user.click(screen.getAllByRole('button', { name: /^Govt Jobs$/ })[0]);
    expect(await screen.findByRole('heading', { name: 'Government Jobs' })).toBeInTheDocument();
    // the hand-checked list changes daily, so use whichever open job has the latest last date
    const job = [...OPEN_JOBS].sort((a, b) => Date.parse(b.lastDateISO) - Date.parse(a.lastDateISO))[0];
    const jobCard = screen.getByText(job.title).closest('div.rounded-2xl') as HTMLElement;
    expect(within(jobCard).getByRole('link', { name: /Apply on official site/ })).toHaveAttribute('href', job.applyUrl);
    await user.selectOptions(within(jobCard).getByLabelText(/My status for/), 'Applied');
    // full live list of graduate jobs (10th/12th-only and expired rows are filtered out)
    expect(await screen.findByText('Member (Water Supply)', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Details & apply/ })).toHaveAttribute('href', 'https://djb.example/notice.pdf');

    // 10. My learning & tracker
    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('menuitem', { name: /My learning & tracker/ }));
    expect(await screen.findByText(/My opportunity applications/)).toBeInTheDocument();
    const row = screen.getAllByText('Thiel Fellowship').map((n) => n.closest('tr')).find(Boolean)!;
    expect(within(row).getByText('1/3 Done')).toBeInTheDocument();
    expect(screen.getByText(/RBI chilled on rates/)).toBeInTheDocument();
    expect(screen.getByText('Applied')).toBeInTheDocument();
  }, 25000);

  it('read/unread and application checklist state persist across reloads', async () => {
    installFetchMock();
    const user = userEvent.setup();
    const { unmount } = mount();
    await user.click(screen.getByRole('button', { name: 'Refresh news' }));
    await screen.findByRole('button', { name: /^RBI keeps repo rate unchanged/ }, { timeout: 4000 });
    await user.click(screen.getAllByRole('button', { name: /^News$/ })[0]);
    const btn = await screen.findByRole('button', { name: /^Sensex climbs/ });
    await user.click(btn); // opening marks read
    await user.click(screen.getAllByRole('button', { name: /^Opportunities$/ })[0]);
    const card = screen.getByText('Emergent Ventures India').closest('div.rounded-2xl') as HTMLElement;
    await user.click(within(card).getByRole('button', { name: /Full details/ }));
    await user.click(within(screen.getByRole('dialog')).getByLabelText(/EV online application/));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    unmount();
    history.replaceState(null, '', '/#news');
    const second = mount();
    expect(await screen.findByText(/Sensex climbs.*/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText(/· Read/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('menuitem', { name: /My learning & tracker/ }));
    const row = (await screen.findAllByText('Emergent Ventures India')).map((n) => n.closest('tr')).find(Boolean)!;
    expect(within(row).getByText('1/3 Done')).toBeInTheDocument();
    second.unmount();
  });
});

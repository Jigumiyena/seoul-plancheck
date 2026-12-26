import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { parsePlanFromHash } from '../engine/sharePlan';

const SIMULATE_LABEL = /Simulate: the day before is a public holiday/i;

function decodeBase64UrlJson(encoded: string): Record<string, unknown> {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
}

afterEach(() => {
  window.location.hash = '';
});

describe('Seoul PlanCheck v2 UI', () => {
  it('starts user-first: v3.4 headline, the 3-cell row, the one black CTA and the real proof card', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Is your Seoul day open?');
    expect(document.body).toHaveTextContent('Check it. Fix it. Keep your Seoul day.');
    expect(document.body).not.toHaveTextContent('AWS Amplify Your Ideas · #commercial-potential');
    expect(document.body).not.toHaveTextContent('Five things a map app does not do');
    expect(screen.getByTestId('day-trio')).toHaveTextContent('Tue, Mar 2');
    expect(screen.getByTestId('day-trio')).toHaveTextContent('5');
    expect(screen.getByTestId('day-trio')).toHaveTextContent('2 closed');
    expect(screen.getByTestId('check-my-day')).toHaveTextContent('Check my day');
    expect(screen.getByTestId('evidence-card')).toHaveTextContent('Gyeongbokgung Palace');
    // the four examples + Fix my day still exist — inside the editor / result band
    expect(screen.getByTestId('tuesday-demo')).toHaveTextContent('Winter Tuesday · Jan 5');
    expect(screen.getByTestId('holiday-demo')).toHaveTextContent('Holiday trap · Mar 2');
    expect(screen.getByTestId('sample-demo')).toHaveTextContent('Clean Wednesday');
    expect(screen.getByTestId('concierge-demo')).toHaveTextContent('Hotel guest');
    expect(screen.getByTestId('fix-my-day')).toHaveTextContent('Fix my day');
    expect(document.querySelector('.v34-micro')).toHaveTextContent('Free · No sign-up · Opens right away');
  });

  it('v3.2 opens on the real failing day (Tue, Mar 2, 2027, the day after 삼일절) so the aha is on the first screen', () => {
    render(<App />);
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Mar 2, 2027');
    expect(screen.getByTestId('prev-holiday-chip')).toHaveTextContent('삼일절');
    const summary = screen.getByTestId('summary');
    expect(summary).toHaveTextContent("2 can't visit");
    expect(summary).toHaveTextContent('3 look good');
    // v3.2: a zero count is never shown as a chip.
    expect(screen.queryByTestId('count-caution')).not.toBeInTheDocument();
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '2 conflicts found. 0 fixed. 2 still need your choice.',
    );
    expect(screen.getByTestId('aha-banner')).toHaveTextContent(
      'A backup plan can fail for the same reason as the original plan.',
    );
    expect(screen.getByTestId('fix-my-day')).toBeInTheDocument();
    // No 0-fix stats block before any fix is applied, and a quiet source badge.
    expect(screen.queryByTestId('fix-stats')).not.toBeInTheDocument();
    expect(screen.getByTestId('source-badge')).toHaveTextContent('Source:');
    // v3.3: every stop starts collapsed as one scannable line (traffic light + time + name + reason).
    // A conflicting stop carries one prominent quick Swap button; a clean stop does not.
    expect(screen.getByTestId('stop-holiday-1').querySelector('details')).not.toHaveAttribute('open');
    expect(screen.getByTestId('stop-holiday-2').querySelector('details')).not.toHaveAttribute('open');
    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('🔴 Closed');
    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('Closed on Tuesdays');
    expect(screen.getByTestId('quick-swap-holiday-1')).toHaveTextContent('Swap');
    expect(screen.getByTestId('stop-holiday-2')).toHaveTextContent('🟢 Open');
    expect(screen.queryByTestId('quick-swap-holiday-2')).not.toBeInTheDocument();
    // The backup-plan alert is a compact <details> (collapsed, one-line summary).
    expect(screen.getByTestId('aha-banner').tagName.toLowerCase()).toBe('details');
    expect(screen.getByTestId('aha-banner')).not.toHaveAttribute('open');
    expect(screen.getByTestId('aha-banner')).toHaveTextContent('Deoksugung Palace');
  });

  it('Clean Wednesday (Jan 6, 2027): 4 look good, no zero chips, no empty Fix my day, and a one-line route to the failing day', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('sample-demo'));

    expect(screen.getByTestId('date-label')).toHaveTextContent('Wednesday, Jan 6, 2027');
    const summary = screen.getByTestId('summary');
    expect(summary).toHaveTextContent('4 look good');
    expect(screen.queryByTestId('count-closed')).not.toBeInTheDocument();
    expect(screen.queryByTestId('count-caution')).not.toBeInTheDocument();
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      'All 4 stops fit the published hours, with no overlapping visits or tight transfers (transfer times are estimates).',
    );
    expect(screen.getByTestId('timeline')).toBeInTheDocument();
    // v3.2: an enabled empty Fix my day and 0 stats are gone.
    expect(screen.queryByTestId('fix-my-day')).not.toBeInTheDocument();
    expect(screen.queryByTestId('fix-stats')).not.toBeInTheDocument();
    expect(screen.getByTestId('clean-line')).toHaveTextContent('No conflicts. Nothing to fix.');
    expect(screen.getByTestId('clean-banner')).toBeInTheDocument();
    expect(screen.getByTestId('see-failing-day')).toBeInTheDocument();

    await user.click(screen.getByTestId('see-failing-day'));
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Mar 2, 2027');
  });

  it('Try a Tuesday in Seoul: 3 look good / 1 check first / 2 can\'t visit, no overlap, one data note', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('tuesday-demo'));

    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    const summary = screen.getByTestId('summary');
    expect(summary).toHaveTextContent('3 look good');
    expect(summary).toHaveTextContent('1 check first');
    expect(summary).toHaveTextContent("2 can't visit");
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '3 conflicts found. 0 fixed. 3 still need your choice. Plus 1 data note to verify.',
    );
    expect(screen.getByTestId('data-notes')).toHaveTextContent('planned notice');

    // P1-02: no 15-min overlap between N Seoul Tower and Cafe Dalgang anymore.
    expect(screen.queryByTestId('overlap-demo-5-demo-6')).not.toBeInTheDocument();
    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('Closed on Tuesdays');
    expect(screen.getByTestId('stop-demo-3')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-demo-5')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-demo-5')).toHaveTextContent('Planned closure notice');
    expect(screen.getByTestId('stop-demo-6')).toHaveAttribute('data-verdict', 'CAUTION');

    expect(screen.getByTestId('swap-demo-1')).toHaveTextContent('Swap to Deoksugung Palace');
    expect(screen.getByTestId('swap-demo-5')).toHaveTextContent('Swap to Namsan Cable Car');
  });

  it('Try a Tuesday after a Holiday (Mar 2, 2027): real 삼일절 shift closes Gyeongbokgung and the Deoksugung backup', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('holiday-demo'));

    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Mar 2, 2027');
    expect(screen.getByTestId('prev-holiday-chip')).toHaveTextContent('삼일절');
    const summary = screen.getByTestId('summary');
    expect(summary).toHaveTextContent('3 look good');
    expect(screen.queryByTestId('count-caution')).not.toBeInTheDocument();
    expect(summary).toHaveTextContent("2 can't visit");
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '2 conflicts found. 0 fixed. 2 still need your choice.',
    );

    const aha = screen.getByTestId('aha-banner');
    expect(aha).toHaveTextContent('A backup plan can fail for the same reason as the original plan.');
    expect(aha).toHaveTextContent('Deoksugung Palace');

    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('Closed on Tuesdays');
    expect(screen.getByTestId('stop-holiday-3')).toHaveTextContent("Monday's closure moved to Tuesday");
    const rejected = screen.getByTestId('rejected-holiday-1');
    expect(rejected).toHaveTextContent('Deoksugung Palace');
    expect(rejected).toHaveTextContent("Monday's closure moved to Tuesday");

    // The holiday demo has no overlapping visits or tight transfers.
    expect(screen.queryByTestId('count-overlap')).not.toBeInTheDocument();
    expect(screen.queryByTestId('count-transfer')).not.toBeInTheDocument();
  });

  it('P0-01 regression: changing Bukchon to 10:00 flags the 60-minute overlap and never says All stops fit', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('sample-demo'));

    const bukchonArrival = screen.getByLabelText('Arrival time at Bukchon Hanok Village — Red Zone');
    fireEvent.change(bukchonArrival, { target: { value: '10:00' } });

    const overlap = screen.getByTestId('overlap-sample-1-sample-2');
    expect(overlap).toHaveTextContent('Your visits overlap by 60 minutes.');
    expect(overlap).toHaveTextContent("You're still at Gyeongbokgung Palace (until 11:00 AM)");
    expect(overlap).toHaveTextContent('begins at 10:00 AM');
    expect(screen.getByTestId('count-overlap')).toHaveTextContent('1 overlap');
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '1 conflict found. 0 fixed. 1 still needs your choice.',
    );
    expect(screen.getByTestId('summary-line')).not.toHaveTextContent('All 4 stops fit');
    // Both places still pass their own opening rules — the whole-day check is what catches it.
    expect(screen.getByTestId('stop-sample-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-sample-2')).toHaveAttribute('data-verdict', 'GO');
  });

  it('P0-01 regression: a tight transfer shows the estimated buffer and shortfall', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('sample-demo'));

    fireEvent.change(screen.getByLabelText('Arrival time at Bukchon Hanok Village — Red Zone'), {
      target: { value: '11:10' },
    });
    const transfer = screen.getByTestId('transfer-sample-1-sample-2');
    expect(transfer).toHaveTextContent('Only 10 min to get from Gyeongbokgung Palace to Bukchon Hanok Village — Red Zone');
    expect(transfer).toHaveTextContent('Estimated transfer time · 10–15 min');
    expect(transfer).toHaveTextContent('short by 5 minutes');
    expect(transfer).toHaveTextContent('live traffic is not included');
    expect(screen.getByTestId('count-transfer')).toHaveTextContent('1 tight transfer');
  });

  it('Fix my day on the holiday demo swaps to an unused museum, keeps the rest, and leaves Changdeokgung Unresolved with a day-move suggestion', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('holiday-demo'));
    await user.click(screen.getByTestId('fix-my-day'));

    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('National Museum of Korea');
    expect(screen.getByTestId('stop-holiday-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-holiday-3')).toHaveAttribute('data-verdict', 'CLOSED');

    const beforeAfter = screen.getByTestId('before-after');
    expect(beforeAfter).toHaveTextContent('Fix my day');
    expect(beforeAfter).toHaveTextContent('Gyeongbokgung Palace');
    expect(beforeAfter).toHaveTextContent('National Museum of Korea');

    const fixSummary = screen.getByTestId('fix-summary-fix-1');
    expect(fixSummary).toHaveTextContent('4 of 5 places kept');
    expect(fixSummary).toHaveTextContent('0/0 locked kept');
    expect(fixSummary).toHaveTextContent('1 unresolved');

    const unresolved = screen.getByTestId('unresolved-fix-1');
    expect(unresolved).toHaveTextContent('Changdeokgung Palace');
    expect(unresolved).toHaveTextContent('Day move suggestion');
    expect(unresolved).toHaveTextContent('Wednesday, Mar 3, 2027');
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '2 conflicts found. 1 fixed. 1 still needs your choice.',
    );
    expect(screen.getByTestId('fix-stats')).toHaveTextContent('1 fix applied');
    expect(screen.getByTestId('fix-stats')).toHaveTextContent('1 currently resolved');
    expect(screen.getByTestId('fix-stats')).toHaveTextContent('1 remaining conflict');
  });

  it('Hotel concierge example: Fix my day repairs two stops in one click and never moves the locked 4:00 PM stop', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('concierge-demo'));

    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    expect(screen.getByTestId('lock-time-concierge-4')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Arrival time at Namsangol Hanok Village & Traditional Garden')).toHaveValue('16:00');

    await user.click(screen.getByTestId('fix-my-day'));

    expect(screen.getByTestId('stop-concierge-1')).toHaveTextContent('Deoksugung Palace');
    expect(screen.getByTestId('stop-concierge-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-concierge-3')).toHaveTextContent('Namsan Cable Car');
    expect(screen.getByTestId('stop-concierge-3')).toHaveAttribute('data-verdict', 'GO');
    // The locked 4:00 PM stop is untouched (v3.3.1 splits the long name onto two lines).
    expect(screen.getByTestId('stop-concierge-4')).toHaveTextContent('Namsangol Hanok Village');
    expect(screen.getByTestId('stop-concierge-4')).toHaveTextContent('Traditional Garden');
    expect(screen.getByLabelText('Arrival time at Namsangol Hanok Village & Traditional Garden')).toHaveValue('16:00');
    expect(screen.getByTestId('lock-time-concierge-4')).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByTestId('fix-summary-fix-1')).toHaveTextContent('3 of 5 places kept');
    expect(screen.getByTestId('fix-summary-fix-1')).toHaveTextContent('1/1 locked kept');
    expect(screen.getByTestId('fix-summary-fix-1')).toHaveTextContent('0 unresolved');
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      'All clear after 2 fixes. 5 stops checked, no conflicts left.',
    );
    expect(screen.queryByTestId('unresolved-fix-1')).not.toBeInTheDocument();
  });

  it('P0-03: applying a swap then flipping the holiday turns the fix into an invalidated fix (not counted as fixed)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('tuesday-demo'));

    const swapPanel = screen.getByTestId('swap-demo-1');
    await user.click(within(swapPanel).getAllByRole('button', { name: 'Swap' })[0]);

    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('Deoksugung Palace');
    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('summary-line')).toHaveTextContent('3 conflicts found. 1 fixed. 2 still need your choice.');
    expect(screen.getByTestId('fix-status-fix-1-0')).toHaveTextContent('Currently resolved');

    // Flip the simulated holiday: the booked swap (Deoksugung) is closed on the shifted Tuesday.
    await user.click(screen.getByLabelText(SIMULATE_LABEL));

    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent("Monday's closure moved to Tuesday");

    // The old fix is excluded from the fixed count and shown separately as invalidated.
    expect(screen.getByTestId('fix-status-fix-1-0')).toHaveTextContent('Invalidated');
    expect(screen.getByTestId('invalidated-fix-1-0')).toHaveTextContent('not counted as fixed');
    const stats = screen.getByTestId('fix-stats');
    expect(stats).toHaveTextContent('1 fix applied');
    // v3.2: a zero metric (0 currently resolved) is hidden, not counted.
    expect(stats).not.toHaveTextContent('currently resolved');
    expect(stats).toHaveTextContent('1 invalidated');
    expect(stats).toHaveTextContent('4 remaining conflicts');
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '4 conflicts found. 0 fixed · 1 invalidated. 4 still need your choice. Plus 1 data note to verify.',
    );
    expect(screen.getByTestId('summary-line')).not.toHaveTextContent('1 fixed.');
  });

  it('undoing the last fix restores the original stop and removes the Before → After panel', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('tuesday-demo'));

    const swapPanel = screen.getByTestId('swap-demo-1');
    await user.click(within(swapPanel).getAllByRole('button', { name: 'Swap' })[0]);
    expect(screen.getByTestId('before-after')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Undo last fix' }));
    expect(screen.queryByTestId('before-after')).not.toBeInTheDocument();
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('Gyeongbokgung Palace');
    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'CLOSED');
  });

  it('Smart Swap time fix moves the café stop and re-validates the whole day', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('tuesday-demo'));

    const cafeSwap = screen.getByTestId('swap-demo-6');
    expect(cafeSwap).toHaveTextContent('Start at 7:15 PM instead');
    await user.click(within(cafeSwap).getByRole('button', { name: 'Apply time' }));

    expect(screen.getByTestId('stop-demo-6')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByLabelText('Arrival time at Cafe Dalgang')).toHaveValue('19:15');
  });

  it('lock buttons toggle and are remembered for Fix my day', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('sample-demo'));

    const lockPlace = screen.getByTestId('lock-place-sample-1');
    expect(lockPlace).toHaveAttribute('aria-pressed', 'false');
    await user.click(lockPlace);
    expect(lockPlace).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('stop-sample-1')).toHaveTextContent('Fix my day will not change this place');
  });

  it('changing the date clears the simulated holiday toggle and keeps fixes for invalidation checks', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('holiday-demo'));
    await user.click(screen.getByLabelText(SIMULATE_LABEL));
    expect(screen.getByTestId('simulated-holiday-chip')).toBeInTheDocument();

    fireEvent.change(document.getElementById('visit-date') as HTMLInputElement, {
      target: { value: '2027-03-03' },
    });

    expect(screen.getByTestId('date-label')).toHaveTextContent('Wednesday, Mar 3, 2027');
    expect(screen.getByLabelText(SIMULATE_LABEL)).not.toBeChecked();
    expect(screen.queryByTestId('simulated-holiday-chip')).not.toBeInTheDocument();
  });

  it('clearing the day shows an empty state and lets you add a verified place', async () => {
    const user = userEvent.setup();
    render(<App />);
    // v3.4: Clear day + the place list live inside the editor (Stops cell)
    await user.click(screen.getByTestId('stops-cell'));

    await user.click(screen.getByRole('button', { name: 'Clear day' }));
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      'Add a place to start checking your day — or load a real example.',
    );
    // Use a normal Wednesday (Jan 6, 2027) — the v3.2 default is the failing Mar 2 day.
    fireEvent.change(document.getElementById('visit-date') as HTMLInputElement, {
      target: { value: '2027-01-06' },
    });

    // v3.3: the verified-place picker starts collapsed to keep the page calm.
    await user.click(screen.getByRole('button', { name: /Show list/ }));
    await user.click(screen.getByRole('button', { name: 'Add Gyeongbokgung Palace' }));
    expect(screen.getByTestId('summary-line')).toHaveTextContent('Your stop fits the published hours.');
    expect(screen.getByLabelText('Arrival time at Gyeongbokgung Palace')).toHaveValue('10:00');
  });

  it('Share this day produces a #plan= link that re-checks and loads on another device', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(screen.getByTestId('holiday-demo'));
    await user.click(screen.getByTestId('share-button'));

    const url = screen.getByTestId('share-url');
    const value = (url as HTMLInputElement).value;
    expect(value).toContain('#plan=');
    const hash = value.slice(value.indexOf('#'));
    const decoded = parsePlanFromHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.date).toBe('2027-03-02');
    expect(decoded?.stops).toHaveLength(5);
    // No personal data fields are in the payload.
    const payload = decodeBase64UrlJson(hash.slice('#plan='.length));
    expect(Object.keys(payload).sort()).toEqual(['d', 's', 'v']);
    unmount();

    // Open the shared link in a fresh session: it re-validates with current rules.
    window.location.hash = hash;
    render(<App />);
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Mar 2, 2027');
    expect(screen.getByTestId('demo-hint')).toHaveTextContent('Shared itinerary loaded and re-checked');
    expect(screen.getByTestId('stop-shared-1')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('summary')).toHaveTextContent("2 can't visit");
  });

  it('Evaluation & transparency panel shows the measured 55-itinerary numbers and the official 2027 holiday table', () => {
    render(<App />);
    const panel = screen.getByTestId('evaluation-panel');
    expect(panel).toHaveTextContent(
      'We tested 55 Seoul itineraries. 18 problems were missed by single-place checks. The current whole-day engine caught 45 of 45 expected issues.',
    );
    expect(screen.getByTestId('eval-honesty')).toHaveTextContent(
      'Matched all 55 predefined itinerary verdicts and detected all 45 expected issues in our internal evaluation. These results do not establish real-world accuracy',
    );
    const methodTable = screen.getByTestId('eval-method-table');
    expect(methodTable).toHaveTextContent('Baseline · Single-place checks');
    expect(methodTable).toHaveTextContent('Current engine · Whole-day checks');
    expect(methodTable).toHaveTextContent('Expected verdict match');
    expect(methodTable).toHaveTextContent('44/55');
    expect(methodTable).toHaveTextContent('55/55 predefined cases matched');
    expect(methodTable).toHaveTextContent('18/45');
    expect(methodTable).toHaveTextContent('0/45');
    expect(panel.textContent).not.toContain('100.0%');
    expect(panel.textContent).not.toMatch(/100% accurate/i);
    expect(panel.textContent).not.toContain('v2 · whole-day check');

    const holidayTable = screen.getByTestId('holiday-2027-table');
    expect(holidayTable).toHaveTextContent('2027-03-01');
    expect(holidayTable).toHaveTextContent('삼일절');
    expect(holidayTable).toHaveTextContent('대체공휴일 (설날)');
    expect(holidayTable).toHaveTextContent('2027-12-27');
    expect(within(panel).getByRole('link', { name: /2027년 월력요항/ })).toHaveAttribute(
      'href',
      expect.stringContaining('korea.kr/briefing'),
    );
  });

  it('v3.4 hero copy: one short question + one short line — never "impossible transfers"', () => {
    render(<App />);
    const hero = document.getElementById('check') as HTMLElement;
    expect(hero.querySelector('h1')).toHaveTextContent('Is your Seoul day open?');
    expect(hero.querySelector('.v34-micro')).toHaveTextContent('Free · No sign-up · Opens right away');
    expect(hero.querySelector('.lede')).toBeNull();
    expect(hero.querySelector('.trust-strip')).toBeNull();
    expect(document.body).not.toHaveTextContent('impossible transfers');
  });

  it('B2B concierge section is framed as an honest hypothesis and its button loads the locked 4 PM example', async () => {
    const user = userEvent.setup();
    render(<App />);
    const section = screen.getByTestId('b2b-section');
    expect(section).toHaveTextContent('For hotel & guesthouse teams');
    expect(section).toHaveTextContent("Check a guest's Seoul day before they leave.");
    expect(section).toHaveTextContent("Load the guest's draft");
    expect(section).toHaveTextContent('Lock the confirmed reservation');
    expect(section).toHaveTextContent('One-tap Fix my day');
    expect(section).toHaveTextContent('Share the #plan= link');
    const honesty = screen.getByTestId('b2b-honesty');
    expect(honesty).toHaveTextContent('commercial hypothesis');
    expect(honesty).toHaveTextContent('#commercial-potential');
    expect(honesty).toHaveTextContent('No paying customers yet');

    await user.click(screen.getByTestId('b2b-concierge'));
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    expect(screen.getByTestId('lock-time-concierge-4')).toHaveAttribute('aria-pressed', 'true');
  });

  it('P0-01: Seoul Sky on 2027-02-01 is Check first / Possible late arrival — Fix my day only suggests, never auto-moves', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('stops-cell'));
    await user.click(screen.getByRole('button', { name: 'Clear day' }));
    fireEvent.change(document.getElementById('visit-date') as HTMLInputElement, {
      target: { value: '2027-02-01' },
    });
    await user.click(screen.getByRole('button', { name: /Show list/ }));
    await user.click(screen.getByRole('button', { name: 'Add Lotte World Tower Seoul Sky' }));
    // v3.4: press the main CTA to reveal the result band for the edited day
    await user.click(screen.getByTestId('check-my-day'));
    // 10:00 on an unpublished date → Check first (never a hard Looks good).
    expect(screen.getByTestId('stop-stop-1')).toHaveAttribute('data-verdict', 'CAUTION');
    expect(screen.getByTestId('stop-stop-1')).toHaveTextContent('Check first');
    expect(screen.getByTestId('summary')).toHaveTextContent('1 check first');
    expect(screen.queryByTestId('count-go')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Arrival time at Lotte World Tower Seoul Sky'), {
      target: { value: '20:15' },
    });
    const stayButtons = within(screen.getByLabelText('Duration at Lotte World Tower Seoul Sky'));
    await user.click(stayButtons.getByRole('button', { name: '60 min' }));
    expect(screen.getByTestId('stop-stop-1')).toHaveAttribute('data-verdict', 'CAUTION');
    expect(screen.getByTestId('stop-stop-1')).toHaveTextContent('Possible late arrival');
    const summary = screen.getByTestId('summary');
    expect(summary).toHaveTextContent('1 check first');
    expect(screen.queryByTestId('count-go')).not.toBeInTheDocument();
    expect(screen.queryByTestId('count-closed')).not.toBeInTheDocument();
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '1 conflict found. 0 fixed. 1 still needs your choice. Plus 1 data note to verify.',
    );

    await user.click(screen.getByTestId('fix-my-day'));
    // The stop was NOT silently moved or replaced.
    expect(screen.getByLabelText('Arrival time at Lotte World Tower Seoul Sky')).toHaveValue('20:15');
    expect(screen.getByTestId('stop-stop-1')).toHaveAttribute('data-verdict', 'CAUTION');
    expect(screen.getByTestId('stop-stop-1')).toHaveTextContent('Possible late arrival');
    expect(screen.getByTestId('fix-notice')).toHaveTextContent('Nothing changed automatically');
    const unresolved = screen.getByTestId('unresolved-fix-1');
    expect(unresolved).toHaveTextContent('Possible late arrival');
    expect(unresolved).toHaveTextContent('Suggestion (not applied)');
    expect(unresolved).toHaveTextContent('Try 8:00 PM or earlier (projected hours)');
    expect(screen.getByTestId('fix-summary-fix-1')).toHaveTextContent('1 of 1 places kept');
    expect(screen.getByTestId('fix-summary-fix-1')).toHaveTextContent('1 unresolved');
  });

  it('every stop carries a receipt with a source link, verified date and caveat', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('check-my-day'));
    const receipt = screen.getByTestId('receipt-gyeongbokgung');
    expect(receipt).toHaveTextContent('VERIFIED DETAILS');
    expect(receipt).toHaveTextContent('VERIFIED ON');
    expect(receipt).toHaveTextContent('Dec 22, 2026');
    expect(receipt).toHaveTextContent('CAVEAT');
    const link = within(receipt).getByRole('link', { name: /View official source/i });
    expect(link).toHaveAttribute('href', expect.stringContaining('royal.khs.go.kr'));
  });

  it('map links use neutral visible text (Open map ↗) and never show a third-party map brand', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('check-my-day'));
    const links = screen.getAllByRole('link', { name: /Open map for Gyeongbokgung Palace/i });
    expect(links.length).toBeGreaterThanOrEqual(1);
    for (const link of links) {
      expect(link).toHaveTextContent(/^Open map ↗$/);
      expect(link).toHaveAttribute('href', expect.stringContaining('map.naver.com/p/search/Gyeongbokgung'));
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    }
    expect(document.body).not.toHaveTextContent('NAVER Map');
  });
});

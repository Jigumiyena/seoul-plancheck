import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

afterEach(() => {
  window.location.hash = '';
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('Korea PlanCheck v3.3 UI — 3-step first screen, traffic-light cards, compact alerts', () => {
  it('first screen is a 3-step card: ① visit date, ② paste/quick-pick, ③ Check my day; city + holiday test live in More options', () => {
    render(<App />);
    const composer = screen.getByTestId('composer');
    // Step 1: the date picker lives inside the composer (no separate day bar section).
    expect(within(composer).getByLabelText('Visit date')).toHaveAttribute('id', 'visit-date');
    expect(within(composer).getByTestId('date-label')).toHaveTextContent('Tuesday, Mar 2, 2027');
    expect(document.querySelector('.daybar-wrap')).toBeNull();
    // Step 2 + 3.
    expect(within(composer).getByTestId('paste-input')).toBeInTheDocument();
    expect(within(composer).getByTestId('check-my-day')).toHaveTextContent('Check my day');
    expect(within(composer).getAllByText(/^[123]$/).map((el) => el.textContent)).toEqual(['1', '2', '3']);
    // Secondary controls are tucked into the closed More options accordion.
    const more = document.querySelector('.more-options') as HTMLDetailsElement;
    expect(more.open).toBe(false);
    expect(within(more).getByTestId('city-select')).toBeInTheDocument();
    expect(within(more).getByTestId('city-caption')).toHaveTextContent('Seoul only today');
    expect(within(more).getByLabelText(/Simulate: the day before is a public holiday/i)).toBeInTheDocument();
    // Clear day stays available without opening More options.
    expect(within(composer).getByRole('button', { name: 'Clear day' })).toBeInTheDocument();
  });

  it('every stop starts collapsed as one traffic-light line with a quick Swap on conflicts, and the drawer opens the full controls + receipt', async () => {
    const user = userEvent.setup();
    render(<App />);
    const stop = screen.getByTestId('stop-holiday-1');
    const details = stop.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    // One scannable line: status + time + name + short reason.
    expect(stop).toHaveTextContent('🔴 Closed');
    expect(stop).toHaveTextContent('09:30');
    expect(stop).toHaveTextContent('Gyeongbokgung Palace');
    expect(stop).toHaveTextContent('Closed on Tuesdays');
    // The quick action sits beside the summary, never inside it (no nested interactive controls).
    const quick = screen.getByTestId('quick-swap-holiday-1');
    expect(quick).toHaveTextContent('Swap');
    expect(quick.closest('summary')).toBeNull();
    // A day-move-only stop stays a drawer action (no blind one-tap jump on the row).
    expect(screen.queryByTestId('quick-swap-holiday-3')).not.toBeInTheDocument();
    // Clean stops are collapsed too and have no Swap button.
    expect(screen.getByTestId('stop-holiday-2').querySelector('details')).not.toHaveAttribute('open');
    expect(screen.queryByTestId('quick-swap-holiday-2')).not.toBeInTheDocument();

    // Tap to expand: the drawer exposes the full details, stay duration buttons, locks and the receipt.
    await user.click(stop.querySelector('summary') as HTMLElement);
    expect(details.open).toBe(true);
    expect(stop).toHaveTextContent('VERIFIED DETAILS');
    expect(stop).toHaveTextContent('CAVEAT');
    expect(within(stop).getByTestId('lock-place-holiday-1')).toBeInTheDocument();
    expect(within(stop).getByTestId('lock-time-holiday-1')).toBeInTheDocument();
    const stay = within(stop).getByLabelText('Duration at Gyeongbokgung Palace');
    expect(within(stay).getByRole('button', { name: '90 min' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(stop).getByTestId('receipt-gyeongbokgung')).toHaveTextContent('View official source');
    // The alternative list is in the same drawer (Smart Swap).
    expect(within(stop).getByTestId('swap-holiday-1')).toHaveTextContent('Swap to National Museum of Korea');
  });

  it('the quick Swap button on the collapsed row applies the top suggestion without opening the drawer', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.queryByTestId('before-after')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('quick-swap-holiday-1'));
    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('National Museum of Korea');
    expect(screen.getByTestId('stop-holiday-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('🟢 Open');
    // One fix applied, one conflict resolved.
    expect(screen.getByTestId('summary-line')).toHaveTextContent('2 conflicts found. 1 fixed. 1 still needs your choice.');
    expect(screen.getByTestId('before-after')).toHaveTextContent('Gyeongbokgung Palace');
    // The drawer stayed closed (the quick action is inside <summary>).
    expect(screen.getByTestId('stop-holiday-1').querySelector('details')).not.toHaveAttribute('open');
  });

  it('the Backup plan check alert is a compact collapsed <details> that expands to the full explanation', async () => {
    const user = userEvent.setup();
    render(<App />);
    const banner = screen.getByTestId('aha-banner');
    expect(banner.tagName.toLowerCase()).toBe('details');
    expect(banner).not.toHaveAttribute('open');
    expect(banner).toHaveTextContent('Backup plan check');
    expect(banner).toHaveTextContent('A backup plan can fail for the same reason as the original plan.');
    expect(banner).toHaveTextContent('Deoksugung Palace');
    expect(banner).toHaveTextContent('Every recommendation needs to be checked again in the context of the entire day.');
    await user.click(banner.querySelector('summary') as HTMLElement);
    expect(banner).toHaveAttribute('open');
  });

  it('Winter Tuesday preset (Jan 5, 2027) uses verified winter data: N Seoul Tower planned closure Jan–Mar 2027, 20:00 winter closing, and a yellow Check first stop', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('tuesday-demo'));
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    expect(screen.getByTestId('demo-hint')).toHaveTextContent('Winter example');
    expect(screen.getByTestId('demo-hint')).toHaveTextContent('planned closure notice');

    // Closed on Tuesdays → red, quick Swap to Deoksugung.
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('🔴 Closed');
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('Closed on Tuesdays');
    expect(screen.getByTestId('quick-swap-demo-1')).toHaveTextContent('Swap');
    // Planned observatory closure (VisitKorea) → short collapsed reason with the Jan–Mar 2027 window.
    expect(screen.getByTestId('stop-demo-5')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-demo-5')).toHaveTextContent('🔴 Closed');
    expect(screen.getByTestId('stop-demo-5')).toHaveTextContent('Planned closure · Jan–Mar 2027');
    expect(screen.getByTestId('stop-demo-5')).toHaveTextContent('Planned closure notice');
    // Cafe Dalgang at 19:30 vs the 20:00 winter closing → yellow Check first, quick Apply time.
    expect(screen.getByTestId('stop-demo-6')).toHaveAttribute('data-verdict', 'CAUTION');
    expect(screen.getByTestId('stop-demo-6')).toHaveTextContent('🟡 Check first');
    expect(screen.getByTestId('stop-demo-6')).toHaveTextContent('Closes at 8:00 PM');
    expect(screen.getByTestId('quick-swap-demo-6')).toHaveTextContent('Apply time');
    // The winter data note is a compact collapsed <details> too.
    const notes = screen.getByTestId('data-notes');
    expect(notes.tagName.toLowerCase()).toBe('details');
    expect(notes).not.toHaveAttribute('open');
    expect(notes).toHaveTextContent('planned notice');
  });

  it('the quick Apply time button fixes the Check first café stop in one tap', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('tuesday-demo'));
    await user.click(screen.getByTestId('quick-swap-demo-6'));
    expect(screen.getByTestId('stop-demo-6')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-demo-6')).toHaveTextContent('🟢 Open');
    expect(screen.getByLabelText('Arrival time at Cafe Dalgang')).toHaveValue('19:15');
  });

  it('Stay duration buttons update the stop, and the verified-place picker starts collapsed', async () => {
    const user = userEvent.setup();
    render(<App />);
    // Picker starts collapsed to keep the page calm.
    expect(screen.queryByRole('button', { name: 'Add Gyeongbokgung Palace' })).not.toBeInTheDocument();
    const showList = screen.getByRole('button', { name: /Show list \(27\)/ });
    await user.click(showList);
    // 27 of 32 places are available (the 5 in the example day are already used).
    expect(screen.getByRole('button', { name: 'Add Deoksugung Palace' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Gyeongbokgung Palace' })).not.toBeInTheDocument();

    // Stay duration: tap the 60 min button inside the sample stop drawer.
    await user.click(screen.getByTestId('sample-demo'));
    const stop = screen.getByTestId('stop-sample-1');
    expect(stop.querySelector('details')).not.toHaveAttribute('open');
    const stay = within(stop).getByLabelText('Duration at Gyeongbokgung Palace');
    expect(within(stay).getByRole('button', { name: '90 min' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(stay).getByRole('button', { name: '60 min' }));
    expect(within(stay).getByRole('button', { name: '60 min' })).toHaveAttribute('aria-pressed', 'true');
    expect(stop).toHaveTextContent('60 min');
  });

  it('changing the date inside the composer still clears the simulated holiday and re-checks on the new date', async () => {
    render(<App />);
    fireEvent.change(document.getElementById('visit-date') as HTMLInputElement, {
      target: { value: '2027-01-05' },
    });
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    expect(screen.getByTestId('summary')).toHaveTextContent("1 can't visit");
  });
});

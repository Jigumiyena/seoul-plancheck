import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('Seoul PlanCheck UI — smoke tests', () => {
  it('shows the sample Wednesday with all four stops looking good', () => {
    render(<App />);
    expect(screen.getByTestId('date-label')).toHaveTextContent('Wednesday, Dec 23, 2026');
    expect(screen.getByTestId('summary')).toHaveTextContent('4 look good');
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      "All 4 stops look good. You're clear to go.",
    );
  });

  it('Try a Tuesday in Seoul loads the Tuesday demo: 2 closed, 1 caution, 3 go', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try a Tuesday in Seoul' }));

    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    const summary = screen.getByTestId('summary');
    expect(summary).toHaveTextContent('3 look good');
    expect(summary).toHaveTextContent('1 check first');
    expect(summary).toHaveTextContent("2 can't visit");
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '3 conflicts found. 0 fixed. 3 still need your choice.',
    );

    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('Closed on Tuesdays');
    expect(screen.getByTestId('stop-demo-3')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-demo-5')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-demo-5')).toHaveTextContent('planned renovation');
    expect(screen.getByTestId('stop-demo-6')).toHaveAttribute('data-verdict', 'CAUTION');

    expect(screen.getByTestId('swap-demo-1')).toHaveTextContent('Swap to Deoksugung Palace');
    expect(screen.getByTestId('swap-demo-5')).toHaveTextContent('Swap to Namsan Cable Car');
  });

  it('Smart Swap applies Deoksugung and shows the Before → After timeline', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try a Tuesday in Seoul' }));

    const swapPanel = screen.getByTestId('swap-demo-1');
    const swapButtons = within(swapPanel).getAllByRole('button', { name: 'Swap' });
    await user.click(swapButtons[0]);

    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('Deoksugung Palace');

    const beforeAfter = screen.getByTestId('before-after');
    expect(beforeAfter).toHaveTextContent('Before');
    expect(beforeAfter).toHaveTextContent('After');
    expect(beforeAfter).toHaveTextContent('Gyeongbokgung Palace');
    expect(beforeAfter).toHaveTextContent('Deoksugung Palace');

    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '3 conflicts found. 1 fixed. 2 still need your choice.',
    );
  });

  it('toggling "Monday before is a public holiday" shows the aha banner and re-checks the day', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try a Tuesday in Seoul' }));
    await user.click(screen.getByLabelText(/Monday before is a public holiday/i));

    const aha = screen.getByTestId('aha-banner');
    expect(aha).toHaveTextContent(
      'A backup plan can fail for the same reason as the original plan.',
    );
    expect(aha).toHaveTextContent('Deoksugung Palace');

    const summary = screen.getByTestId('summary');
    expect(summary).toHaveTextContent('2 look good');
    expect(summary).toHaveTextContent('1 check first');
    expect(summary).toHaveTextContent("3 can't visit");
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '4 conflicts found. 0 fixed. 4 still need your choice.',
    );

    expect(screen.getByTestId('stop-demo-3')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-demo-3')).toHaveTextContent("Monday's closure moved to Tuesday");

    const rejected = screen.getByTestId('rejected-demo-1');
    expect(rejected).toHaveTextContent('Deoksugung Palace');
    expect(rejected).toHaveTextContent('Changdeokgung Palace');
    expect(rejected).toHaveTextContent("Monday's closure moved to Tuesday");
  });

  it('after the holiday toggle the backup is rejected and the museum swap is applied', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try a Tuesday in Seoul' }));
    await user.click(screen.getByLabelText(/Monday before is a public holiday/i));

    const swapPanel = screen.getByTestId('swap-demo-1');
    expect(swapPanel).not.toHaveTextContent('Swap to Deoksugung Palace');
    expect(swapPanel).toHaveTextContent('Swap to National Museum of Korea');

    await user.click(within(swapPanel).getAllByRole('button', { name: 'Swap' })[0]);

    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('National Museum of Korea');
    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '4 conflicts found. 1 fixed. 3 still need your choice.',
    );
    expect(screen.getByTestId('before-after')).toHaveTextContent('National Museum of Korea');
  });

  it('undoing the last fix restores the original stop and removes the Before → After panel', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try a Tuesday in Seoul' }));

    const swapPanel = screen.getByTestId('swap-demo-1');
    await user.click(within(swapPanel).getAllByRole('button', { name: 'Swap' })[0]);
    expect(screen.getByTestId('before-after')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Undo last fix' }));
    expect(screen.queryByTestId('before-after')).not.toBeInTheDocument();
    expect(screen.getByTestId('stop-demo-1')).toHaveTextContent('Gyeongbokgung Palace');
    expect(screen.getByTestId('stop-demo-1')).toHaveAttribute('data-verdict', 'CLOSED');
  });

  it('applying a time fix turns the 19:30 café stop into GO at 19:15', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try a Tuesday in Seoul' }));

    const cafeSwap = screen.getByTestId('swap-demo-6');
    expect(cafeSwap).toHaveTextContent('Start at 7:15 PM instead');
    await user.click(within(cafeSwap).getByRole('button', { name: 'Apply time' }));

    expect(screen.getByTestId('stop-demo-6')).toHaveAttribute('data-verdict', 'GO');
    expect(
      screen.getByLabelText('Arrival time at Cafe Dalgang'),
    ).toHaveValue('19:15');
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      '3 conflicts found. 1 fixed. 2 still need your choice.',
    );
  });

  it('changing the date resets the holiday toggle and clears the demo state', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try a Tuesday in Seoul' }));
    await user.click(screen.getByLabelText(/Monday before is a public holiday/i));
    expect(screen.getByTestId('aha-banner')).toBeInTheDocument();

    fireEvent.change(document.getElementById('visit-date') as HTMLInputElement, {
      target: { value: '2027-01-06' },
    });

    expect(screen.getByTestId('date-label')).toHaveTextContent('Wednesday, Jan 6, 2027');
    expect(screen.queryByTestId('aha-banner')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Day before is a public holiday/i)).not.toBeChecked();
  });

  it('clearing the day shows an empty state and lets you add a verified place', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Clear day' }));
    expect(screen.getByTestId('summary-line')).toHaveTextContent('Add a place to start checking your day');

    await user.click(screen.getByRole('button', { name: 'Add Gyeongbokgung Palace' }));
    expect(screen.getByTestId('summary-line')).toHaveTextContent(
      "Your stop looks good. You're clear to go.",
    );
    expect(screen.getByLabelText('Arrival time at Gyeongbokgung Palace')).toHaveValue('10:00');
  });

  it('every stop carries a receipt with a source link, verified date and caveat', () => {
    render(<App />);
    const receipt = screen.getByTestId('receipt-gyeongbokgung');
    expect(receipt).toHaveTextContent('VERIFIED DETAILS');
    expect(receipt).toHaveTextContent('VERIFIED ON');
    expect(receipt).toHaveTextContent('Dec 22, 2026');
    expect(receipt).toHaveTextContent('CAVEAT');
    const link = within(receipt).getByRole('link', { name: /View official source/i });
    expect(link).toHaveAttribute('href', expect.stringContaining('royal.khs.go.kr'));
  });
});

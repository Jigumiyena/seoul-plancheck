import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import {
  formatDateISO,
  formatDateLong,
  formatDateShort,
  quickDatesInSeoul,
} from '../engine/time';
import { splitPlaceName } from '../ui/placeName';
import { searchPlaces } from '../data/placeSearch';

afterEach(() => {
  window.location.hash = '';
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('Korea PlanCheck v3.3.1 helpers — date clarity, 2-line names, bilingual search', () => {
  it('formatDateISO spells the unambiguous year-first date with weekday', () => {
    expect(formatDateISO('2027-03-02')).toBe('2027-03-02 (Tue)');
    expect(formatDateISO('2027-01-05')).toBe('2027-01-05 (Tue)');
  });

  it('quickDatesInSeoul computes Today / Tomorrow / This Sat in Asia/Seoul, never the device timezone', () => {
    // 2026-12-25 15:30 UTC is already Saturday 00:30 in Seoul.
    expect(quickDatesInSeoul(new Date('2026-12-25T15:30:00Z'))).toEqual({
      today: '2026-12-26',
      tomorrow: '2026-12-27',
      thisSat: '2026-12-26',
    });
    // Friday midday in Seoul → Saturday is tomorrow.
    expect(quickDatesInSeoul(new Date('2026-12-25T03:00:00Z'))).toEqual({
      today: '2026-12-25',
      tomorrow: '2026-12-26',
      thisSat: '2026-12-26',
    });
    // Sunday → This Sat is the coming Saturday.
    expect(quickDatesInSeoul(new Date('2026-12-27T03:00:00Z'))).toEqual({
      today: '2026-12-27',
      tomorrow: '2026-12-28',
      thisSat: '2027-01-02',
    });
  });

  it('splitPlaceName breaks long names into two lines without rewording them', () => {
    expect(splitPlaceName('Bukchon Hanok Village — Red Zone')).toEqual({
      primary: 'Bukchon Hanok Village',
      secondary: 'Red Zone',
    });
    expect(splitPlaceName('Namsangol Hanok Village & Traditional Garden')).toEqual({
      primary: 'Namsangol Hanok Village',
      secondary: 'Traditional Garden',
    });
    expect(splitPlaceName('Sungnyemun Gate (Namdaemun)')).toEqual({
      primary: 'Sungnyemun Gate',
      secondary: 'Namdaemun',
    });
    expect(splitPlaceName('Seoul Station → Incheon Airport (AREX)')).toEqual({
      primary: 'Seoul Station',
      secondary: 'Incheon Airport (AREX)',
    });
    expect(splitPlaceName('N Seoul Tower Observatory')).toEqual({
      primary: 'N Seoul Tower',
      secondary: 'Observatory',
    });
    expect(splitPlaceName('Gyeongbokgung Palace')).toEqual({
      primary: 'Gyeongbokgung Palace',
      secondary: null,
    });
  });

  it('searchPlaces matches English names, Korean names and common aliases', () => {
    expect(searchPlaces('경복궁')[0]?.id).toBe('gyeongbokgung');
    expect(searchPlaces('Gyeongbokgung')[0]?.id).toBe('gyeongbokgung');
    expect(searchPlaces('N tower')[0]?.id).toBe('n-seoul-tower');
    expect(searchPlaces('ntower')[0]?.id).toBe('n-seoul-tower');
    expect(searchPlaces('명동').map((place) => place.id)).toContain('myeongdong-night-market');
    expect(searchPlaces('북촌')[0]?.id).toBe('bukchon-red-zone');
    expect(searchPlaces('bukchon')[0]?.id).toBe('bukchon-red-zone');
    expect(searchPlaces('zzz-no-such-place')).toEqual([]);
    expect(searchPlaces('   ')).toEqual([]);
  });
});

describe('Korea PlanCheck v3.3.1 UI — the 5 convenience & readability upgrades', () => {
  it('1) shows a clear 2027-03-02 (Tue) readout and Today / Tomorrow / This Sat one-tap chips', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByTestId('date-iso')).toHaveTextContent('2027-03-02 (Tue)');
    const quick = quickDatesInSeoul();
    const todayChip = screen.getByTestId('date-chip-today');
    expect(todayChip).toHaveTextContent(`Today ${formatDateShort(quick.today)}`);
    expect(screen.getByTestId('date-chip-tomorrow')).toHaveTextContent(
      `Tomorrow ${formatDateShort(quick.tomorrow)}`,
    );
    expect(screen.getByTestId('date-chip-this-sat')).toHaveTextContent(
      `This Sat ${formatDateShort(quick.thisSat)}`,
    );
    expect(todayChip).toHaveAttribute('aria-pressed', 'false');

    await user.click(todayChip);
    expect(screen.getByTestId('date-label')).toHaveTextContent(formatDateLong(quick.today));
    expect(screen.getByTestId('date-iso')).toHaveTextContent(formatDateISO(quick.today));
    expect(todayChip).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByTestId('date-chip-this-sat'));
    expect(screen.getByTestId('date-iso')).toHaveTextContent(formatDateISO(quick.thisSat));
    expect(screen.getByTestId('date-chip-this-sat')).toHaveAttribute('aria-pressed', 'true');
  });

  it('2) Check my day scrolls smoothly to the #your-day result section', async () => {
    const user = userEvent.setup();
    const scrollSpy = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollSpy as unknown as typeof Element.prototype.scrollIntoView;
    try {
      render(<App />);
      const anchor = document.getElementById('your-day');
      expect(anchor).not.toBeNull();
      fireEvent.change(screen.getByTestId('paste-input'), {
        target: { value: '10:00 Gyeongbokgung Palace\n12:30 Bukchon Hanok Village' },
      });
      await user.click(screen.getByTestId('check-my-day'));
      expect(scrollSpy).toHaveBeenCalledTimes(1);
      expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
      expect(scrollSpy.mock.contexts[0]).toBe(anchor);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('2) the one-line summary bar shows counts + Fix all, fixes what is safely fixable and stays honest about the rest', async () => {
    const user = userEvent.setup();
    render(<App />);
    const bar = screen.getByTestId('summary-bar');
    expect(bar).toHaveTextContent('2 closed');
    expect(bar).toHaveTextContent('3 open');
    expect(screen.queryByTestId('bar-caution')).not.toBeInTheDocument();

    const fixAll = screen.getByTestId('fix-all');
    expect(fixAll).toHaveTextContent('Fix all');
    await user.click(fixAll);

    // The first safe swap is applied: Gyeongbokgung → unused verified museum.
    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('National Museum of Korea');
    expect(screen.getByTestId('stop-holiday-1')).toHaveAttribute('data-verdict', 'GO');
    // Changdeokgung can only move to another day → untouched, not hidden.
    expect(screen.getByTestId('stop-holiday-3')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('summary-bar')).toHaveTextContent('1 closed');
    expect(screen.getByTestId('summary-bar')).toHaveTextContent('4 open');
    // Nothing safe is left to fix → Fix all steps aside, and the day-move-only stop is named honestly.
    expect(screen.queryByTestId('fix-all')).not.toBeInTheDocument();
    expect(screen.getByTestId('bar-daymove')).toHaveTextContent('1 day move only');
    expect(screen.getByTestId('fix-notice')).toHaveTextContent(
      'Fixed 1 of 2 conflicts — 1 still needs your choice (day-move only or unpublished hours).',
    );
    expect(screen.getByTestId('before-after')).toHaveTextContent('Fix all');

    // A clean day shows ✓ All clear and no Fix all button.
    await user.click(screen.getByTestId('sample-demo'));
    expect(screen.getByTestId('summary-bar')).toHaveTextContent('4 open');
    expect(screen.getByTestId('summary-bar')).toHaveTextContent('All clear');
    expect(screen.queryByTestId('fix-all')).not.toBeInTheDocument();
  });

  it('3+4) Swap sits on its own bottom row, "Details & source" text is gone (chevron has aria-label), and long names split in two lines', () => {
    render(<App />);
    const stop1 = screen.getByTestId('stop-holiday-1');
    const quick = screen.getByTestId('quick-swap-holiday-1');
    expect(quick.closest('summary')).toBeNull();
    expect(quick.parentElement).toHaveClass('stop-action-row');
    expect(stop1).toHaveClass('verdict-closed');
    expect(stop1.querySelector('.stop-chevron')).toHaveAccessibleName(
      'Show details and source for Gyeongbokgung Palace',
    );
    expect(stop1.querySelector('.stop-chevron')).toHaveTextContent('▾');
    expect(document.body).not.toHaveTextContent('Details & source');

    const stop2 = screen.getByTestId('stop-holiday-2');
    expect(stop2).toHaveClass('verdict-go');
    expect(stop2.querySelector('.stop-name-line1')).toHaveTextContent('Bukchon Hanok Village');
    expect(stop2.querySelector('.stop-name-line2')).toHaveTextContent('Red Zone');
    expect(stop2.querySelector('.stop-summary-time')).toHaveTextContent('11:30');

    const stop4 = screen.getByTestId('stop-holiday-4');
    expect(stop4.querySelector('.stop-name-line1')).toHaveTextContent('Namsangol Hanok Village');
    expect(stop4.querySelector('.stop-name-line2')).toHaveTextContent('Traditional Garden');
    // An unsplit name shows its Korean name as the muted second line.
    expect(stop1.querySelector('.stop-name-line2')).toHaveTextContent('경복궁');
  });

  it('5) the hero shows one primary example and keeps the other three behind a closed More examples row', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByTestId('holiday-demo')).toHaveClass('preset-chip-primary');
    const more = screen.getByTestId('more-examples') as HTMLDetailsElement;
    expect(more.tagName.toLowerCase()).toBe('details');
    expect(more.open).toBe(false);
    expect(more.querySelector('summary')).toHaveTextContent('More examples');
    expect(within(more).getByTestId('tuesday-demo')).toHaveTextContent('Winter Tuesday · Jan 5');
    expect(within(more).getByTestId('sample-demo')).toHaveTextContent('Clean Wednesday');
    expect(within(more).getByTestId('concierge-demo')).toHaveTextContent('Hotel guest');

    await user.click(more.querySelector('summary') as HTMLElement);
    expect(more.open).toBe(true);
    await user.click(within(more).getByTestId('tuesday-demo'));
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    expect(screen.getByTestId('date-iso')).toHaveTextContent('2027-01-05 (Tue)');
  });

  it('5) the bilingual quick-add search filters the 32 places and adds one in a single tap', async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByTestId('quick-add-input');

    // Korean name → matched; already in the example day → shown as "In your day", never added twice.
    fireEvent.change(input, { target: { value: '경복궁' } });
    const usedMatch = screen.getByTestId('quick-add-gyeongbokgung');
    expect(usedMatch).toHaveTextContent('Gyeongbokgung Palace');
    expect(usedMatch.tagName.toLowerCase()).toBe('div');
    expect(usedMatch).toHaveTextContent('In your day');

    // Alias "N tower" → N Seoul Tower Observatory first, one tap adds it.
    fireEvent.change(input, { target: { value: 'N tower' } });
    expect(screen.getByTestId('quick-add-n-seoul-tower')).toHaveTextContent('N Seoul Tower Observatory');
    const stopsBefore = document.querySelectorAll('.tl-item').length;
    await user.click(screen.getByTestId('quick-add-n-seoul-tower'));
    expect(document.querySelectorAll('.tl-item')).toHaveLength(stopsBefore + 1);
    expect(screen.getByTestId('quick-add-status')).toHaveTextContent(
      'N Seoul Tower Observatory added to your day.',
    );
    expect(input).toHaveValue('');
    expect(screen.queryByTestId('quick-add-results')).not.toBeInTheDocument();
    expect(screen.getByTestId('timeline')).toHaveTextContent('N Seoul Tower');

    // Korean alias 명동 and romanised bukchon both match.
    fireEvent.change(input, { target: { value: '명동' } });
    expect(screen.getByTestId('quick-add-myeongdong-night-market')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'bukchon' } });
    expect(screen.getByTestId('quick-add-bukchon-red-zone')).toHaveTextContent('In your day');

    // No match → honest empty state.
    fireEvent.change(input, { target: { value: 'zzz-nothing' } });
    expect(screen.getByTestId('quick-add-empty')).toHaveTextContent('No verified place matches');
  });
});

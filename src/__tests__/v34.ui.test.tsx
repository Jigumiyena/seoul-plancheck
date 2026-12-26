import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import {
  formatDateISO,
  formatDateLong,
  formatDateShort,
  formatMonthDayWithWeekday,
  quickDatesInSeoul,
} from '../engine/time';
import { buildShareUrl } from '../engine/sharePlan';
import { splitPlaceName } from '../ui/placeName';
import { searchPlaces } from '../data/placeSearch';
import { BOOKING_DISCLOSURE, selectBookingOffer } from '../data/bookingOffers';
import { HOLIDAY_DEMO_DATE, HOLIDAY_DEMO_STOPS, SAMPLE_DATE, SAMPLE_STOPS } from '../data/itinerary';
import { checkItinerary } from '../engine/checkItinerary';
import { buildHolidaySet } from '../data/holidays2027';

afterEach(() => {
  window.location.hash = '';
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('Korea PlanCheck v3.4 helpers — date clarity, 2-line names, bilingual search', () => {
  it('formatDateISO spells the unambiguous year-first date with weekday', () => {
    expect(formatDateISO('2027-03-02')).toBe('2027-03-02 (Tue)');
    expect(formatDateISO('2027-01-05')).toBe('2027-01-05 (Tue)');
  });

  it('quickDatesInSeoul computes Today / Tomorrow / This Sat in Asia/Seoul, never the device timezone', () => {
    expect(quickDatesInSeoul(new Date('2026-12-25T15:30:00Z'))).toEqual({
      today: '2026-12-26',
      tomorrow: '2026-12-27',
      thisSat: '2026-12-26',
    });
    expect(quickDatesInSeoul(new Date('2026-12-25T03:00:00Z'))).toEqual({
      today: '2026-12-25',
      tomorrow: '2026-12-26',
      thisSat: '2026-12-26',
    });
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

describe('Korea PlanCheck v3.4 UI — the ultra-simple first fold (3 blocks only)', () => {
  it('first fold is exactly 3 blocks: headline + Date·Stops·Check row, black CTA + one line, one real check card', () => {
    render(<App />);
    const hero = document.getElementById('check') as HTMLElement;
    expect(within(hero).getByRole('heading', { level: 1 })).toHaveTextContent('Is your Seoul day open?');

    // ① the 3-cell row
    const trio = screen.getByTestId('day-trio');
    expect(trio).toHaveTextContent('Date');
    expect(trio).toHaveTextContent('Tue, Mar 2');
    expect(trio).toHaveTextContent('Stops');
    expect(trio).toHaveTextContent('5');
    expect(trio).toHaveTextContent('Check');
    expect(screen.getByTestId('trio-check')).toHaveTextContent('2 closed');
    expect(screen.getByTestId('trio-check-cell')).toHaveClass('tone-bad');
    // the date input is a native picker layered on the Date cell
    expect(screen.getByLabelText('Visit date')).toHaveAttribute('id', 'visit-date');
    expect(screen.getByLabelText('Visit date')).toHaveValue('2027-03-02');
    // Stops cell opens the editor
    expect(screen.getByTestId('stops-cell')).toHaveAttribute('aria-expanded', 'false');

    // ② the single black CTA + one short line
    const cta = screen.getByTestId('check-my-day');
    expect(cta).toHaveTextContent('Check my day');
    expect(cta).toHaveClass('v34-cta');
    expect(hero).toHaveTextContent('Free · No sign-up · Opens right away');

    // ③ one evidence card, computed from the real rule engine (no fake reviews)
    const evidence = screen.getByTestId('evidence-card');
    expect(evidence).toHaveTextContent('Gyeongbokgung Palace');
    expect(evidence).toHaveTextContent('Tue, Mar 2');
    expect(evidence).toHaveTextContent('CLOSED');
    expect(evidence).toHaveTextContent('Closed on Tuesdays.');
    expect(evidence).toHaveTextContent('Deoksugung Palace');
    expect(evidence).toHaveTextContent('Try this day →');

    // Everything else is gone from the first fold
    expect(document.querySelector('.lede')).toBeNull();
    expect(document.querySelector('.trust-strip')).toBeNull();
    expect(document.querySelector('.site-nav')).toBeNull();
    expect(document.querySelector('.steps')).toBeNull();
    expect(screen.getByTestId('editor')).toHaveAttribute('hidden');
    expect(screen.getByTestId('editor')).toHaveAttribute('data-testid', 'editor');
    expect(document.getElementById('your-day')).toHaveAttribute('hidden');
    expect(screen.getByTestId('more-tools')).not.toHaveAttribute('open');
    expect(document.querySelector('.app')).toHaveAttribute('data-checked', 'false');
  });

  it('the header is the wordmark + one "More" menu that holds the theme toggle and the info links', () => {
    render(<App />);
    const header = document.querySelector('.site-header') as HTMLElement;
    expect(header).toHaveTextContent('Korea PlanCheck');
    expect(header).not.toHaveTextContent('Seoul Live');
    const menu = screen.getByTestId('more-menu');
    expect(menu.tagName.toLowerCase()).toBe('details');
    expect(menu).not.toHaveAttribute('open');
    expect(within(menu).getByTestId('theme-toggle')).toHaveAttribute('aria-label', 'Switch to dark theme');
    const links = within(menu)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(links).toEqual(['#for-hotels', '#how-it-works', '#about', '#share']);
  });

  it('"Check my day" reveals the result band and scrolls to #your-day; a second press just scrolls again', async () => {
    const user = userEvent.setup();
    const scrollSpy = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollSpy as unknown as typeof Element.prototype.scrollIntoView;
    try {
      render(<App />);
      const anchor = document.getElementById('your-day');
      expect(anchor).not.toBeNull();
      expect(anchor).toHaveAttribute('hidden');

      await user.click(screen.getByTestId('check-my-day'));
      expect(anchor).not.toHaveAttribute('hidden');
      expect(scrollSpy).toHaveBeenCalledTimes(1);
      expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
      expect(scrollSpy.mock.contexts[0]).toBe(anchor);
      expect(document.querySelector('.app')).toHaveAttribute('data-checked', 'true');
      // The result band still shows the same real day.
      expect(screen.getByTestId('summary')).toHaveTextContent("2 can't visit");
      expect(screen.getByTestId('summary').hidden).toBe(false);

      await user.click(screen.getByTestId('check-my-day'));
      expect(scrollSpy).toHaveBeenCalledTimes(2);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('the evidence card loads the real example day (Tue, Mar 2) and lands on the result', async () => {
    const user = userEvent.setup();
    const scrollSpy = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollSpy as unknown as typeof Element.prototype.scrollIntoView;
    try {
      render(<App />);
      await user.click(screen.getByTestId('evidence-card'));
      expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Mar 2, 2027');
      expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('Gyeongbokgung Palace');
      expect(screen.getByTestId('stop-holiday-1')).toHaveAttribute('data-verdict', 'CLOSED');
      expect(document.getElementById('your-day')).not.toHaveAttribute('hidden');
      expect(scrollSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('.app')).toHaveAttribute('data-checked', 'true');
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('the Stops cell opens the day editor (paste · quick-add · examples · date chips · More options); Done closes it', async () => {
    const user = userEvent.setup();
    render(<App />);
    const editor = screen.getByTestId('editor');
    expect(editor).toHaveAttribute('hidden');

    await user.click(screen.getByTestId('stops-cell'));
    expect(editor).not.toHaveAttribute('hidden');
    expect(screen.getByTestId('stops-cell')).toHaveAttribute('aria-expanded', 'true');

    // date readout + one-tap chips live inside the editor now
    expect(screen.getByTestId('date-iso')).toHaveTextContent('2027-03-02 (Tue)');
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Mar 2, 2027');
    const quick = quickDatesInSeoul();
    expect(screen.getByTestId('date-chip-today')).toHaveTextContent(`Today ${formatDateShort(quick.today)}`);
    expect(screen.getByTestId('date-chip-tomorrow')).toHaveTextContent(
      `Tomorrow ${formatDateShort(quick.tomorrow)}`,
    );
    expect(screen.getByTestId('date-chip-this-sat')).toHaveTextContent(
      `This Sat ${formatDateShort(quick.thisSat)}`,
    );
    await user.click(screen.getByTestId('date-chip-today'));
    expect(screen.getByTestId('date-label')).toHaveTextContent(formatDateLong(quick.today));
    expect(screen.getByTestId('date-chip-today')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('trio-date')).toHaveTextContent(formatMonthDayWithWeekday(quick.today));

    // secondary controls stay folded in "More options"
    const more = document.querySelector('.more-options') as HTMLDetailsElement;
    expect(more.open).toBe(false);
    expect(within(more).getByTestId('city-select')).toBeInTheDocument();
    expect(within(more).getByTestId('city-caption')).toHaveTextContent('Seoul only today');
    expect(within(more).getByLabelText(/Simulate: the day before is a public holiday/i)).toBeInTheDocument();

    await user.click(screen.getByTestId('editor-done'));
    expect(editor).toHaveAttribute('hidden');
    expect(screen.getByTestId('stops-cell')).toHaveAttribute('aria-expanded', 'false');
  });

  it('pasting a day in the editor loads the matched stops and closes the editor', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('stops-cell'));
    expect(screen.getByTestId('check-my-day-editor')).toBeEnabled();

    fireEvent.change(screen.getByTestId('paste-input'), {
      target: {
        value: [
          '10:00 Gyeongbokgung Palace',
          '12:30 Bukchon Hanok Village',
          '15:30 Namsangol Hanok Village',
          '18:00 Gangnam cafe stop',
        ].join('\n'),
      },
    });
    const match = screen.getByTestId('match-summary');
    expect(match).toHaveTextContent('3 of 4 matched');
    expect(match).toHaveTextContent('1 not covered');
    expect(screen.getByTestId('not-covered')).toHaveTextContent('Gangnam cafe stop');
    expect(screen.getByTestId('not-covered')).toHaveTextContent('not checked');

    // zero matches cannot be loaded
    fireEvent.change(screen.getByTestId('paste-input'), {
      target: { value: '10:00 Gangnam skincare clinic\n11:00 Nami Island day trip' },
    });
    expect(screen.getByTestId('match-summary')).toHaveTextContent('0 of 2 matched');
    expect(screen.getByTestId('check-my-day-editor')).toBeDisabled();

    // back to a valid paste → the main CTA ("Check my day") loads it too
    fireEvent.change(screen.getByTestId('paste-input'), {
      target: {
        value: '10:00 Gyeongbokgung Palace\n12:30 Bukchon Hanok Village\n15:30 Namsangol Hanok Village',
      },
    });
    await user.click(screen.getByTestId('check-my-day'));

    expect(screen.getByTestId('day-notice')).toHaveTextContent('Loaded 3 matched stops from your paste');
    expect(screen.getByTestId('stop-paste-1')).toHaveTextContent('Gyeongbokgung Palace');
    expect(screen.getByTestId('stop-paste-1')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.queryByTestId('stop-holiday-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('editor')).toHaveAttribute('hidden');
    expect(document.getElementById('your-day')).not.toHaveAttribute('hidden');
    expect(screen.getByTestId('trio-stops')).toHaveTextContent('3');
  });

  it('the bilingual quick-add search filters the 32 places and adds one; examples load and close the editor', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('stops-cell'));
    const input = screen.getByTestId('quick-add-input');

    fireEvent.change(input, { target: { value: '경복궁' } });
    const usedMatch = screen.getByTestId('quick-add-gyeongbokgung');
    expect(usedMatch).toHaveTextContent('Gyeongbokgung Palace');
    expect(usedMatch.tagName.toLowerCase()).toBe('div');
    expect(usedMatch).toHaveTextContent('In your day');

    fireEvent.change(input, { target: { value: 'N tower' } });
    expect(screen.getByTestId('quick-add-n-seoul-tower')).toHaveTextContent('N Seoul Tower Observatory');
    const stopsBefore = document.querySelectorAll('.tl-item').length;
    await user.click(screen.getByTestId('quick-add-n-seoul-tower'));
    expect(document.querySelectorAll('.tl-item')).toHaveLength(stopsBefore + 1);
    expect(screen.getByTestId('quick-add-status')).toHaveTextContent(
      'N Seoul Tower Observatory added to your day.',
    );
    expect(input).toHaveValue('');
    expect(screen.getByTestId('trio-stops')).toHaveTextContent('6');

    fireEvent.change(input, { target: { value: 'zzz-nothing' } });
    expect(screen.getByTestId('quick-add-empty')).toHaveTextContent('No verified place matches');

    // examples: one primary + three behind More examples
    const more = screen.getByTestId('more-examples') as HTMLDetailsElement;
    expect(more.open).toBe(false);
    expect(more.querySelector('summary')).toHaveTextContent('More examples');
    await user.click(more.querySelector('summary') as HTMLElement);
    await user.click(within(more).getByTestId('tuesday-demo'));
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    expect(screen.getByTestId('date-iso')).toHaveTextContent('2027-01-05 (Tue)');
    expect(screen.getByTestId('editor')).toHaveAttribute('hidden');
    expect(document.getElementById('your-day')).not.toHaveAttribute('hidden');
    expect(screen.getByTestId('demo-hint')).toHaveTextContent('Winter example');
  });

  it('the one-line summary bar shows counts + Fix all, fixes what is safely fixable and stays honest about the rest', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('check-my-day'));
    const bar = screen.getByTestId('summary-bar');
    expect(bar).toHaveTextContent('2 closed');
    expect(bar).toHaveTextContent('3 open');
    expect(screen.queryByTestId('bar-caution')).not.toBeInTheDocument();

    const fixAll = screen.getByTestId('fix-all');
    expect(fixAll).toHaveTextContent('Fix all');
    await user.click(fixAll);

    expect(screen.getByTestId('stop-holiday-1')).toHaveTextContent('National Museum of Korea');
    expect(screen.getByTestId('stop-holiday-1')).toHaveAttribute('data-verdict', 'GO');
    expect(screen.getByTestId('stop-holiday-3')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('summary-bar')).toHaveTextContent('1 closed');
    expect(screen.getByTestId('summary-bar')).toHaveTextContent('4 open');
    expect(screen.queryByTestId('fix-all')).not.toBeInTheDocument();
    expect(screen.getByTestId('bar-daymove')).toHaveTextContent('1 day move only');
    expect(screen.getByTestId('fix-notice')).toHaveTextContent(
      'Fixed 1 of 2 conflicts — 1 still needs your choice (day-move only or unpublished hours).',
    );
    expect(screen.getByTestId('before-after')).toHaveTextContent('Fix all');
  });

  it('every stop starts collapsed as one traffic-light line with a quick Swap on conflicts and a full drawer behind it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('check-my-day'));
    const stop = screen.getByTestId('stop-holiday-1');
    const details = stop.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(stop).toHaveTextContent('🔴 Closed');
    expect(stop).toHaveTextContent('09:30');
    expect(stop).toHaveTextContent('Gyeongbokgung Palace');
    expect(stop).toHaveTextContent('Closed on Tuesdays');
    const quick = screen.getByTestId('quick-swap-holiday-1');
    expect(quick).toHaveTextContent('Swap');
    expect(quick.closest('summary')).toBeNull();
    expect(quick.parentElement).toHaveClass('stop-action-row');
    expect(screen.queryByTestId('quick-swap-holiday-3')).not.toBeInTheDocument();
    expect(stop.querySelector('.stop-chevron')).toHaveAccessibleName(
      'Show details and source for Gyeongbokgung Palace',
    );

    await user.click(stop.querySelector('summary') as HTMLElement);
    expect(details.open).toBe(true);
    expect(stop).toHaveTextContent('VERIFIED DETAILS');
    expect(stop).toHaveTextContent('CAVEAT');
    expect(within(stop).getByTestId('lock-place-holiday-1')).toBeInTheDocument();
    expect(within(stop).getByTestId('lock-time-holiday-1')).toBeInTheDocument();
    const stay = within(stop).getByLabelText('Duration at Gyeongbokgung Palace');
    expect(within(stay).getByRole('button', { name: '90 min' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(stop).getByTestId('receipt-gyeongbokgung')).toHaveTextContent('View official source');
    expect(within(stop).getByTestId('swap-holiday-1')).toHaveTextContent('Swap to National Museum of Korea');
  });

  it('More menu links open the collapsed "More about this tool" block (share · hotels · how · about)', async () => {
    const user = userEvent.setup();
    render(<App />);
    const tools = screen.getByTestId('more-tools') as HTMLDetailsElement;
    expect(tools.open).toBe(false);
    expect(within(tools).getByTestId('b2b-section')).toHaveAttribute('id', 'for-hotels');
    expect(within(tools).getByTestId('evaluation-panel')).toBeInTheDocument();
    expect(within(tools).getByTestId('about')).toBeInTheDocument();
    expect(document.getElementById('how-it-works')).toBeInTheDocument();

    await user.click(screen.getByTestId('more-menu').querySelector('summary') as HTMLElement);
    const aboutLink = within(screen.getByTestId('more-menu')).getByRole('link', { name: 'About' });
    await user.click(aboutLink);
    expect(tools.open).toBe(true);
  });
});

describe('Korea PlanCheck v3.4 — GPT 79 P1-3 (#plan= pre-fill) & P1-4 (one conditional booking card)', () => {
  it('#plan= link fills the date and stops, opens the result straight away and says it was re-checked', () => {
    const stops = [
      { id: 'p-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
      { id: 'p-2', placeId: 'bukchon-red-zone', start: '11:30', durationMin: 90 },
      { id: 'p-3', placeId: 'namsangol-hanok-village', start: '15:00', durationMin: 90 },
    ];
    window.location.hash = '#' + buildShareUrl(stops, '2027-01-05', false, 'http://localhost/').split('#')[1];
    render(<App />);

    expect(document.querySelector('.app')).toHaveAttribute('data-checked', 'true');
    expect(document.getElementById('your-day')).not.toHaveAttribute('hidden');
    expect(screen.getByTestId('date-label')).toHaveTextContent('Tuesday, Jan 5, 2027');
    expect(screen.getByTestId('trio-date')).toHaveTextContent('Tue, Jan 5');
    expect(screen.getByTestId('trio-stops')).toHaveTextContent('3');
    expect(screen.getByTestId('stop-shared-1')).toHaveTextContent('Gyeongbokgung Palace');
    expect(screen.getByTestId('stop-shared-1')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('shared-notice')).toHaveTextContent(
      'Shared itinerary loaded and re-checked with the current rules for Tuesday, Jan 5, 2027.',
    );
    expect(screen.getByTestId('demo-hint')).toHaveTextContent('Shared itinerary loaded and re-checked');
    // a closed day never shows a booking card
    expect(screen.queryByTestId('booking-card')).not.toBeInTheDocument();
  });

  it('booking card appears only when the whole day passes — one offer + the one-line commission disclosure', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('check-my-day'));
    // the default day (Tue, Mar 2) has two closed stops → no booking card
    expect(screen.queryByTestId('booking-card')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('stops-cell'));
    await user.click(screen.getByTestId('more-examples').querySelector('summary') as HTMLElement);
    await user.click(screen.getByTestId('sample-demo'));
    expect(screen.getByTestId('summary')).toHaveTextContent('4 look good');

    const card = screen.getByTestId('booking-card');
    expect(card).toHaveAttribute('data-offer', 'discover-seoul-pass');
    expect(card).toHaveAttribute('data-offer-mode', 'live');
    expect(card).toHaveTextContent('Discover Seoul Pass');
    expect(within(card).getAllByRole('heading', { level: 2 })).toHaveLength(1);
    const link = screen.getByTestId('booking-link');
    expect(link).toHaveAttribute('href', 'https://klook.tpx.lt/EW2RJdCm');
    expect(link.getAttribute('href')).not.toContain('example.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(screen.getByTestId('booking-disclosure')).toHaveTextContent(BOOKING_DISCLOSURE);
    expect(BOOKING_DISCLOSURE).toBe('I may earn a commission if you book through this link.');

    // an overlap makes the day fail again → the card disappears
    fireEvent.change(screen.getByLabelText('Arrival time at Bukchon Hanok Village — Red Zone'), {
      target: { value: '10:00' },
    });
    expect(screen.queryByTestId('booking-card')).not.toBeInTheDocument();
  });

  it('selectBookingOffer picks the DMZ tour when the day has a DMZ stop, otherwise the Seoul pass', () => {
    const holidays = buildHolidaySet(SAMPLE_DATE, false, '2027-01-05');
    const clean = checkItinerary(SAMPLE_STOPS, SAMPLE_DATE, holidays);
    expect(selectBookingOffer(clean)?.id).toBe('discover-seoul-pass');
    expect(selectBookingOffer(clean)?.href).toBe('https://klook.tpx.lt/EW2RJdCm');

    const withDmz = {
      ...clean,
      results: clean.results.map((result, index) =>
        index === 0
          ? { ...result, place: { ...result.place, id: 'dmz-tour-stop', name: 'DMZ Tour' } }
          : result,
      ),
    };
    expect(selectBookingOffer(withDmz)?.id).toBe('dmz-tour');
    expect(selectBookingOffer(withDmz)?.href).toBe('https://klook.tpx.lt/w3zc1rOg');

    const holidaysHoliday = buildHolidaySet(HOLIDAY_DEMO_DATE, false, '2027-03-01');
    const failing = checkItinerary(HOLIDAY_DEMO_STOPS, HOLIDAY_DEMO_DATE, holidaysHoliday);
    expect(selectBookingOffer(failing)).toBeNull();
    expect(selectBookingOffer({ ...clean, results: [] })).toBeNull();
  });

  it('footer / About / How-it-works tell the truth about the optional partner link', () => {
    render(<App />);
    const footer = document.querySelector('.site-footer') as HTMLElement;
    expect(footer).not.toHaveTextContent('no affiliate or tracking links');
    expect(footer).toHaveTextContent('one optional partner link appears only after your day passes');
    const about = screen.getByTestId('about');
    expect(about).toHaveTextContent('One optional partner link appears only after your day passes');
    expect(document.body).not.toHaveTextContent('Affiliate links are disabled by default in this build');
    expect(document.body).toHaveTextContent('I may earn a commission if you book through this link.');
  });
});

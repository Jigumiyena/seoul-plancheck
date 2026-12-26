import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { THEME_STORAGE_KEY } from '../theme';
import { QrCode } from '../components/QrCode';

afterEach(() => {
  window.location.hash = '';
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('Korea PlanCheck v3.2 UI — composer, city, theme, hotel kit, about', () => {
  it('city selector lists Seoul (Live · 32 places) and disables the three "Soon" cities', () => {
    render(<App />);
    const select = screen.getByTestId('city-select') as HTMLSelectElement;
    expect(select.value).toBe('seoul');
    const options = Array.from(select.options);
    expect(options.map((option) => option.textContent)).toEqual([
      'Seoul (Live · 32 places)',
      'Busan (Soon)',
      'Gyeongju (Soon)',
      'Jeju (Soon)',
    ]);
    expect(options[0].disabled).toBe(false);
    expect(options.slice(1).every((option) => option.disabled)).toBe(true);
    expect(screen.getByTestId('city-caption')).toHaveTextContent('Seoul only today');
    expect(screen.getByTestId('city-caption')).toHaveTextContent('coming soon');
  });

  it('pasting a day reports matched / not covered honestly and loads only the matched stops in one click', async () => {
    const user = userEvent.setup();
    render(<App />);
    // v3.4: the paste box lives inside the editor, opened from the Stops cell.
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
    expect(screen.getByTestId('check-my-day-editor')).toBeEnabled();

    await user.click(screen.getByTestId('check-my-day-editor'));

    expect(screen.getByTestId('day-notice')).toHaveTextContent('Loaded 3 matched stops from your paste');
    expect(screen.getByTestId('day-notice')).toHaveTextContent('1 line not covered');
    // The pasted day replaces the example and is checked on the current visit date (Mar 2, 2027).
    expect(screen.getByTestId('stop-paste-1')).toHaveTextContent('Gyeongbokgung Palace');
    expect(screen.getByTestId('stop-paste-1')).toHaveAttribute('data-verdict', 'CLOSED');
    expect(screen.getByTestId('stop-paste-2')).toHaveTextContent('Bukchon Hanok Village');
    expect(screen.getByTestId('stop-paste-3')).toHaveTextContent('Namsangol Hanok Village');
    expect(screen.queryByTestId('stop-holiday-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('summary')).toHaveTextContent('2 look good');
    expect(screen.getByTestId('summary')).toHaveTextContent("1 can't visit");
  });

  it('a paste with zero matches cannot be loaded and is called out as "not covered"', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('stops-cell'));
    fireEvent.change(screen.getByTestId('paste-input'), {
      target: { value: '10:00 Gangnam skincare clinic\n11:00 Nami Island day trip' },
    });
    expect(screen.getByTestId('match-summary')).toHaveTextContent('0 of 2 matched');
    expect(screen.getByTestId('match-summary')).toHaveTextContent('2 not covered');
    expect(screen.getByTestId('check-my-day-editor')).toBeDisabled();
    // Neither CTA loads a zero-match paste: the example day stays as it is.
    await user.click(screen.getByTestId('check-my-day'));
    expect(screen.getByTestId('stop-holiday-1')).toBeInTheDocument();
    expect(screen.queryByTestId('stop-paste-1')).not.toBeInTheDocument();
  });

  it('theme toggle switches light ↔ dark, stores the choice and updates the button label', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    const toggle = screen.getByTestId('theme-toggle');
    expect(toggle).toHaveAttribute('aria-label', 'Switch to dark theme');

    await user.click(toggle);
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(toggle).toHaveAttribute('aria-label', 'Switch to light theme');

    await user.click(toggle);
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('#for-hotels guest kit: EN/KO guest message, one-click copy, client QR and #plan= link', async () => {
    const user = userEvent.setup();
    const writeSpy = vi.spyOn(navigator.clipboard, 'writeText');
    render(<App />);

    const section = screen.getByTestId('b2b-section');
    expect(section).toHaveAttribute('id', 'for-hotels');
    expect(section).not.toHaveTextContent("add the guest's own stops");
    expect(section).toHaveTextContent('matched against the 32 verified places');

    const url = (screen.getByTestId('hotel-share-url') as HTMLInputElement).value;
    expect(url).toContain('#plan=');

    const message = screen.getByTestId('guest-message');
    expect(message).toHaveTextContent('Korea PlanCheck');
    expect(message).toHaveTextContent('free, no login');
    expect(message.textContent).toContain(url);

    await user.click(screen.getByTestId('copy-guest-message'));
    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(writeSpy.mock.calls[0][0]).toContain(url);
    expect(screen.getByTestId('copy-status')).toHaveTextContent('Guest message copied.');

    await user.click(screen.getByTestId('copy-plan-link'));
    expect(writeSpy).toHaveBeenCalledTimes(2);
    expect(writeSpy.mock.calls[1][0]).toBe(url);
    expect(screen.getByTestId('copy-status')).toHaveTextContent('#plan= link copied.');

    await user.click(screen.getByTestId('lang-ko'));
    expect(screen.getByTestId('guest-message').textContent).toContain('서울 일정을 Korea PlanCheck로');
    expect(screen.getByTestId('guest-message').textContent).toContain(url);
    expect(screen.getByTestId('lang-ko')).toHaveAttribute('aria-pressed', 'true');

    const qr = screen.getByRole('img', { name: /QR code for this day/ });
    expect(qr).toBeInTheDocument();
    expect(qr.querySelector('path')?.getAttribute('d')?.length ?? 0).toBeGreaterThan(500);
    writeSpy.mockRestore();
  });

  it('renders the QrCode component as an accessible SVG with a white quiet zone', () => {
    render(<QrCode value="https://example.com/#plan=test" label="Test QR" />);
    const svg = screen.getByRole('img', { name: 'Test QR' });
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.querySelector('rect')?.getAttribute('fill')).toBe('#ffffff');
  });

  it('About block names who built it, the Dec 2026 verification dates, the error-report link and local-only privacy', () => {
    render(<App />);
    const about = screen.getByTestId('about');
    expect(about).toHaveAttribute('id', 'about');
    expect(about).toHaveTextContent('Korea Travel Hacks');
    expect(about).toHaveTextContent('Minwoo Jang');
    expect(about).toHaveTextContent('Dec 21–22, 2026');
    expect(about).toHaveTextContent('2026-12-22');
    expect(about).toHaveTextContent('Report an error');
    expect(within(about).getByRole('link', { name: /Report an error on GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/Jigumiyena/seoul-plancheck/issues',
    );
    expect(about).toHaveTextContent('in this browser only');
    expect(about).toHaveTextContent('never sent to a server');
  });

  it('header carries only the Korea PlanCheck wordmark and the More menu (theme toggle + four anchor links)', () => {
    render(<App />);
    const header = document.querySelector('.site-header') as HTMLElement;
    expect(header).toHaveTextContent('Korea PlanCheck');
    expect(header).not.toHaveTextContent('Seoul Live');
    expect(header).not.toHaveTextContent('Check it. Fix it. Keep your Seoul day.');
    const menu = within(header).getByTestId('more-menu');
    const links = [...menu.querySelectorAll('.more-nav a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '#for-hotels',
      '#how-it-works',
      '#about',
      '#share',
    ]);
    expect(within(menu).getByTestId('theme-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('b2b-section')).toHaveAttribute('id', 'for-hotels');
    expect(document.getElementById('how-it-works')).toBeInTheDocument();
    expect(document.getElementById('about')).toBeInTheDocument();
  });

  it('footer carries one quiet YouTube walkthrough link that opens safely in a new tab and says it is a v2.2 preview', () => {
    render(<App />);
    const footer = document.querySelector('.site-footer') as HTMLElement;
    const link = within(footer).getByTestId('footer-youtube-guide');
    expect(link).toHaveAttribute('href', 'https://www.youtube.com/watch?v=2NelyIpkc4c');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.getAttribute('rel')).toContain('noreferrer');
    expect(link).toHaveTextContent('YouTube');
    expect(link).toHaveTextContent('v2.2 preview');
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('QA holiday simulation lives inside More options instead of the first screen', () => {
    render(<App />);
    const more = document.querySelector('.more-options') as HTMLDetailsElement;
    expect(more).toBeInTheDocument();
    expect(more.open).toBe(false);
    expect(within(more).getByLabelText(/Simulate: the day before is a public holiday/i)).toBeInTheDocument();
  });
});

import { HOLIDAYS_VERIFIED_ON } from '../data/holidays2027';
import { PLACES } from '../data/places';
import { formatDateLong } from '../engine/time';

const REPO_URL = 'https://github.com/Jigumiyena/seoul-plancheck';
const ISSUES_URL = 'https://github.com/Jigumiyena/seoul-plancheck/issues';

/**
 * About / trust block (v3.2) — who made it, when the data was verified, how to
 * report an error, and the privacy promise.
 */
export function About() {
  return (
    <section className="about band" id="about" aria-labelledby="about-title" data-testid="about">
      <div className="container">
        <p className="section-kicker">About</p>
        <h2 id="about-title">Who makes Korea PlanCheck — and what it promises</h2>
        <div className="about-grid">
          <article className="about-card">
            <h3>Who built it</h3>
            <p>
              Korea PlanCheck is built by <strong>Korea Travel Hacks</strong> (Minwoo Jang, Seoul) — a free
              day checker, not a tour seller. Built for the AWS Amplify Your Ideas competition
              (#commercial-potential). No ads, no analytics. One optional partner link appears only after
              your day passes, with the commission disclosed.
            </p>
          </article>
          <article className="about-card">
            <h3>When the data was verified</h3>
            <p>
              Place data verified <strong>Dec 21–22, 2026</strong> · official 2027 Korean holidays verified{' '}
              {HOLIDAYS_VERIFIED_ON} (Asia/Seoul). Every verdict carries its official source and the day it
              was checked — confirm the official link in each receipt before you go.
            </p>
          </article>
          <article className="about-card">
            <h3>Report an error</h3>
            <p>
              Found a wrong hour, a missed closure or a bug? Open an issue and it will be checked against the
              official source:{' '}
              <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
                Report an error on GitHub ↗
              </a>{' '}
              (or use the repository&apos;s issues page). Please include the place name and the date you
              checked.
            </p>
          </article>
          <article className="about-card">
            <h3>Privacy — nothing you type is sent</h3>
            <p>
              Your day is checked <strong>in this browser only</strong>. What you type or paste is processed
              locally and never sent to a server — no account, no database, no analytics. A <code>#plan=</code>{' '}
              link carries only the date, place IDs, times, durations and lock flags — never names, phone
              numbers or booking references.
            </p>
          </article>
        </div>
        <p className="about-limits">
          <strong>Honest limits:</strong> {PLACES.length} verified places in Seoul only (one day at a time);
          official holidays for 2027 only; transfer times are conservative estimates, not live traffic;
          unpublished schedules are marked <em>Check first</em>, never guessed. Restaurants, cafés, shops
          and hotels are not covered yet — the paste box shows exactly what matched.
        </p>
        <p className="about-verified">
          Dates shown in Asia/Seoul · data verified {formatDateLong(HOLIDAYS_VERIFIED_ON)} ·{' '}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub repository ↗
          </a>
        </p>
      </div>
    </section>
  );
}

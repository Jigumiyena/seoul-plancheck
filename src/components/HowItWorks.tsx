const DIFFERENTIATORS = [
  {
    title: 'It checks a plan you already made',
    body: 'Not another itinerary generator. Add your stops and arrival times; it answers one question — will this day actually work?',
  },
  {
    title: 'Last entry is not closing time',
    body: 'Gyeongbokgung closes at 17:00 in winter but the last entry is 16:00. Arriving at 16:20 means the gates are still open — and you still cannot go in.',
  },
  {
    title: 'It checks the gaps, not just the gates',
    body: 'Two visits that overlap by 60 minutes are flagged, and so is a 15-minute gap when the estimated transfer between those places is 20–30 minutes. Transfer times are estimates — live traffic is not included.',
  },
  {
    title: 'It keeps your purpose — and your locked plans',
    body: 'Lock a place or a fixed time (like a 4:00 PM tour) and Fix my day will never move it. Other stops move to the nearest verified time or an unused alternative on the same date.',
  },
  {
    title: 'Every verdict comes with a receipt',
    body: 'Source link, the day it was checked, the effective rule and a caveat. If a fact has an expiry or a planned closure, the app flags it before you go.',
  },
];

export function HowItWorks() {
  return (
    <>
      <section className="panel how" id="how-it-works" aria-label="How Seoul PlanCheck works">
        <p className="section-kicker">Five things we check before you leave</p>
        <h2>Why this is not just a list of places to visit</h2>
        <ul className="diff-list">
          {DIFFERENTIATORS.map((item, index) => (
            <li key={item.title}>
              <span className="diff-num" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel zero-cost" aria-label="Zero-cost architecture">
        <p className="section-kicker">Zero-cost by design</p>
        <h2>$0 to run — and honest about what that means</h2>
        <div className="zero-grid">
          <div>
            <h3>No AI, no paid API at runtime</h3>
            <p>
              The rule engine is deterministic TypeScript over static data. No LLM, no paid map SDK, no
              external requests. Every answer is reproducible and explainable.
            </p>
          </div>
          <div>
            <h3>Static data, static site</h3>
            <p>
              The whole dataset ships with the build, so the app keeps checking days even if a backend is
              asleep (there is none). Hosted on AWS Amplify&apos;s free Basic tier at{' '}
              <code>https://seoul-plancheck.amplify.app</code>.
            </p>
          </div>
          <div>
            <h3>Partner links: optional and clearly marked</h3>
            <p>
              Booking links are off by default. When an affiliate link is enabled, at most one partner card
              appears — only after your day passes with nothing left to fix — and it always says: “I may
              earn a commission if you book through this link.” A closed or unfinished day never shows one.
            </p>
          </div>
          <div>
            <h3>Honest limits</h3>
            <p>
              Official Korean public holidays are loaded for 2027 only (24 verified dates). Transfer times
              between stops are conservative estimates, not live routing. Lunar-holiday museum closures and
              planned notices are flagged where the official page has not published a final date. Always
              check the official link shown in each receipt.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

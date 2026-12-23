# Third-party notices

## Runtime dependencies

- **React** (React 19) — MIT License — <https://github.com/facebook/react>
- **React DOM** — MIT License
- **qrcode-generator** 2.x (Kazuhiko Arase) — MIT License — <https://github.com/kazuhikoarase/qrcode-generator>
  (v3.2: builds the `#for-hotels` QR code locally in the browser — no CDN, no image API, no
  network request. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.)

Everything else in this repository is original code written for Seoul PlanCheck. There are no
runtime third-party analytics, tracking, affiliate or map SDK libraries.

## Development dependencies

- Vite, @vitejs/plugin-react — MIT
- TypeScript — Apache-2.0
- Vitest, jsdom, @testing-library/react, @testing-library/user-event, @testing-library/jest-dom
  — MIT (testing only)
- oxlint — MIT (linting only)

## Data sources (facts only — no copied text, photos or logos)

Factual information (hours, fees, closure rules) is paraphrased from official sources and linked
in each place's receipt:

- Korea Heritage Service (Royal Palaces and Tombs Center) — royal.khs.go.kr
- Seoul Metropolitan Government / Jongno-gu — news.seoul.go.kr, culture.jongno.go.kr, hanok.seoul.go.kr
- Namsangol Hanok Village — hanokmaeul.co.kr
- N Seoul Tower — nseoultower.co.kr · Korea Tourism Organization (VisitKorea) — english.visitkorea.or.kr
- Namsan Cable Car — namsancablecar.com
- Airport Railroad (AREX) — airportrailroad.com
- National Museum of Korea — museum.go.kr

No third-party photographs, logos, map tiles or copied article text are used in the app. UI
icons (since v3.2) are small original inline SVGs; the favicon is an original inline SVG.

"NAVER Map" is a trademark of NAVER Corp. and is referenced only as a plain search link (no
SDK, no API key, no logo). "AWS" and "Amplify" are trademarks of Amazon.com, Inc. or its
affiliates; this project is an independent competition entry.

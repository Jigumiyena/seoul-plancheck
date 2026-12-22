# Cost to run

Target: **$0 per month** on an AWS Free plan account (project account `255330795292`,
region `ap-southeast-2` Sydney, AWS Amplify Gen 3 **Basic** plan).

## What costs money — and what this app uses

| Item | Cost | Used by Seoul PlanCheck? | Notes |
|---|---|---|---|
| AWS Amplify Hosting / Gen 3 app (Basic) | **$0** | Yes — static Vite build | Basic: 25 apps, 2 backends, 5 vCPU-h compute (including builds), 400 GB-h memory, 1M CDN requests, 100 GB transfer. "Amplify never bills you on Basic" — a used-up allowance pauses until next month. |
| Amplify Postgres / data API / auth | **$0** | **No** | Not created. No database or auth checkbox was selected. |
| Amazon Bedrock / any LLM | **$0** | **No** | No AI at runtime. The rule engine is deterministic TypeScript. |
| Map SDK / Places API | **$0** | **No** | Plain `https://map.naver.com/p/search/...` search links only, shown in the UI as **Open map ↗**. No SDK, no API key. |
| Custom domain / Route 53 / ACM | **$0** | **No** | Default Amplify domain: `https://seoul-plancheck.amplify.app`. |
| S3 / CloudFront / Lambda (separate) | **$0** | **No** | Not created. |
| SES (email) | **$0** | **No** | No accounts, no email. |
| CloudWatch Logs / monitoring | **$0** | **No** | Not configured. |
| GitHub public repository | **$0** | Yes | Public repo, MIT license. |
| Runtime external API calls | **$0** | **No** | Zero network requests from the app. |

## AWS Free plan notes (from the account created 2026-12-22)

- Free plan: $100 credit to start plus up to $100 activity credit; expires **2027-06-22** or
  when credits run out, whichever comes first. Remaining time at signup: 183 days.
- The plan does **not** auto-upgrade to paid. No Paid plan upgrade was clicked for this project.
- Amplify Gen 3 **Basic** is $0; an allowance running out pauses the resource instead of
  billing. Build minutes come out of the shared 5 vCPU-h allowance, so deploy sparingly.

## How this is measured

- **Bill:** `$0.00` — Free plan; no Paid upgrade.
- **Credit used by this app:** no Amplify usage was billed at the time of writing; any Amplify
  free-tier usage is covered by the Basic allowance (not promotional credits).
- **Credits without the free tier:** the architecture has no paid service to charge.

## Funded-product rule

No affiliate links, referral links or tracking scripts are present in this build. Affiliate
links are disabled by default to comply with the hackathon's rules until the media/account
approval scope for a separate web app is confirmed.

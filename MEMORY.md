# MEMORY.md — AI Hub Project Memory

> Persistent development context for coding agents. Product requirements live in `PROJECT_BLUEPRINT.md`, design rules in `Design.md`, and the development workflow in `AGENTS.md`.

## 1. Project identity

- Current name: AI Offers Monitoring. Working expansion name: AI Hub; final rebranding not approved.
- Repository: https://github.com/DhruvPatel011/AI-Offers-Monitoring
- Existing deployment: https://ai-offers-monitoring.vercel.app/
- Goal: India-first daily AI discovery and productivity hub, not just a promotions tracker.
- Audience: students, developers, vibe coders, creators and general AI users.
- Stack: static HTML/CSS/JavaScript, Python collectors, GitHub Actions, public versioned JSON, Vercel Hobby. Keep mandatory features free within service limits; no required paid API or local always-on process.

## 2. Durable decisions and constraints

| Area | Decision / constraint |
| --- | --- |
| Navigation | Consolidate Offers into one module; put Sources, Analytics and Alerts inside Settings. Details and history use internal views, tabs or drawers. Hide unfinished modules. |
| Expansion | Follow blueprint phase order: stabilize, consolidate, then News/Tools/APIs, Models, Developer, My Hub and monitoring enrichment. |
| UI | Follow Design.md: minimal monochrome SaaS, authentic permitted logos, SVG outline icons, compact responsive cards/tables, shared tokens, functional status colors. |
| Skills | Discover installed `SKILL.md` files and use those relevant to the task. The UI audit used `web-design-guidelines`. |
| Evidence | Official provider or authorized partner evidence; distinguish free premium, free tier, payment-required trial, credits, discounts and paid bundles. Unknown stays unknown. |
| Automation | Keep the hourly `30 * * * *` UTC schedule unless a change is approved. This is minute 00 IST. Scheduled execution is best effort. |
| Data safety | Keep `public/data.json` compatibility, stable IDs, meaningful change fingerprints, last-known valid data and truthful freshness/error states. No screenshot sample data in production. |
| Security | No secrets in public assets, logs or Git. Respect source access restrictions; preserve CSP and least privilege. Public refresh is not a privileged scan trigger. |
| Personal data | Local-first bookmarks, preferences and subscriptions; cloud sync, login and BYOK playground deferred pending approval. |
| Git | Preserve user edits and scanner-generated commits. No force push, destructive cleanup, deployment or external notifications without authorization. |

## 3. Verified baseline on 2026-12-02 IST

| Area | Evidence and remaining work |
| --- | --- |
| Checkout | Local `main` was at `c897ed5`, one scanner-generated snapshot commit behind `origin/main` (`a35aa08`). An Iconify script addition in `public/index.html` and six root project documents were present before the audit. The audit preserved the HTML edit and the local and remote snapshots. |
| Frontend | Static `public/` app with six hash routes, shared DOM helpers, offer and source filters, browser-local theme, grouped source cards, and five-minute reloads of published data. Production returned HTTP 200 with matching `app.js` and grouped cards. Analytics shows the latest snapshot and last recorded source changes. Historical series, delivery tracking and shell consolidation remain open. |
| UI and references | All 11 design skills listed in `Design.md` were found. The six named WebP files were absent from the inspected project folders. The audit used the written design rules and local screenshots. T03 used `web-design-guidelines` and `design-taste-frontend` for the focused repair. The initial checkout had a CSP-blocked Iconify script and misleading Sources first-load copy, both fixed locally in T03. |
| Published data | Confirmed GitHub `main` schema 1 snapshot at 12:36 IST on 2026-12-01 with 34 sources, 21 reported successful, 13 errors and 0 reviewed offers. The older local snapshot has 28 reported successes and 6 errors. Two stored page fingerprints were hashes of empty text. `offers.json` is empty. Discovery links and page fingerprints do not establish offer terms. |
| Source health | Normal public requests confirmed blocks at Perplexity and Adobe and disallowed redirect destinations for Grok, Cursor and Windsurf. Midjourney and Replit's original pricing page were readable in one later probe. T01 added readable official Airtel Postpaid terms covering Perplexity Pro and Replit Core documentation. Review referral/discovery scope and changed provider destinations before expanding the allowlist. |
| Automation | Rechecked on 2026-12-02 IST. The public workflow was active and listed one successful manual run on 2026-11-30 and one successful scheduled run on 2026-12-01. Hourly continuity and live Discord delivery are unverified. T04 hardened publication locally. [GitHub workflow runs](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/workflows/scan.yml) |
| Dependencies and security | Standard-library Python plus `requests` and `beautifulsoup4`. The frontend has no package dependencies. The app uses safe DOM APIs, validates schema 1 snapshots and HTTPS links, and restricts image loads to the same origin. Python requirements still use version ranges. T04 pinned Actions to the audited GitHub release commits. |

## 4. Open decisions

- Final product name and any framework migration: not approved; keep current name and stack.
- Optional accounts/sync, live API quota tracking, authenticated admin controls and playground: deferred, separate approval required.
- Exact next release scope: follow `TASKS.md` and owner's current request, not every future idea in the blueprint.

## 5. Latest handoff

- All approved phases through T61 were verified locally on 2026-12-02 IST. The monitoring seed records one published scan (21 reached, 13 errors), including unknown start and duration. The public status checks at 07:52 IST observed zero unresolved incidents from GitHub and one from Cloudflare. Offer and pricing change histories and Discord outcomes start empty.
- Settings and Offers use recorded scan and term changes. Pricing history tracks edits to the curated API/model catalogs. The News calendar uses documented model dates, reviewed offer dates, and the organizer's NeurIPS Sydney dates. [Official conference schedule](https://neurips.cc/Conferences/2026/Dates)
- The workflow persists alert claims before sending and publishes whitelisted HTTP outcomes separately. HTTP 2xx means Discord accepted the request. Claims may have no outcome if a runner stops. Local verification used Git fixtures and mocked webhooks.
- Final verification passed 50 Python tests, 12 Node tests, Actionlint, JavaScript syntax and Chrome regression checks at 320–1440px. Production snapshots and requirements were preserved. The six reference WebP files were unavailable in the inspected folders.
- Released commit `e62362d` to GitHub `main` on 2026-12-02 IST after fast-forwarding over scanner commit `a35aa08`. The 52 staged paths passed the credential and file review. Final checks passed 50 Python tests, 12 Node tests, JavaScript syntax, Actionlint and local Chrome regression tests at 320–1440px. [Release commit](https://github.com/DhruvPatel011/AI-Offers-Monitoring/commit/e62362d626aa1a99cd018d0d0a3adfb11cca638a)
- Vercel production returned HTTP 200 and matched the release assets. Chrome verified the nine main pages, mobile layout, navigation, search, and HTTP 200 from the GitHub-hosted offer, monitoring, news and delivery snapshots. [Production site](https://ai-offers-monitoring.vercel.app/)
- Hosted scan `46796602738` passed and published `6087e8f` at 08:09 IST. It reached 23 of 36 sources in 11.04 seconds and published zero reviewed offers. GitHub reports the Discord repository secret is absent, with notification and outcome steps skipped. The hourly schedule is active. The latest observed scheduled run predates this release. [Hosted scan](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/runs/46796602738)
- Remaining follow-up is to observe the next scheduled run. T70 still requires separate approval, security design and a free-tier feasibility review.

## 6. Maintenance rules

- Read this file and TASKS.md at the beginning of a new session. Read only relevant blueprint/design/skill sections for the current task after initial onboarding.
- Update this file after meaningful work: record only changed decisions, confirmed current state, blockers and next action. Replace superseded facts or label them historical.
- Keep a single concise latest handoff with date, task ID, changed areas, test results (or why not run) and next task. Detailed change events belong in CHANGELOG.md.
- Use actual evidence (test command/result, file path, commit or workflow run where available). Never invent a result or mark a proposed feature as implemented. Never record tokens, credentials or private personal data.

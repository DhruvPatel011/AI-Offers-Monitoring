# TASKS.md — AI Hub Development Tracker

> Execution queue derived from `PROJECT_BLUEPRINT.md` and reconciled against the current checkout. Work in coherent batches under the continuous execution rules in `AGENTS.md`. The current explicit user request overrides the default queue.

## Status convention

- `TODO`: not accepted yet; may have partial implementation.
- `IN PROGRESS`: currently being worked on.
- `BLOCKED`: cannot proceed; record reason and required decision.
- `DONE`: acceptance criteria met with actual evidence. Record test outcome and changed paths.
- `DEFERRED`: outside current scope; requires approval or prerequisites.

**Approved queue** Phases 0–6 released. Production UI, data fetch and a manually triggered hosted scan passed. Phase 7 remains deferred.

- Release on 2026-12-02 IST preserved scanner state and passed 50 Python and 12 Node tests, JavaScript syntax, Actionlint and local Chrome regressions. Live Vercel assets matched `e62362d`. A hosted scan published valid snapshots. The active hourly schedule has yet to show a post-release scheduled run, and Discord is unconfigured. See `MEMORY.md` for evidence.

## Reconciled baseline

- Production Vercel returned HTTP 200 with the grouped Sources UI. GitHub recorded one successful manual run and one successful scheduled run. See the baseline in `MEMORY.md` for dates, snapshot counts, skill inventory and outstanding checks.

## Phase 0 — Stabilize (P0)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T00 | DONE | Audited Git state, docs, installed skills, application, snapshot, workflows and deployment. Recorded missing reference images and verified baseline tests. Persisted the development workflow in `AGENTS.md`. |
| T01 | DONE | Validated source retrieval and extraction, bounded transient retries and retained prior valid metadata. Probed recorded failures and added official Airtel and Replit alternatives. Regression tests cover invalid and empty responses, allowlisted redirects, blocked access and stale records. |
| T02 | DONE | Verified the manual review gate and strict IST calendar-date handling. Versioned normalized terms independently of lifecycle and preserved legacy alert claims when their terms can be matched. Tested new, unchanged, changed and stale offers and unreviewed discoveries. |
| T03 | DONE | Fixed snapshot validation and first-load states, separated full-provider health from filter counts, and retained disclosures and keyboard focus. Replaced Iconify with vetted local assets and a neutral fallback. Verified responsive layout, themes and CSP in Chrome. |
| T04 | DONE | Retained the hourly schedule and default-branch serialization. Added bounded rescans after push races and required persisted claims before notification. Verified local Git races, permissions failure handling, state preservation, mocked Discord and the public run history. |

## Phase 1 — Consolidate the shell (P0; after baseline)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T10 | DONE | Same-origin ES modules share routing, validation, DOM components, drawers and browser preferences. Verified legacy and canonical routes with schema 1 snapshots. |
| T11 | DONE | One Offers view includes search, status/category/provider filters, sorting, card and table layouts, expired and saved views, official terms in a drawer and JSON export. T60 adds recorded offer history in a drawer. |
| T12 | DONE | Settings combines Appearance, Sources, Analytics, Alerts and About. Legacy monitoring URLs open the equivalent section. Theme follows an explicit Light, Dark or System choice. |
| T13 | DONE | Dashboard summarizes the current snapshot and recent source changes, with up to three active opportunities. Chrome verified responsive layout, keyboard use and error recovery. |

## Phase 2 — Daily discovery (P0)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T20 | DONE | Bounded official feeds from OpenAI, Google and GitHub publish dated, deduplicated headlines. News filters by source, category and date and keeps valid data on source failure. T60 adds the release calendar. |
| T21 | DONE | Sourced tools catalog with category, access, platform and search filters, details, an open-source alternative and local saving. |
| T22 | DONE | Sourced API catalog with provider and model links, published free limits and billing conditions, account-specific unknowns, setup commands and stale states. |

## Phase 3 — Model intelligence (P1)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T30 | DONE | Model catalog records variants, modalities, context, licensing and hosted pricing. Compare two to four models and show benchmarks only when evaluator and protocol match. |

## Phase 4 — Developer hub (P1)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T40 | DONE | Developer catalog includes editor and CLI setup, student resources, an original prompt and a reusable skill example, with provenance and copy/Markdown download. |

## Phase 5 — My Hub (P1/P2)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T50 | DONE | My Hub combines watches and bookmarks, subscriptions with currency-separated totals, in-page renewal reminders, all-day calendar files, and validated local backup and clear controls. |

## Phase 6 — Monitoring enrichment (P2)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T60 | DONE | Bounded scan and term-change history, measured collection time for new scans, GitHub and Cloudflare incident reports, and an official-source calendar for releases, reviewed offers and conferences. The seed contains one published scan and the two observed status responses. |
| T61 | DONE | Stable claims precede a single automatic webhook attempt. The workflow records safe outcomes and keeps Discord HTTP acceptance distinct from confirmed delivery. Local tests cover failure, duplicate receipts and Git publication. |

## Phase 7 — Optional services

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T70 | DEFERRED | Accounts, secure cloud sync, personalized cloud alerts, BYOK playground and live account quotas. Require owner approval, security design and free-tier feasibility assessment first. |

## Universal definition of done

- Relevant blueprint/agent/design rules followed; no unrelated edits or paid dependencies.
- Requested behavior works with real data, unknown/error/stale/empty states and appropriate access control; no fabricated values.
- Relevant automated tests and available browser checks run; failures and checks not run explicitly reported. Inspect Git diff and schema/deployment compatibility.
- Update this task's status and evidence, MEMORY.md handoff, and CHANGELOG.md. Update README/blueprint only if behavior or an approved decision changed.
- Do not commit, push, deploy, trigger live notifications or perform destructive operations without authorization.

## Task update template

When starting a batch, set its selected IDs to `IN PROGRESS`. After verification, update the affected rows and record concise evidence or blockers here.

| Date (IST) | Task ID | Status | Changed paths / evidence / remaining blocker |
| --- | --- | --- | --- |
| 2026-12-02 | T00 | DONE | `AGENTS.md`, `Design.md`, `MEMORY.md`, `TASKS.md`, `CHANGELOG.md`. Baseline 8 Python tests, JS syntax and Chrome smoke checks passed. Verified production assets, public workflow history and current published snapshot. Reference WebP files unavailable in the inspected folders. |
| 2026-12-02 | T01 | DONE | `source_reader.py`, `scanner.py`, `sources.json`, `tests/test_source_reader.py`, `README.md`. 19 Python tests passed, and both added URLs returned relevant content in read-only probes. Blocked providers remain blocked. Deploying the changes and verifying a resulting cloud scan require approval. |
| 2026-12-02 | T02 | DONE | `scanner.py`, `tests/test_offers.py`, `README.md`. All 30 Python tests passed for the review gate, inclusive IST expiry, schema 1 compatibility, legacy deduplication and alert queuing with mocked fetches. Chrome rendered and filtered the four states at 390px and 1440px. The reviewed registry is empty. |
| 2026-12-02 | T03 | DONE | `public/app.js`, `public/index.html`, `public/style.css`, `public/assets/logos/`, `vercel.json`, `README.md`. All 30 Python tests passed. Chrome passed six routes and 320/360/390/768/1024/1440px layout checks for Sources, plus invalid and stale snapshots, errors, keyboard focus, theme, local marks and fallback. |
| 2026-12-02 | T04 | DONE | `.github/workflows/scan.yml`, `publish_scan.py`, `tests/test_publish_scan.py`, `tests/test_notifications.py`, `README.md`. All 39 Python tests and Actionlint passed. Public history showed one scheduled success and one manual success. Hosted validation of the updated workflow and live alerts remain pending. |
| 2026-12-02 | T10–T13 | DONE | `public/index.html`, `public/app.js`, `public/style.css`, `public/js/`, `tests/test_routes.mjs`. All 39 Python tests and 3 route tests passed. Chrome verified legacy navigation, settings, source filtering, failed snapshot recovery, theme, drawers, save, filters and export at 320–1440px. |
| 2026-12-02 | T20–T22 | DONE | `news_collector.py`, `source_reader.py`, `publish_scan.py`, `public/data/`, `public/js/catalog.mjs` and navigation. All 42 Python and 5 Node tests passed. Chrome verified real catalogs, filters, saved tools, clipboard, cached News on fetch failure and layout at 320–1440px. Initial local collection returned 40 headlines from all three feeds. |
| 2026-12-02 | T30 and T40 | DONE | `public/data/models.json`, `public/data/developer.json`, `public/js/catalog.mjs`, comparison and download helpers. Six Node tests passed. Chrome verified matching and unmatched benchmarks, keyboard close, clipboard and Markdown download. |
| 2026-12-02 | T50 | DONE | `public/js/hub.mjs`, `hub-state.mjs`, shared bookmarks and navigation. Ten Node tests passed. Chrome used isolated local storage to test watches, bookmarks, subscriptions, reminders, calendar import/export, backup and confirmed clear/restore. |
| 2026-12-02 | T60–T61 | DONE | `monitor_collector.py`, `publish_scan.py`, `scanner.py`, `.github/workflows/scan.yml`, monitoring, calendar and delivery JSON, and shared frontend components. All 50 Python and 12 Node tests, JavaScript syntax and Actionlint passed, including the receipt publication race and offer snapshot gate. Chrome verified the updated views and earlier flows at 320–1440px. The hosted workflow published monitoring data and skipped Discord because it is unconfigured. |

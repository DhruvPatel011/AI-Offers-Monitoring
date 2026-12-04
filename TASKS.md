# TASKS.md — AI Hub Development Tracker

> Execution queue derived from `PROJECT_BLUEPRINT.md` and reconciled against the current checkout. Work in coherent batches under the continuous execution rules in `AGENTS.md`. The current explicit user request overrides the default queue.

## Status convention

- `TODO`: not accepted yet; may have partial implementation.
- `IN PROGRESS`: currently being worked on.
- `BLOCKED`: cannot proceed; record reason and required decision.
- `DONE`: acceptance criteria met with actual evidence. Record test outcome and changed paths.
- `DEFERRED`: outside current scope; requires approval or prerequisites.

**Approved queue** The foundation is released. The subsequent module redesigns and their integration audit are local. Phase 7 remains deferred.

- The 2026-12-02 IST release preserved scanner state. Live Vercel assets matched `e62362d`, and both manual and scheduled hosted runs published snapshots. Discord was unconfigured at release verification. See `MEMORY.md` for evidence.

| ID | Status | Task / acceptance evidence |
| --- | --- | --- |
| T79 | DONE | Mapped the six owner-supplied logo PNGs and retained local fallbacks. All 57 Node tests passed. Chrome decoded 118 assets and verified 486 records, all nine modules, and the updated details drawers in both themes. |
| T77 | DONE | Audited 486 bundled records. Chrome loaded and decoded all 100 local logos and checked all nine modules in both themes. Added official LightRAG, SadTalker and Playwright artwork, updated llama.cpp, and fixed resolver and partner identities. All 55 Node tests passed. See the logo provenance file for documented exceptions. |
| T78 | DONE | Replaced initials in 46 audited slots with 12 local PNG pictograms. The shared renderer still prefers authorized original artwork. All 56 Node tests and Chrome checks of 112 local image files, 486 records, both themes and failed-image recovery passed. |
| T76 | DONE | Offers verification, status views, combined filtering and publication passed 67 Python tests, 53 Node tests, Actionlint and Chrome at 320, 390, 768 and 1440 px. The isolated and hosted scans independently verified all 16 campaigns. The hosted run published the same snapshot on GitHub and Vercel. Scheduled continuity remains tracked in T68. [Hosted run](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/runs/47356229079) |
| T75 | DONE | Shipped the fixed sidebar, shared header, News redesign and owner-supplied branding assets. Local Chrome verified all nine routes in both themes at eight widths from 320 to 1920 px, sidebar persistence, mobile dismissal, News actions, favicon sizes and sampled accessibility. All 50 Node and 65 Python tests passed. The sidebar and News references were absent from the supplied messages, so the written briefs guided both designs. |
| T74 | DONE | Bundled Aider’s official wordmark. Chrome verified Tools and Developer details and global search at 390 and 1440 px in dark and light themes. All 49 Node tests passed. The other pictured tiles use initials. Adobe, Anthropic and Microsoft require logo-use permission. The official AUTOMATIC1111 and Fooocus repositories did not provide a verified logo. |
| T73 | DONE | Added official artwork for AnythingLLM, Idiap, Midjourney, MinerU, Silero and Wan, and distinct Windsurf artwork in both themes. Chrome decoded all 94 local image files, checked logo or initials for 484 bundled records, and verified navigation, search, drawers and layout at 320–1920 px. All 49 Node tests passed. Python was outside this asset-only change. |
| T72 | DONE | Restored the compact four-column Offers grid and right-side drawer with hidden, usable scrollbars. Bundled 87 official raster files for 85 brands and products, with 36×36 px tiles and initials where artwork is unavailable. Chrome verified 320–1920 px in both themes, global search, partner pairs and a blocked-image fallback. All 48 Node and 65 Python tests passed. |
| T71 | DONE | Matched the card and detail layouts to the supplied references and unified displayed dates. Local Chrome verified both themes at 320–1440 px, all 16 bundled offer detail links, countdown rollover, narrow scrolling, bookmarks, share fallback, history and My Hub date entry. Sampled detail views passed axe. All 47 Node and 65 Python tests passed. |
| T69 | DONE | Normalized logo size, partner spacing and product identity. All 46 Node tests passed. Verified eight logo-bearing routes at 320, 390 and 1440 px in light and dark Chrome, including fallback on blocked asset requests. |
| T67 | DONE | Released in `fecf9fb`. Hosted run `47261139505` published `140d627` with 16 verified offers, six active, and 208 News records. Vercel endpoints matched GitHub. Verified 65 Python tests, 46 Node tests, Actionlint and desktop/mobile Chrome. [Audit](AUDIT.md) |
| T68 | BLOCKED | Hourly continuity depends on GitHub delivering consecutive scheduled events. The last observed scheduled gaps were roughly 22–25 hours. Keep the two existing cron slots and compare future scan timestamps. |
| T64 | DONE | Local official scan produced 11 verified offers, including one automatic registration, with 39 successful checks, three failures and zero alerts. 64 Python tests, 44 Node tests, Actionlint and desktop/mobile Chrome passed. [Audit](AUDIT.md) |
| T65 | DONE | The prior release snapshot reached GitHub and Vercel. T67 recorded and corrected its freshness limitations. Live Discord delivery remains untested. |
| T66 | DONE | Shared drawer ×, backdrop dismissal and keyboard scrolling verified in Chrome at 320–1440 px. Bundled authentic marks cover 61 of 66 Models, 22 of 25 APIs and 39 of 58 Tools. Verified light/dark badge contrast, drawer accessibility, and all 44 Node tests. [Asset provenance](public/assets/logos/README.md) |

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
| T14 | DONE | Dashboard leads with daily discovery, keyboard search spans the catalogs, and Settings holds monitoring detail. Verified desktop, mobile, cached errors and offer states. |
| T15 | DONE | Offers has a default grid, compact lifecycle filters, keyboard-operable dropdowns, shareable details, recorded history and filtered JSON export. |

## Phase 2 — Daily discovery (P0)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T20 | DONE | Bounded official feeds from OpenAI, Google and GitHub publish dated, deduplicated headlines. News filters by source, category and date and keeps valid data on source failure. T60 adds the release calendar. |
| T25 | DONE | News groups a live-backed feed from 23 official sources by date. It includes featured updates, provider follows, local reading state, sharing and reviewed calendar notices. |
| T21 | DONE | Sourced tools catalog with category, access, platform and search filters, details, an open-source alternative and local saving. |
| T23 | DONE | Tools has 58 official-source listings, category search and filters, responsive layouts, comparison, local collections and shareable details. |
| T22 | DONE | Sourced API catalog with provider and model links, published free limits and billing conditions, account-specific unknowns, setup commands and stale states. |
| T24 | DONE | APIs has 25 sourced entries, comparison, local cost estimates, My Hub bookmarks, shareable setup, scoped history and an OpenRouter metadata collector. |

## Phase 3 — Model intelligence (P1)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T30 | DONE | Model catalog records variants, modalities, context, licensing and hosted pricing. Compare two to four models and show benchmarks only when evaluator and protocol match. |
| T32 | DONE | Models has 66 sourced variants, a table-first explorer, comparison export, exact API links and scheduled OpenRouter availability metadata. Hosted verification is pending publication. |
| T31 | DONE | All three Llama models display a bundled monochrome family symbol in cards, details and comparisons. Chrome verified light/dark rendering, responsive layout and the neutral fallback. |

## Phase 4 — Developer hub (P1)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T40 | DONE | Developer catalog includes editor and CLI setup, student resources, an original prompt and a reusable skill example, with provenance and copy/Markdown download. |
| T41 | DONE | Developer has seven tabs, 44 sourced or authored resources, agent comparison, OS guides, My Hub bookmarks and reusable Markdown and ZIP downloads. |

## Phase 5 — My Hub (P1/P2)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T50 | DONE | My Hub combines watches and bookmarks, subscriptions with currency-separated totals, in-page renewal reminders, all-day calendar files, and validated local backup and clear controls. |
| T51 | DONE | My Hub includes Overview, followed-provider updates, bookmark collections and notes, recorded payments and budgets, trial and renewal dates, a keyboard calendar, and backward-compatible private storage. |

## Phase 6 — Monitoring enrichment (P2)

| ID | Status | Task / acceptance criteria |
| --- | --- | --- |
| T60 | DONE | Bounded scan and term-change history, measured collection time for new scans, GitHub and Cloudflare incident reports, and an official-source calendar for releases, reviewed offers and conferences. The seed contains one published scan and the two observed status responses. |
| T61 | DONE | Stable claims precede a single automatic webhook attempt. The workflow records safe outcomes and keeps Discord HTTP acceptance distinct from confirmed delivery. Local tests cover failure, duplicate receipts and Git publication. |
| T62 | DONE | Settings & Monitoring Center with grouped navigation, local preferences and workspace controls, source drawers, sortable analytics, read-only automation and separate service and delivery views. Preserved legacy links and the workspace schema. |
| T63 | DONE | Cross-module audit and fixes for accessibility, exact record navigation, freshness labels, schema validation, duplicated controls and obsolete CSS. Hosted cadence remains an external follow-up. |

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
| 2026-12-03 | T31 | DONE | `public/js/brand.mjs`, `public/app.js`, catalog and comparison renderers, and `public/assets/logos/`. All 12 Node tests, JS syntax and Git whitespace checks passed. Local Chrome at 320, 390 and 1440px verified all three models, details, comparison, search, theme, focus restoration, the GitHub Copilot mark and fallback on a missing asset. Backend tests were outside this frontend change. |
| 2026-12-03 | T14 | DONE | `public/js/dashboard.mjs`, `public/js/command.mjs`, shared catalog and monitoring modules, `public/dashboard.css`, and design and product docs. All 14 Node tests, JS syntax and Git whitespace checks passed. Chrome verified ten widths from 320 to 1440px, light/dark rendering, search and focus, bookmarks, failed refresh recovery, Settings and legacy routing. Isolated fixtures covered active and ended offers and recorded changes. Backend tests and deployment were outside the local frontend verification. |
| 2026-12-03 | T15 | DONE | `public/js/offers.mjs`, `public/offers.css`, offer route integration, history renderer and tests. All 17 Node tests, JS syntax and Git whitespace checks passed. Local Chrome verified 320–1440px, light/dark, filters and keyboard controls, layout persistence, bookmarks, drawer and History, share-link fallback and deep links, filtered JSON and snapshot recovery. The real checkout snapshot is empty. Populated scenarios used in-memory fixtures. Native clipboard copy, Python tests and deployment were outside verified coverage. |
| 2026-12-03 | T23 | DONE | `public/data/tools.json`, `public/js/tools.mjs`, `public/tools.css`, shared filter controls, icon assets and tests. All 20 Node tests, JS syntax and Git whitespace checks passed. Chrome passed Tools at 320–1440px and Dashboard/Offers regressions. Related offer navigation used an isolated fixture. Native clipboard copy, backend tests and deployment were outside verified coverage. |
| 2026-12-03 | T24 | DONE | `public/data/apis.json`, `public/js/apis.mjs`, `public/apis.css`, My Hub migration, monitoring history and tests. All 24 Node and 53 Python tests passed. Chrome verified APIs at 320–1440px and passed Tools, My Hub and Dashboard regressions. The live unauthenticated metadata GET parsed 10 free variants without writing state. Clipboard outcomes and API history in Chrome used fixtures. Hosted workflow verification and deployment remain pending. |
| 2026-12-03 | T32 | DONE | `public/js/models.mjs`, `public/models.css`, model and API catalogs, comparison, monitoring and tests. All 27 Node and 54 Python tests passed. Chrome verified Models and APIs at 320–1440px, exact linked variants, keyboard filters, benchmark comparison and JSON export, My Hub, News, shared details, and recovery. History, clipboard fallback and availability rendering used isolated browser fixtures. A read-only OpenRouter probe returned 10 routing IDs with documented context. Hosted verification remains pending. |
| 2026-12-03 | T25 | DONE | Collected 205 updates from 23 healthy official sources. All 29 Node and 56 Python tests passed, and local Chrome checked News at 320–1440px, calendar, sharing, following, My Hub and error recovery. Hosted verification remains pending. |
| 2026-12-03 | T41 | DONE | `public/js/developer.mjs`, `public/data/developer.json`, `public/developer.css`, starter downloads and tests. Chrome at 320–1440px verified all seven tabs, keyboard filters, comparison, copy and fallback, OS-specific commands, nine downloads, My Hub, share links and recovery. All 31 Node tests passed. Both archives were inspected and the bundled Python CLI and unit test ran. Hosted verification remains pending. |
| 2026-12-03 | T51 | DONE | `public/js/hub*.mjs`, `public/hub.css`, navigation and state tests. All 35 Node tests passed. Local Chrome at 320–1440px checked migration, watchlist, bookmark collections and notes, plan/payment/budget/reminder CRUD, archive and restore, keyboard controls, two-tab saves, ICS deduplication and JSON recovery. Scanner and deployment checks were outside this local workspace change. |
| 2026-12-03 | T62 | DONE | `public/js/settings*.mjs`, `public/settings.css`, shared preferences, routing, workspace and monitoring modules, vetted logos and the source registry. Passed 39 Node and 57 Python tests, Actionlint, JavaScript syntax, Git whitespace and local Chrome at 320–1440px. Chrome checked persistence, responsive navigation, focus, backup recovery, recorded and empty outcomes, stale/failure handling, and the other app routes. Grok and Cursor pricing replacements passed read-only extraction. Production snapshots and deployment configuration were preserved. |
| 2026-12-03 | T63 | DONE | Audited all nine modules and corrected shared routes, search ranking, drawer labels and focus, News fallback and unread labels, offer freshness, record IDs, icons and legacy styles. Passed 42 Node tests, 57 Python tests, Actionlint, syntax and Git whitespace checks, both starter archive checks and the CLI starter test. Chrome and axe passed the sampled views and open controls at 320–1440px, and emulated touch verified native scrolling and the Settings menu. Public workflow inspection was read-only. |

# CHANGELOG.md — AI Offers Monitoring / AI Hub

> Record meaningful, actual changes to the project. Keep newest entries first. Use an Unreleased section until a real release/version is approved; a code change, successful local test and deployed release are distinct states. Dates use YYYY-MM-DD (IST).

## [Unreleased]

### Changed — 2026-12-04

- T79 uses the owner-supplied logo PNGs for Adobe Express, Firefly, Anthropic, Claude, Microsoft and Cloudflare across the shared renderer. Claude Code uses the Claude mark. All 57 Node tests and the 118-asset Chrome audit passed.

- T78 replaces 46 initials-only slots with locally drawn PNG pictograms, keeps permitted original logos first, and uses an illustration if an official image fails to load. All 56 Node tests passed, and Chrome verified 112 local images across both themes and all nine modules.

- T77 audits logo rendering across the site and standardizes provider, model-family and offer-partner resolution. Bundles LightRAG, SadTalker and Playwright logos plus the current llama.cpp light and dark variants. The Airtel offer’s second tile now identifies Adobe Express specifically. All 100 bundled logo files decoded in Chrome and all 55 Node tests passed. Adobe Express artwork remains subject to Adobe authorization. [Logo sources and licenses](public/assets/logos/README.md)

- T76 separates Offers scan attempt, offer verification and publication times. Discover shows verified current and upcoming terms, Needs Recheck retains uncertain availability, and History includes expired records. Summary counts update with the search and filters, and bookmarks use the same results state. The collector uses a shared request budget and defers blocked sources, and the publisher keeps the offer snapshot moving when an optional collector times out. The hosted workflow verified all 16 records and published matching GitHub and Vercel snapshots. [Hosted run](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/runs/47356229079)

- T75 replaces the global navbar with a persistent collapsible sidebar and mobile navigation drawer. The shared content header carries the date, search, refresh and theme controls. News shows a lead story beside stacked highlights and uses separate date-grouped feed cards with IST timestamps. The supplied original logo is bundled with smaller assets for navigation, the footer and favicons. Chrome tested all nine routes in both themes at 320–1920 px. All 50 Node and 65 Python tests passed.

- T74 adds Aider’s original project wordmark as a bundled PNG. Verified Tools and Developer details and global search in desktop light and mobile dark Chrome. All 49 Node tests passed.

- T73 adds official raster artwork for AnythingLLM, Idiap, Midjourney, MinerU, Silero and Wan. Windsurf now uses its official light and dark symbols alongside Devin's publisher mark. Local Chrome decoded all 94 logo files and checked all 484 bundled catalog and source records. All 49 Node tests passed.

- T72 restores the compact four-column Offers grid and right-side details drawer while keeping the redesigned cards and detail sections. Scrollbars are hidden on Offers with keyboard, pointer and touch scrolling retained. A shared registry uses locally bundled official PNG/WebP marks, side-by-side partner tiles and an initials fallback. Chrome checked 87 image files, both themes at 320–1920 px, global search and drawer accessibility. The 48 Node and 65 Python tests passed.

- T71 redesigns Offers cards with aligned footer actions and groups offer details into five sections with collapsible change history. The details panel uses one scroll area with two columns on desktop and one on narrow screens. Displayed dates use DD/MM/YYYY and manual date entry in My Hub accepts that format. Verified all 16 bundled offer links, countdown rollover, bookmarks, share fallback and history locally in Chrome at 320–1440 px across both themes. Sampled panels passed axe. All 47 Node and 65 Python tests passed.

- T69 enlarges padded logo artwork, gives paired logos more room, and uses product-specific marks for Llama and Gemini news across the existing views. Checked eight routes in light and dark Chrome at 320, 390 and 1440 px, including a blocked logo fallback. All 46 Node tests passed.
- T67 separates offer verification from lifecycle, shows scan attempt and success times, and revalidates published snapshots without rolling back to older data. Access filters separate purchase-linked benefits, payment-required trials, no-purchase benefits and discounts.
- Added official Amazon, Jio, Canva campaign and Xiaomi coverage with independent checks for partner terms. The collector reads public accordion and inline terms, retries transient connection failures with bounded backoff and respects provider retry delays. The live isolated run verified 16 records, including six active offers, and collected 208 news records.
- The scan workflow now runs on collection changes with Discord disabled and checks the latest branch tip before a backup scan. Vercel applies revalidation to the published News, monitoring and delivery endpoints. Production sent no unsupported Permissions-Policy directives in the observed responses.
- Released T67 as `fecf9fb`. The push-triggered hosted scan published `140d627` with 16 verified offers, six active offers, 64 of 67 sources reached and 208 News records. The 65 Python tests, 46 Node tests and local Actionlint passed. Vercel endpoints matched the published GitHub files, and desktop and mobile Chrome verified the deployed site. Scheduled hourly continuity remains unverified. [Hosted run](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/runs/47261139505)
- T66 adds a labeled × and backdrop dismissal to shared details drawers, with keyboard-scrollable content and setup examples. Bundled provider and model marks now reach more catalog records. Access badges and official drawer links use restrained semantic color in both themes.
- Verified 44 Node tests, Chrome at 320–1440 px, and axe on the API drawer at 390 and 1440 px. Checked logo loading across Models, APIs, Tools, Developer and News. Changes are local.
- T64 adds official offer discovery, deterministic provider adapters, a review queue, India and global eligibility, separate claim and benefit deadlines, and per-record evidence and verification. Replaced retired sources and kept unavailable sources visible in coverage.
- Added guarded backup scheduling, last-valid Git recovery, normalized alert deduplication and historical import suppression. The Offers grid, list, filters, bookmarks, drawers and history now use verified snapshots.
- Live local collection produced 11 verified offers from 39 successful checks, with three source failures, five candidates and zero pending alerts. 64 Python and 44 Node tests, Actionlint, JavaScript syntax, Git whitespace and Chrome at 320–1440px passed. Hosted publication awaits approval. [Audit](AUDIT.md)

### Changed — 2026-12-03

- T63 audits the nine redesigns together. Exact titles rank ahead of release-note prefixes, and Dashboard, search and My Hub use canonical record links. Shared icon buttons and bundled marks replace duplicated implementations. Drawers have unique titles and preserve focus when it has already moved to another control. Removed unused Sources styles and a redundant Dashboard catalog request.
- T63 fixes News unread semantics and labels bundled fallback data after a hosted failure. Offers shows when a scan is unavailable and carries snapshot age into its detail drawer. Catalog and offer validators enforce canonical IDs and reject duplicates.
- Verified 42 Node tests, 57 Python tests, Actionlint, Chrome and axe across four viewport widths, drawer interactions, emulated touch, source and catalog integrity, and both Developer starter archives. The audit changes are local.
- T62 redesigns Settings with grouped desktop navigation, a mobile disclosure, browser-local preferences, workspace data controls, filterable source drawers, measured trends and sortable provider analytics. Automation, official service incidents and Discord attempt records have separate views. Existing Settings and My Hub backup URLs remain compatible.
- Snapshot fallback now validates the bundled and last-loaded copies before selecting newer valid data. Bundled permitted monochrome marks for more providers. Replaced the redirected Grok and Cursor pricing URLs with validated official pages. Retired the broken Jio landing page and retained the verified Jio terms source.
- Verified 39 Node tests, 57 Python tests, Actionlint, JavaScript syntax and local Chrome at 320–1440px. Hosted evidence confirmed the earlier release's first scheduled run. The Settings changes are local.
- T51 redesigns My Hub around a private overview, followed-provider updates, bookmark organization, payments and budgets, plan archives and a keyboard calendar. Legacy data migrates to schema 2. Workspace settings validates local JSON backups and confirms replace and clear. Verified 35 Node tests, Chrome from 320–1440px, two-tab saves and calendar and backup file flows.
- T41 adds the seven-tab Developer Hub, with 44 resources, coding-agent comparisons, OS-specific guides, prompt and skill copying, bookmarks and shareable details. Ships seven reusable Markdown templates and two dependency-free starter ZIPs. Verified 31 Node tests, local Chrome at 320–1440px, all nine downloads and the bundled Python CLI test.
- T25 expands News to 23 official feeds and endpoints, with featured updates, an IST date-grouped timeline, keyboard filters, read status, sharing, My Hub and reviewed calendar notices. Conditional requests preserve recent verified snapshots on source failures. A live collection yielded 205 records. Local verification passed 29 Node and 56 Python tests and Chrome at 320–1440px.
- T32 expands Models to 66 sourced variants from nine providers and adds the table-first explorer, a grid option, advanced filters, releases and saved views, shareable details, comparison JSON, model history and official setup links. Models connects documented hosted versions with APIs, saved and followed models with My Hub, and official announcements with matching News. The collector can retain the advertised context for exact sampled OpenRouter free routing IDs.
- Verified 27 Node tests, 54 Python tests, JavaScript syntax, Git whitespace and local Chrome at 320–1440px, including APIs regression. History and fallback rendering used browser fixtures. A read-only OpenRouter request returned 10 sampled variants with context. Hosted verification remains pending.
- T24 expands APIs to 25 sourced listings. The new hub shows scoped limits and billing, includes shareable setup and model links, compares up to three providers, estimates selected token costs locally, and saves APIs in My Hub. API history shows reviewed pricing and quota changes. The scheduled monitoring collector can publish a bounded sample of OpenRouter free variants from unauthenticated public metadata.
- Verified 24 Node tests, 53 Python tests, JavaScript syntax, Git whitespace and Chrome at 320–1440px. The live public metadata probe parsed 10 variants, and Chrome used fixtures for publication history and clipboard outcomes. Hosted publication remains pending.
- T23 expands Tools to 58 sourced entries spanning nine categories and adds ranked search, shared filter popovers, grid and list layouts, comparison, local collections and shareable details. Details show evidence and link to matching active reviewed offers when available. The module displays its own review timestamp.
- Twenty Node tests and local Chrome checks passed, including Tools at 320–1440px, My Hub bookmarks, recently visited, keyboard filters, comparison, shared links, offer navigation, refresh recovery and Dashboard/Offers regressions.
- T15 adds clickable lifecycle summaries, primary categories, accessible filter and sort popovers, a default Offers grid and a list toggle. Bookmarks, published price and payment, and expiry are visible on cards. The details drawer uses official claim links and a per-offer timeline. History is a tab, share links use the offer ID, and More options holds filtered JSON export.
- Seventeen Node tests and Chrome checks passed across 320–1440px. The browser pass covered keyboard controls, share links and their selectable fallback, filtered JSON, and loading, data errors and recovery using the real empty snapshot and isolated fixtures.
- T14 redesigns the dashboard around official AI headlines, quick access, documented free API allowances, tools, models by release date, verified offers and saved resources. Adds bundled Lucide icons, compact loading and empty states, and keyboard search across the catalogs. Settings → Analytics now includes provider incident reports, and Settings → Sources holds the scan workflow link.
- Fourteen Node tests and local Chrome checks passed. Browser coverage included ten widths from 320 to 1440px, both themes, keyboard search, bookmarks, offer fixtures, error recovery and legacy navigation.
- T31 shows a bundled, MIT-licensed llama family symbol on all three model cards, details and comparison headers. The shared logo renderer provides light and dark variants and a neutral fallback when the asset fails to load.
- All 12 Node tests, JavaScript syntax and Git whitespace checks passed. Local Chrome verified model icon coverage, search, comparison, focus restoration, the fallback and light/dark rendering at 320, 390 and 1440px.

## Release — 2026-12-02

- Published `e62362d` to GitHub `main` and verified the matching Vercel production assets. Live Chrome checks covered all nine main pages, mobile layout and GitHub-hosted snapshot requests. [Production site](https://ai-offers-monitoring.vercel.app/)
- Hosted scan `46796602738` succeeded and published `6087e8f`. The workflow reported 23 sources reached and 13 errors. Discord steps were skipped because the repository webhook secret is absent. The hourly schedule is active and a post-release scheduled run remains unobserved. [Hosted scan](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/runs/46796602738)

### Verification

- Release preflight validated the upstream scanner snapshot against the current frontend schema and found no overlapping local edits. Reran 50 Python tests, 12 Node tests, JavaScript syntax and Actionlint successfully.

### Added — 2026-12-02

- T60 adds bounded scan, offer and pricing history, official GitHub and Cloudflare incident reports, and a News calendar with documented model release dates, verified offer dates and an official conference schedule. The seed contains one published scan and two provider status reports.
- T61 records up to 100 sanitized Discord webhook outcomes when available. Claims are persisted before sending, and recording outcomes can retry a Git race without resending the webhook. The local snapshot starts empty.
- Verified 50 Python tests, 12 Node tests, JavaScript syntax, Actionlint and Chrome regression checks at 320–1440px. Tests covered concurrent outcome publication and used mocked Discord requests.

### Added — 2026-12-02

- T50 adds the local-only My Hub with watches, bookmarks, subscriptions, renewals, all-day calendar imports and exports, and validated backup and clear controls. Ten Node tests and Chrome local storage, backup and calendar checks passed.

### Added — 2026-12-02

- T30 and T40 add sourced model specifications and benchmark-aware comparisons, plus Developer with official references and original Markdown examples. Six Node tests and Chrome comparison and export checks passed.

### Added — 2026-12-02

- T20–T22 add News, Tools and APIs using versioned data and shared catalog UI. Three official RSS feeds supplied 40 initial headlines. The scanner retains recent valid feed records on failures. Tools and APIs use curated official evidence for access and billing conditions.
- Verified 42 Python tests, 5 Node tests and Chrome catalog interactions and layouts at 320–1440px. The News collector can publish beside the existing offer snapshot without changing its schema.

### Changed — 2026-12-02

- T10–T13 add reusable same-origin UI modules, preserve legacy URLs, group monitoring views in Settings and keep Dashboard focused on the current scan. Offers adds sortable card and table views, a keyboard-accessible terms drawer, saved offers and an expired filter.
- Recorded continuous execution rules in `AGENTS.md`. Verified 39 Python tests, 3 Node route tests and Chrome shell interactions at 320–1440px. Changes are local.

### Fixed — 2026-12-02

- T04 retries a publication race by rescanning from the latest default-branch snapshot. Retries are bounded, and updated scan inputs require a new run. Only the generated snapshot is committed. Discord is gated on the successful push and persisted alert claims.
- Scoped the serialized scan to the default branch, moved write permissions to the scan job, kept the Git token out of the scanner process, and pinned the existing Actions majors to their audited commits.
- All 39 Python tests and Actionlint 1.7.12 passed. Temporary Git repositories exercised actual push rejection and retry. Discord tests used mocks. Public run history contained one scheduled success and one manual success. The updated workflow remains local.

### Fixed — 2026-12-02

- T03 distinguishes loading, empty, invalid, offline and stale snapshots. The browser validates schema 1 fields and retains the last good snapshot for the open page. Offer lifecycle labels update when a saved upcoming offer reaches its start date in IST.
- Sources displays full-provider health and filtered counts, exposes the recorded scan and success timestamps, and retains open disclosures and focus during refresh. The skip link preserves the active route, and all navigation items are visible at mobile widths.
- Removed remote Iconify requests, bundled two documented marks with a neutral fallback, and restricted images to the same origin. All 30 Python tests, dependency checks, JavaScript syntax and Git whitespace checks passed. Chrome passed viewport, keyboard, snapshot and CSP checks with isolated data.

### Fixed — 2026-12-02

- T02 fingerprints normalized offer terms independently of lifecycle and evidence-excerpt edits. Existing alert claims remain deduplicated when their legacy hashes match the current registry or equivalent terms in the saved snapshot.
- Reviewed offers require a stable ID, confirmed India availability, approved HTTPS links, and matching evidence. Dates use strict calendar format with inclusive IST boundaries and retain explicit `Unknown` values. Duplicate reviewed IDs fail before scan results are written. Discovered links remain source records pending human review.
- All 30 Python tests, dependency consistency, JavaScript syntax and Git whitespace checks passed. Browser checks at 390px and 1440px verified that Offers renders and filters the four states in schema 1 snapshots. Source reads and alert queuing used fixtures. Production data and alert delivery were outside this local verification.

### Fixed — 2026-12-02

- T01 rejects blank, blocked, partial and non-HTML responses and reports missing relevant page content. The scanner preserves last valid source metadata and marks previously reviewed offers `Needs recheck` on source failure. Legacy hashes of empty page extracts are excluded from source history. Schema 1 fields are preserved.
- Bounded retries cover selected transient failures. Added official Airtel Postpaid terms and Replit Core documentation to `sources.json`, with their exact hosts on the HTTPS allowlist. A read-only probe confirmed relevant content on both pages. Provider blocks and unapproved redirects remain visible.
- Validation passed 19 Python tests and JS syntax and Git whitespace checks. Production still serves the previously published scanner snapshot. No workflow dispatch, notification, commit, push or deployment was performed.

### Changed — 2026-12-02

- T00 audited the checkout and live baseline, reconciled `MEMORY.md` and `TASKS.md`, and recorded the resume, validation and handoff workflow in `AGENTS.md`. Corrected the design document's instruction filename references.
- Baseline passed 8 Python tests and Chrome smoke checks. Confirmed the deployed grouped Sources assets and one successful scheduled scan. Reference images were absent from the inspected folders. See `MEMORY.md` for observed UI and automation gaps.

### Added — 2026-12-02

- Prepared `MEMORY.md`, `TASKS.md` and this `CHANGELOG.md` as project-specific persistent context, execution queue and change history, aligned with the existing `PROJECT_BLUEPRINT.md`, `AGENT.md` and `Design.md`.
- Recorded known decisions, historical scan observations, pending verification and phase priorities. Initial task is T00 (workspace audit).

### Verification

- Documentation-only preparation; no application code was changed and no application tests were run for this entry.
- Files prepared for the owner to place in the project root. Their installation/commit in the owner's repository is not confirmed.
- No version tag, commit, push or deployment was performed for this documentation change.

## Historical baseline — reported before 2026-12-02

These are conversation-based milestones, not a reconstructed Git release history. Reconcile against actual commits and deployment records during T00.

| Milestone | Known state |
| --- | --- |
| Initial cloud edition | GitHub push, first successful manual scan and Vercel production deployment reported/visible in screenshots. |
| Initial data snapshot | 2026-11-30, 21:55 IST: 34 sources, 28 reached, 6 errors, 0 reviewed offers. Not current health. |
| UI V2 and icon V3 | Frontend patches supplied; deployment of latest logo changes not verified. |
| Grouped provider cards | Sources redesign patch supplied; integration not verified. |
| Product documentation | Blueprint, agent instructions and design specification supplied and shown in owner's workspace. |
| AI Hub expansion | Proposed modular navigation and roadmap documented; not a completed feature release. |

## Maintenance convention

For each meaningful completed change, append an entry under Unreleased (or the applicable approved release), using only categories that apply: Added, Changed, Fixed, Removed, Security. Include task IDs, changed behavior, relevant paths and validation. Record partial/blocked work in TASKS.md; if it changed code or behavior, describe the actual partial change here without implying completion.

Example format (template only; not a real change):

```markdown
### Fixed — YYYY-MM-DD
- [Task ID] <actual behavior changed>; paths: <relevant files>.
- Validation: <command and result; failures/not run with reason>.
- Remaining limitations: <if any>.
```

When a release is explicitly approved and verified, move its actual entries to `## [version] — YYYY-MM-DD`, record the commit/deployment reference if known, and start a new Unreleased section. Never fabricate versions, metrics, commits, test outcomes or deployment status. Keep secrets and sensitive data out of all entries.

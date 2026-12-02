# CHANGELOG.md — AI Offers Monitoring / AI Hub

> Record meaningful, actual changes to the project. Keep newest entries first. Use an Unreleased section until a real release/version is approved; a code change, successful local test and deployed release are distinct states. Dates use YYYY-MM-DD (IST).

## [Unreleased]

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

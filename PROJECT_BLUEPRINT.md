# AI Hub — Project Blueprint

> Product specification, navigation map, feature catalogue and functional behavior for the existing AI Offers Monitoring project.

| Property | Specification |
| --- | --- |
| Working product name | AI Hub (final branding not yet selected) |
| Existing project | AI Offers Monitoring |
| Repository | `DhruvPatel011/AI-Offers-Monitoring` |
| Existing deployment | `https://ai-offers-monitoring.vercel.app/` |
| Audience | India-first; students, developers, vibe coders, creators and general AI users |
| Hosting target | Vercel Hobby + GitHub Actions, within free-tier and personal-use conditions |
| Document status | Proposed master blueprint; not a statement that every feature is implemented |
| Primary goal | Make AI information and practical utilities useful every day, not only when a new offer appears |

---

## 1. Product vision

Build a unified AI discovery, intelligence and utility platform. Users should be able to discover AI tools, find legitimate free premium offers, compare models, find free APIs, follow AI news, monitor pricing and service status, and use practical developer resources from one website.

### 1.1 Product rules

- India-first, but clearly label global and region-restricted information.
- Prioritize genuinely free benefits without confusing free tiers, trials, paid bundles and discounts.
- Prefer official provider documentation, announcements, terms, APIs and authorized partner sources.
- Do not fabricate offers, pricing, quotas, benchmark scores, news, charts or verification statuses.
- Show real functionality only. Hide unfinished modules rather than creating empty placeholder pages.
- Consolidate related features into tabs, cards, expandable panels and detail drawers; avoid a separate navigation page for every small feature.
- Retain a usable free architecture. Features requiring credentials or paid infrastructure are optional and must be clearly identified.
- Website access and scheduled scans must not depend on the user's PC staying on.

### 1.2 Daily-use strategy

| Daily need | Relevant feature | Reason to return |
| --- | --- | --- |
| What changed in AI today? | Dashboard / News | Recent releases, official updates and meaningful changes |
| Which free API can I use? | APIs | Free allowances, rate limits, model support and documentation |
| Which AI is best for my task? | Models / Compare | Comparable capabilities, pricing and evidence-backed benchmarks |
| What tool solves my problem? | Tools | Searchable directory and alternatives |
| How do I build or debug something? | Developer / Prompts | Reusable prompts, skills, coding agents and setup resources |
| Is an AI service down? | Dashboard / Service status | Official outage information |
| Is there a free premium offer? | Offers | New offers, deadlines, claim instructions and eligibility |
| What should I renew or cancel? | My Hub | Personal watchlist and subscription reminders |

---

## 2. Final proposed navigation structure

Use a fixed collapsible left sidebar on desktop, a compact icon rail on tablet and an accessible drawer on mobile. Secondary pages and operational views belong inside their parent modules.

| Main navigation | Route (proposed) | Purpose | Internal sections / tabs |
| --- | --- | --- | --- |
| Dashboard | `/#/dashboard` | Unified daily overview | Today, recent updates, quick access, watchlist summary, service incidents |
| Offers | `/#/offers` | Verified AI promotions | All, Free premium, Trials, Credits, Students & partners, Discounts, Upcoming, Expiring, Expired; History drawer |
| Tools | `/#/tools` | Discover and compare AI products | Directory, Categories, Free & open-source alternatives, Saved tools |
| APIs | `/#/apis` | Find accessible AI APIs | Providers, Free allowances, Models, Rate limits, Setup guides, Pricing changes |
| Models | `/#/models` | Understand and compare AI models | Catalog, Compare, Benchmarks, Pricing, Releases |
| News | `/#/news` | Follow meaningful AI developments | Latest, Model releases, Product updates, Official announcements, Calendar |
| Developer | `/#/developer` | Coding tools and reusable resources | Coding agents, IDE extensions, CLI tools, Prompts, Skills & templates |
| My Hub | `/#/my-hub` | Personal utilities | Overview, Watchlist, Bookmarks, Subscriptions, Calendar, and a link to Privacy & Data |
| Settings | `/#/settings` | Preferences and monitoring operations | Grouped Preferences and System sections, accessed from the utility menu |

**Not separate top-level navigation items:** offer details, offer history, source details, service status, model detail, model comparison, student benefits, release calendar, pricing history, notification history, prompt detail or subscription detail. These are nested sections, tabs, drawers or shareable internal views.

### 2.1 Navigation tree

```text
AI Hub
├── Dashboard
│   ├── Daily briefing
│   ├── Recent verified changes
│   ├── Quick access
│   └── Service status
├── Offers
│   ├── Offer browser + filters
│   ├── Offer details drawer
│   ├── Offer history
│   └── Expired archive
├── Tools
│   ├── Tool directory
│   ├── Categories
│   ├── Free & open-source alternatives
│   └── Tool details
├── APIs
│   ├── API provider catalog
│   ├── Free allowances & rate limits
│   ├── Supported models
│   ├── Official setup guides
│   └── API pricing / quota changes
├── Models
│   ├── Model catalog
│   ├── Model details
│   ├── Comparison & benchmarks
│   └── Pricing & release history
├── News
│   ├── Official updates feed
│   ├── Release announcements
│   └── Calendar
├── Developer
│   ├── Coding agents / IDE / CLI tools
│   ├── Prompt library
│   └── Skills & project templates
├── My Hub (utility menu)
│   ├── Watchlist & bookmarks
│   ├── Subscriptions
│   └── Reminders
└── Settings (utility menu)
    ├── Preferences: General, Appearance, Notifications, Privacy & Data
    ├── System: Sources, Analytics, Automation, Service Status, Alert Delivery
    └── About
```

### 2.2 Global interface

| Element | Function and behavior |
| --- | --- |
| Brand / logo | Return to Dashboard; retain current brand until a new name is approved |
| Main navigation | Show only released modules; highlight active route; support browser back/forward |
| Global search (`Ctrl+K` / `Cmd+K`) | Search published catalogs, group results by module and open the selected record through its stable ID |
| Theme toggle | Light, dark or system theme; persist in browser storage |
| Country preference | India by default; global view optional; never imply unknown regional eligibility is confirmed |
| Watchlist shortcut | Open locally saved items |
| Freshness indicator | Show the recorded scan or publication time and label a stale or fallback snapshot. A starter snapshot without a scan leaves totals unknown. |
| External links | Open official HTTPS destinations safely; display source attribution |
| Common feedback | Accessible loading, no-result, offline/stale and error states, with actionable messages |

---

## 3. Page-by-page functional specification

### 3.1 Dashboard — Daily intelligence

**Purpose:** Provide a useful overview in under one minute. Do not duplicate every module's full interface.

| Section | What it displays | How it works |
| --- | --- | --- |
| Daily briefing | New official updates and offer changes | Aggregate recent published records; sort by timestamp and India relevance; use deterministic summaries unless an optional verified summarizer is configured |
| News summary | Recent official headlines and the published feed's seven-day count | Use recorded publication dates. Label older or cached snapshots and keep reachability metrics under Settings. |
| Free opportunities | Best available free premium offers, credits and relevant student benefits | Filter by active status and confirmed availability; show price, eligibility and expiry where known |
| What's new | New models, APIs, releases and notable changes | Merge published feeds and deduplicate by canonical ID |
| Quick access | Frequently used modules and resources | Link directly to the relevant internal view; no fake controls |
| Watchlist preview | Updates on saved items | Match public data against local IDs; show a useful empty state if none saved |
| Data freshness | Freshness of the published content in each section | Show stale or cached snapshots with their timestamp. Settings → Automation holds workflow links and Settings → Service Status holds incident reports. |

**Primary actions:** Browse reviewed offers, explore tools and APIs, compare models, open official updates, search across catalogs and refresh published data.

### 3.2 Offers — All AI promotions in one module

**Purpose:** Discover and claim legitimate promotions without needing separate offer-related main pages.

#### Sections and controls

| Section | Function | Behavior |
| --- | --- | --- |
| Overview / summary | Active, free, upcoming, expiring and expired counts | Compute from offer status and verified dates; categories may overlap |
| Search & filters | Find offers by platform, plan, category, country, eligibility, payment, status and expiry | Apply filters together; clear filters; preserve URL state where practical |
| Offer browser | Default card grid or compact list | Show provider, title, price, payment, status, eligibility and expiry. Keep free reviewed offers first by default. |
| Offer details | Drawer or internal deep link | Display official evidence, full terms, claim steps, renewal and cancellation information |
| Offer history | History tab and per-offer drawer timeline | Show only recorded field-level changes, with source links and publication timestamps. |
| Expired archive | Filtered view | Retain historical records; do not show expired claims as active |
| Save / export | Bookmark and export filtered offers | Local watchlist; JSON or CSV export with safe escaping |

#### Mandatory offer data

- Provider, partner (if applicable), plan, title, category and canonical offer ID.
- Benefit, amount/value, price and currency (INR only when published or explicitly labeled as an estimate).
- India availability: confirmed, restricted, global with evidence, or unknown.
- New/existing subscriber restrictions, student or telecom eligibility.
- Start and expiry dates, duration, payment requirement, card requirement, auto-renewal price and cancellation conditions.
- Official terms URL, official claim URL, evidence excerpt and last verification timestamp.
- Status, review state, source freshness and meaningful change history.

#### Offer classification

| Type | Meaning |
| --- | --- |
| Free premium | Normally paid premium access provided without extra subscription charge; disclose prerequisites and payment requirements |
| Free trial | Temporary premium access; disclose card requirement and renewal |
| Credits | Free API, generation or usage credits; specify limits and expiration |
| Student benefit | Requires educational eligibility; may overlap with other categories |
| Partner benefit | Requires a qualifying partner subscription or membership; never call it unconditional free access |
| Discount | Reduced paid price |
| Referral | Requires invitation or referral conditions |
| Free tier | Normal recurring free plan, not a promotional offer; primarily catalog under Tools or APIs |

**Lifecycle:** Candidate → Needs review → Reviewed → Active / Upcoming / Ended, with Needs recheck when evidence changes or becomes stale. Review status is independent from source HTTP status. Unknown expiry must stay unknown; do not manufacture countdowns.

**Current limitation:** The existing scanner discovers source changes and validates reviewed records; automatic promotion extraction and safe approval require further backend work. Preserve the review gate until evidence-based automation is implemented and tested.

### 3.3 Tools — AI product discovery

| Section | Function | How it works |
| --- | --- | --- |
| Directory | Browse AI products | Read a curated, versioned catalog with official links and evidence timestamps |
| Categories | Coding, research, writing, image, video, audio, productivity, education and automation | Use multi-category tags; avoid duplicate tool records |
| Filters | Free tier, open source, platform, region, capability, pricing model | Filter confirmed metadata; unknown fields are explicitly labeled |
| Tool cards | Logo, name, description, supported use cases, access type | Show concise factual summaries and official website links |
| Tool details | Features, pricing, limits, platforms, requirements and alternatives | Shareable drawer with source links. Related offers require an active reviewed record and a matching provider and product. |
| Alternatives | Discover free or open-source substitutes | Match use case and capabilities; distinguish open weights, open-source software and free hosted access |
| Saved tools | Personal shortlist | Store canonical tool IDs in browser storage |
| Collections and comparison | Recently added, recently visited, and compare two or three tools | Use catalog dates, local Open Tool history and published facts. |

**Behavior:** Directory entries can be curated manually and refreshed from provider documentation. Avoid unverifiable popularity rankings or subjective scores presented as facts.

### 3.4 APIs — Free API and provider hub

| Section | Function | How it works |
| --- | --- | --- |
| Provider catalog | List official AI API providers | Include official docs, API key page, supported modalities and access conditions |
| Free allowances | Identify genuine free-tier limits or promotional credits | Show unit, period, model-specific limits and last verification; never assume an allowance is universal |
| Rate-limit comparison | RPM, RPD, TPM, TPD, monthly quotas | Display only documented limits; distinguish shared and model-specific limits, account and region restrictions |
| Supported models | Discover which models each provider exposes | Link provider model IDs to model catalog; separate API routing aliases from actual model versions |
| Setup guides | Get started with official APIs | Copy minimal safe code examples with placeholder keys, official endpoint and docs |
| Pricing / quota history | Track meaningful changes | Compare normalized snapshots only after historical storage exists |
| Provider details | Billing requirements, auth, region, official pricing, usage limits | Show documentation and account-specific caveats |
| Compare and estimate | Compare up to three providers and estimate token costs for documented USD model rates | Use published fields and local arithmetic. Link each calculator rate to evidence. |
| Public model metadata | Collect a bounded sample of OpenRouter free variants | Use the existing scheduled monitoring job and an unauthenticated GET. Retain the last valid sample after a failed check. |

**Security:** Never request or expose provider API keys on the public dashboard. The first release is an information hub, not a proxy, API router or quota monitor. Live account quota tracking would require authorized integrations and secure server-side credential storage. Optional playground is deferred and must never leak user keys or use paid models silently.

### 3.5 Models — Catalog, comparisons and benchmarks

| Section | Function | How it works |
| --- | --- | --- |
| Model catalog | Browse current and historical model versions | Stable IDs, provider, release date, lifecycle, modality and source |
| Model details | Context window, output limit, capabilities, license and official pricing | Display model-specific verified facts; clearly label preview/deprecated versions |
| Compare | Side-by-side comparison of selected models | Select two to four; use consistent units; highlight differences without claiming a universal winner |
| Benchmarks | Evidence-backed performance measurements | Record benchmark name, version, score, evaluator, test conditions and date; compare only compatible results |
| Pricing | Input/output/cache prices and free access | Preserve currency, units and conditions; distinguish API pricing from subscription pricing |
| Release history | New models and lifecycle changes | Link official release notes and dated history; route major announcements to News |

**Current implementation:** Models defaults to a responsive table with ranked search, quick categories, advanced filters and a grid option. Comparisons export the selected specifications and compatible benchmarks as JSON. Model details link to exact reviewed API entries, official announcements and matching News coverage when available. Saves and follows use My Hub. The existing collector adds context from OpenRouter's public listing for sampled free routing IDs and tracks published edits to curated pricing, lifecycle and context. Catalog specifications and release dates are reviewed separately.

**Behavior:** Use factual comparison, not a fabricated intelligence score. A recommendation may be rule-based (e.g., filter by free API + vision + context needs) and must explain why a model matches.

### 3.6 News — Official AI updates and calendar

| Section | Function | How it works |
| --- | --- | --- |
| Latest feed | Official announcements and product news | Ingest permitted RSS, APIs or public official announcement pages; keep title, source URL and published date |
| Categories | Releases, features, pricing, API updates, security and offers | Tag based on explicit evidence; filter by provider and time range |
| Update details | Concise summary and source | Use original brief summaries or permitted excerpts, not copied articles; link full article |
| Release calendar | Confirmed upcoming releases, events and offer deadlines | Display only confirmed dates; explicitly label tentative / unknown when applicable |
| Saved updates | Bookmark useful announcements | Store public record IDs locally |

**Behavior:** Deduplicate syndication and URL variants; separate original publication date, last updated date and discovery date. No invented release calendar entries or speculative launches labeled as confirmed.

**Current implementation:** The feed combines first-party RSS, Atom and stable GitHub releases. Featured updates use explicit topics, recency and distinct providers. A short source excerpt is shown as such. Reviewed dated notices can add confirmed events and exact resource links. Read state is browser-local. Provider follows and article bookmarks appear in My Hub.

### 3.7 Developer — Coding productivity resources

| Section | Function | How it works |
| --- | --- | --- |
| Coding agents | Discover coding assistants, terminal agents and IDE tools | Cards with official links, supported platforms, documented model/provider support and cost conditions |
| IDE extensions / CLI | Compare editor integrations and command-line tools | Filter by VS Code, terminal, operating system and free access; show official setup steps |
| Prompt library | Ready-to-use prompts for coding, debugging, audit, UI, refactor, testing and security | Search categories; preview and copy prompts; version entries; never auto-run commands |
| Skills & templates | Reusable `SKILL.md`, `AGENTS.md`, architecture, project initialization and review templates | Download plain Markdown or ZIP; group by purpose; include instructions and version |
| Student/developer resources | Educational packs and relevant tools | Link to Offers for promotions and Tools for ordinary free resources; no duplicate content |

**Behavior:** Build on curated versioned content. Clearly distinguish instructions that require paid services or a local install. Copy buttons and downloads must work, not merely resemble controls.

**Current implementation:** Overview, Coding Agents, Prompt Library, Agent Skills, Templates, Setup Guides and Student Benefits share a searchable catalog with access and compatibility filters. Compare two to three coding agents. Skills and OS guides show upstream documentation and copyable commands. My Hub stores bookmarks and opens exact resource links. Seven reusable Markdown files and two dependency-free starter ZIPs ship with the static site.

### 3.8 My Hub — Local personal workspace

| Section | Function | How it works |
| --- | --- | --- |
| Watchlist | Follow selected providers, tools, APIs and models | Persist canonical IDs and preferences locally; show matching changes from public feeds |
| Bookmarks | Save offers, articles and prompts | Local storage; support remove, filter and export/import |
| Subscriptions | Track personal plan, cost, billing cycle and renewal date | User-entered records, stored on this device; compute totals in compatible currencies |
| Reminders | Show upcoming trials and renewal dates | In-app reminders when website is opened; optional calendar `.ics` export for external reminders |
| Data controls | Backup and erase personal data | Export/import validated local data; explicit confirmation before clearing |

**Current implementation:** My Hub starts on Overview. Workspace schema 2 accepts prior schema 1 backups and legacy bookmark IDs. Saved resources share their stable IDs with the discovery modules. Collections and notes stay local. Manually recorded payments drive monthly spending and budgets per currency. Plans power a separate monthly/yearly estimate. The calendar combines personal all-day reminders, trial ends and calculated renewal dates. ICS export contains upcoming dates, and imported supported events are deduplicated.

**Boundary:** No account login, cross-device sync, reliable background browser notifications or cloud storage promised in the initial free static implementation. Do not store payment card details or secrets. A closed browser cannot reliably deliver local reminders; use calendar export or an explicitly configured later notification service.

### 3.9 Settings — Monitoring and preferences

| Section | Contents | How it works |
| --- | --- | --- |
| General | Default view, regional format and time zone | Browser-local preferences. Explicit page links and offer eligibility dates retain their meaning. |
| Appearance | Theme previews, density, reduced motion | Browser-local appearance settings with keyboard controls. |
| Notifications | Upcoming reminders and followed-provider updates | Personal in-app activity uses local workspace state and published data. |
| Privacy & Data | Inspect, back up, restore and clear My Hub data | Existing local workspace schema, legacy backup validation and confirmation for destructive actions. |
| Sources | Provider cards, search, status filter and source drawers | Show actual check counts, official URLs, modes, timestamps and errors. |
| Analytics | Reachability trends, provider sorting, error breakdown, pricing changes and scan history | Use recorded measurements and display freshness. |
| Automation | Schedule, workflow, verification rules and deduplication | Link to GitHub Actions and Vercel. A public refresh only reloads published data. |
| Service Status | Incidents and status-feed checks | Show actual provider reports with stale and failure states. |
| Alert Delivery | Discord attempt outcomes and authenticated setup links | Display published safe metadata and describe what an empty delivery log means. |
| About | Project and methodology links | Display the existing project identity. |

**Public vs admin:** Public Settings may change local preferences only. Source registry, schedule, verification rules and webhook configuration remain controlled through GitHub or an authenticated admin system if built later. No public button may change repository secrets or dispatch privileged workflows. A link to GitHub Actions is acceptable for an authorized owner.

---

## 4. Shared functionality and design system

### 4.1 Functional component inventory

| Component | Reused in | Behavior |
| --- | --- | --- |
| App shell / navigation | All pages | Responsive nav, keyboard access, active state, route restoration |
| Provider logo | All relevant modules | Authentic monochrome logo where permitted and available; accessible neutral icon fallback, not misleading initials |
| Search / filters / sort | Catalogs | Combine criteria, keyboard support, clear action, real result count |
| Card / table / detail drawer | Catalogs | Shared visual language; safe text rendering; drawer closes with Escape and restores focus |
| Evidence and freshness label | Data records | Distinguish verified fact, unknown, stale, candidate and expired |
| Date and pricing formatter | Offers, APIs, Models, My Hub | IST display with stored UTC timestamps; date-only expiry rules; currency and unit preservation |
| Empty / error / stale state | All data views | No fake data, retry where possible, preserve last valid snapshot |
| Bookmark / copy / export | Relevant views | Real functionality, feedback and safe local persistence |
| Chart / metric | Dashboard, Settings | Render only measured data; accessible labels and text equivalents |

### 4.2 Visual rules

- Follow the supplied FreeLLMAPI-style reference: white/light gray surfaces, black typography, subtle thin borders, rounded cards, consistent whitespace and restrained accent colors.
- Dark theme mirrors the same hierarchy; logos become white where appropriate.
- Use black-and-white brand logos and consistent outline SVG icons; semantic green/red/amber reserved for genuine status indicators.
- Provider cards: three columns desktop, two tablet, one mobile; expandable official source details.
- Offer browser: compact cards or table, detail drawer instead of redundant navigation; wide tables scroll horizontally on small screens.
- Avoid heavy gradients, decorative illustrations, large empty hero sections, excessive badges and duplicated headings.
- Prefer locally bundled, permitted logo/icon assets; document licenses and brand usage. No dependency on an unreliable icon CDN for essential content.
- Support keyboard navigation, visible focus, reduced motion, meaningful accessible names and appropriate color contrast.

---

## 5. Architecture and automation

### 5.1 Proposed free-first architecture

```text
Official provider sources / authorized partner sources
                       |
      Scheduled GitHub Actions (independent of PC)
                       |
       Fetch -> normalize -> validate -> compare
                       |
       Evidence + review policy + deduplication
                       |
     Versioned public JSON snapshots / bounded history
                  /                       \
    Static Vercel frontend        Optional Discord delivery
               |
       Browser-local My Hub data
```

Keep the existing scanner and Vercel deployment working while introducing modular collectors. Use static frontend modules initially; do not require a framework migration solely for appearance. The existing Python scanner can be extended with module-specific collectors and shared validation. GitHub Actions should publish sanitized public data atomically and retain previous valid data on failures.

### 5.2 Suggested repository layout (target, not mandatory migration)

```text
AI-Offers-Monitoring/
├── .github/workflows/
│   ├── scan.yml                  # Existing scan workflow; extend safely
│   └── validate.yml              # Optional tests for project changes
├── public/
│   ├── index.html
│   ├── style.css
│   ├── app.js                    # App shell / router
│   ├── config.json               # Public configuration only
│   ├── data.json                 # Existing scanner output compatibility
│   ├── assets/icons/
│   ├── js/
│   │   ├── core/                 # Fetching, formatting, state, storage
│   │   ├── components/           # Shared reusable UI
│   │   └── pages/                # Only implemented modules
│   └── data/                    # New module datasets when implemented
├── scanner.py                    # Existing scanner entry point
├── source_reader.py              # Existing source-reading logic
├── sources.json                 # Approved source registry
├── offers.json                  # Existing reviewed offer registry
├── collectors/                  # New module collectors as needed
├── tests/
├── requirements.txt
├── vercel.json
├── README.md
└── PROJECT_BLUEPRINT.md
```

### 5.3 Data contracts

| Dataset | Key data |
| --- | --- |
| Sources / health | Canonical source ID, provider, URL, source type, scan time, last success, error, content fingerprint, last meaningful change |
| Offers | Offer ID, normalized terms, region, category, status, evidence, last verified, change history |
| Tools | Tool ID, provider, categories, capabilities, access, platforms, official links, evidence |
| APIs | Provider/API ID, endpoint/docs, model IDs, pricing, quotas, eligibility, billing conditions, evidence |
| Models | Model ID/version, provider, lifecycle, modalities, context/output limits, pricing, evidence-backed benchmarks |
| News / calendar | Canonical item ID, provider, title, dates, category, summary and source URL |
| Developer resources | Resource ID, category, title, content or official link, version, requirements |
| Scan history | Run ID, start/end time, outcome, source counts, duration, recorded changes; bounded retention |
| Alert events | Event ID, record ID/version, event type, attempt outcome and timestamp; no secrets |
| Personal data | Local watchlist IDs, bookmarks, user-entered subscriptions and preferences; never published to public JSON |

All public datasets should have a schema version, publication timestamp and explicit missing-field semantics. New files may be added incrementally; existing `public/data.json` consumers must continue to work until a tested migration is complete.

### 5.4 Scan and verification workflow

1. Read approved source registry; choose collectors due for execution.
2. Fetch official sources using timeouts, bounded retries, valid HTTPS and approved redirects; respect source terms and rate limits. Do not circumvent blocked access.
3. Reject empty, invalid or blocked content; distinguish network, parsing and evidence errors.
4. Normalize dates, currencies, offer categories, canonical URLs, provider IDs and content fields.
5. Extract candidate facts with traceable evidence; require source support for region, benefit, price and eligibility. Unknown or conflicting facts stay unknown or go to review.
6. Compare with previous valid records. Use a stable record identity plus normalized meaningful-field fingerprint; ignore scan timestamps and irrelevant page changes.
7. Update state, retain last valid data with stale/recheck indicators, and append real history when terms change.
8. Validate schema and tests before publishing public snapshots. Avoid concurrent write conflicts and unintended overwrites.
9. Queue only new or meaningful eligible events; send configured alerts with official links and recorded delivery outcome. Use stable event IDs and bounded retry behavior; do not promise exactly-once delivery across external failures.
10. Display updated data on Vercel when refreshed; do not describe a frontend refresh as a new backend scan.

### 5.5 Proposed refresh cadence

| Data | Target cadence | Notes |
| --- | --- | --- |
| Offers and partner pages | Hourly, using existing workflow | Keep existing schedule unless measured cost/reliability requires changes |
| Official news and releases | Every few hours | Can be batched within the scanner |
| Service status | Hourly initially | Show official status link for live details; not real-time monitoring |
| API pricing / quotas and model catalog | Daily or when official change detected | Respect rate limits and source conditions |
| Tools catalog | Daily / weekly refresh, curated additions | Avoid scraping all pages every hour |
| Prompts / skills | On reviewed repository changes | No repeated scans needed |
| Personal reminders | On website visit or via exported calendar | No background cloud guarantee |

Scheduled execution is best effort: GitHub Actions may be delayed, disabled or limited; public/static hosting is not guaranteed 100% uptime. Avoid redundant deploys and cap JSON/history growth. Free hosting and runner use are subject to provider conditions; never silently enable paid resources.

---

## 6. Implementation roadmap and priority

| Phase | Priority | Scope | Definition of done |
| --- | --- | --- | --- |
| 0. Stabilize existing project | P0 | Audit current UI/scanner, source failures, stale handling, logo deployment, data validation and deduplication | Existing offer monitoring works reliably; errors are visible and meaningful |
| 1. Consolidate shell | P0 | Dashboard, unified Offers, Settings with Sources/Analytics/Alerts tabs | Redundant top-level pages removed safely; old routes redirect; no lost functionality |
| 2. Daily discovery | P0 | News, Tools directory, API catalog | Searchable real data, official links, source timestamps, categories and empty/error states |
| 3. Model intelligence | P1 | Model catalog, comparison, pricing and documented benchmarks | Comparable verified fields; no fake benchmark scores |
| 4. Developer hub | P1 | Coding agents, prompts, skills/templates and setup guides | Copy/download works, official links and resource licenses documented |
| 5. Personal workspace | P1/P2 | Local watchlist, bookmarks, subscription tracker, calendar export | Validated local storage, no secrets, import/export and accurate renewal calculation |
| 6. Monitoring enrichment | P2 | Actual history, pricing changes, release calendar, service status, alert delivery | Historical charts based on recorded snapshots; stable event IDs and safe notifications |
| 7. Optional advanced services | Deferred | Authenticated sync, personalized cloud alerts, BYOK playground, live account quotas | Separate approval, security design and free-tier feasibility assessment before implementation |

**Release policy:** Build one module at a time. Show its navigation item only after functional acceptance tests pass. Preserve the deployed site during migrations.

---

## 7. Quality, security and acceptance criteria

- All published records have traceable official evidence or are explicitly marked as curated/unverified where appropriate; unreviewed candidates never appear as verified offers.
- Search, filters, sorting, bookmark, theme, drawer, navigation and export behavior work on desktop and mobile, including keyboard use.
- Duplicate source URLs and offer/model/news identities are normalized; real changes create history, unchanged scans do not create repeated alerts.
- Date comparisons use explicit time zone semantics; upcoming, active, expired, stale and unknown states remain distinct.
- Source failures retain last-known valid information with stale labels; no misleading operational status after an invalid extraction.
- No user-controlled HTML injection; sanitize any rendered Markdown; validate links; enforce an appropriate Content Security Policy; never embed secrets in public assets, Git history or logs.
- GitHub Actions permissions follow least privilege; only trusted workflows write data. Notification secrets remain server-side in repository secrets.
- Automated tests cover parsing, schema, deduplication, expiry, source failure, filter logic, safe rendering and notification queue behavior. Browser smoke tests cover all released pages.
- Historical analytics are enabled only when historical data is actually collected. No fake success rate, live count, uptime or latency.
- All mandatory features operate without a paid AI API or paid hosting under the agreed free-tier conditions; optional paid features remain disabled unless explicitly approved.
- Update README and this blueprint when architecture, routes, data contracts or behavior materially change.

## 8. Decisions to confirm before expansion

The existing conversation establishes a preference for clean monochrome UI, modular navigation, India-first discovery and free cloud operation. The following are proposed, not yet approved final product decisions:

| Decision | Suggested default |
| --- | --- |
| Final brand name | Keep current name during development; choose broader AI Hub brand later |
| Main navigation | Seven main modules; My Hub and Settings in utility menu |
| Next modules | News, Tools and APIs after consolidating Offers |
| Accounts and sync | Local-first; no login initially |
| Playground / API proxy | Deferred |
| Data collection | Official permitted sources plus curated records; no paid AI extraction dependency |
| Alerts | Existing Discord integration, with meaningful change notifications only |
| UI technology | Keep current static HTML/CSS/JS; modularize as the project grows |

## 9. Instructions for the coding agent

Read this file and inspect the actual repository before editing. Treat it as the target product specification, not permission to assume existing features are working. Identify the current implementation and data schema; implement only the selected phase or feature. Reuse shared components, preserve existing cloud scanning and deployment, use real data, document limitations and run relevant tests. Do not add placeholder modules, fabricate values, expose secrets, introduce paid dependencies or rewrite unrelated working code. Update this document only when an actual product decision or implementation changes its specification.

# Design.md — AI Hub UI/UX Design System

> Project-specific design contract for AI Offers Monitoring as it evolves into a modular, India-first AI Hub. Apply to existing and future modules. This file defines how the product looks, feels and behaves. `PROJECT_BLUEPRINT.md` defines what to build, and `AGENTS.md` defines how to implement it.

## 1. Design direction

**Style:** Clean, minimal, monochrome, desktop-first SaaS dashboard with responsive mobile layouts. Take the supplied screenshots as the visual reference for typography, logos, icons, colors, card composition, borders, tables, spacing, alignment and interaction patterns. Adapt the layout to the real information architecture; do not reproduce unnecessary pages.

- Light is the default theme; dark and system themes share the same layout and hierarchy.
- Use white and near-white surfaces, near-black text, thin neutral borders, small outline icons, understated rounded corners and restrained shadows.
- Use authentic provider logos in their original colors. Use color to distinguish access types, status, selected navigation and official external links.
- Keep the interface compact, calm, legible and information-rich. Favor useful content over oversized heroes, visual decoration or repeated explanations.
- Use consistent typography and shared components across every module. A new module should look like part of the same product, not a separate website.
- Preserve current branding until a new product name or identity is approved. Do not use another product's name or logo as the site's own identity.
- Maintain a free, lightweight static frontend. Avoid unnecessary UI frameworks, premium assets, remote icon dependencies and heavy animation.

## 2. Reference image guide

All six UI images are examples of design, **not production data, feature requirements or proof that an offer exists**. Never copy their offer names, prices, dates, counts, statuses, eligibility, source-health values or verification claims without independent evidence from the actual project data.

| Reference image | Visual patterns to retain | Apply in this project |
| --- | --- | --- |
| `AI Offers Monitoring Dashboard-1.webp` | Compact top navigation, four metric cards, three-column provider grid, monochrome logos, status chips, search, paired actions | Settings → Sources; reusable platform cards in Tools, APIs and Developer |
| `AI Offers Watch India Dashboard-2.webp` | Summary cards, understated information banner, aligned filters, compact provider table, source-link buttons | Offers overview and table view; shared catalog tables |
| `ChatGPT Offer Watch Dashboard-3.webp` | Brand-led section heading, two-column information panels, label/value rows, campaign statuses and grouped official links | Provider detail panel or drawer; optional provider-specific offer summary, not a separate main page |
| `AI Offers Watch India Dashboard-4.webp` | Product logos, clear access-type labels, compact detail rows, consistent card actions and evidence footer | Offers card view and reusable catalog cards; move dense terms into details rather than five overfilled columns |
| `AI Offers Monitoring History Dashboard-5.webp` | Change comparison table, filter bar, timestamps, status indicators, previous/current values | Offers → History tab/drawer; only show real historical records |
| `AI Offers Monitoring Dashboard-6.webp` | Detail hierarchy, partner logos, structured terms, official source action, timeline, notes and numbered redemption steps | Offer details drawer or internal deep link; reusable evidence and detail layout |

The supplied skill-list screenshot is an inventory of installed design skills, not a UI reference. If the owner adds the images to the repository, use a private/local reference folder or `docs/design/references/` with the original filenames, subject to repository visibility and asset permissions. The written rules in this file must remain usable even if the images are not present.

## 3. Installed design skills — selection and workflow

The owner reports these 11 installed skills. The roles below are **recommended routing by task**, not claims about their exact internal instructions. Before using any skill, locate its actual `SKILL.md` through the coding agent's configured skill directories and read the relevant instructions and references. Do not assume a missing skill is installed in the current environment.

| Installed skill | Recommended use | When to apply |
| --- | --- | --- |
| `banner-design` | Banners or announcement artwork | Only when a banner is explicitly needed; no default decorative hero |
| `brand` | Identity, logo placement, naming and visual consistency | Brand changes, new shared shell or asset audit |
| `design` | Layout direction, hierarchy and visual composition | Planning or redesigning a major view |
| `design-system` | Design tokens, shared components and consistency | Global CSS, themes, reusable component work |
| `design-taste-frontend` | Visual refinement, spacing, alignment and typography | Frontend polish or reference matching |
| `frontend-design` | UI implementation and responsive component composition | Building or redesigning frontend views |
| `impeccable` | Visual quality review and refinement | Final pass after implementation; follow actual skill instructions |
| `slides` | Presentation or pitch-deck design | Only for an explicitly requested presentation; not routine website work |
| `ui-styling` | CSS, component variants and interaction states | Styling an existing component or theme |
| `ui-ux-pro-max` | UX flows, information hierarchy, layout decisions | New modules, complex filters, drawers, navigation and usability |
| `web-design-guidelines` | Accessibility, interaction and responsive quality review | Final web UI audit and regression checks |

### Skill orchestration (token-efficient)

1. Read `AGENTS.md`, relevant sections of `PROJECT_BLUEPRINT.md` and this file before editing UI.
2. Inspect the current frontend, shared styles, assets, route structure and data contracts. Identify reusable components and existing user changes.
3. For a typical redesign, start with `design-system` + `frontend-design` or `ui-ux-pro-max`; add `ui-styling`, `design-taste-frontend` or `impeccable` only for the relevant work. Use `web-design-guidelines` for the final audit.
4. For a small fix, use only the relevant skill(s). Do not load all eleven skills for every task, repeat overlapping instructions or introduce dependencies merely because a skill suggests them.
5. If skill advice conflicts, the user's explicit requirements, security constraints, project blueprint and this shared design contract control project decisions. Surface unresolved conflicts instead of silently changing scope.
6. If a skill is unavailable, implement from the project rules and report the unavailable skill. Never claim a skill was executed when its instructions were not read.

## 4. Design tokens

The following are proposed implementation defaults derived from the references' visual direction, not exact sampled colors or identified fonts. Use semantic tokens globally. Adapt existing CSS variables to these values without maintaining two competing token systems.

### 4.1 Color system

| CSS token | Light | Dark | Purpose |
| --- | --- | --- | --- |
| `--bg` | `#FAFAFA` | `#121212` | Page canvas |
| `--surface` | `#FFFFFF` | `#1B1B1B` | Cards, nav, dialogs |
| `--soft` | `#F4F4F5` | `#252525` | Icon containers, table header, hover |
| `--line` | `#E2E2E5` | `#363638` | Borders, dividers |
| `--ink` | `#171717` | `#F5F5F5` | Main text, icons and logos |
| `--muted` | `#62666E` | `#ACACB2` | Secondary text, metadata |
| `--button` | `#171717` | `#F5F5F5` | Primary action background |
| `--button-ink` | `#FFFFFF` | `#171717` | Primary action text |
| `--green` | `#08754E` | `#80D9AC` | Confirmed positive status |
| `--green-bg` | `#E6F6ED` | `#19372A` | Positive status surface |
| `--red` | `#B42332` | `#FF9BA4` | Errors, expired states |
| `--red-bg` | `#FDEBEC` | `#40252A` | Error status surface |
| `--amber` | `#825500` | `#F1C77E` | Warning, stale, needs review |
| `--amber-bg` | `#FFF4D9` | `#3C301C` | Warning status surface |
| `--blue` | `#274FA5` | `#A6BFFF` | Informational state and links |
| `--blue-bg` | `#EDF2FF` | `#253349` | Informational surface |
| `--focus` | `#315DB4` | `#A6BFFF` | Keyboard focus indicator |

**Rules:** neutral UI first. Status chips may have semantic tint, but surrounding cards remain neutral. Pair color with a text label or icon; never rely on color alone. Subtle borders are decorative; interactive boundaries and focus indicators must have sufficient contrast. Do not use gradients, neon accents, tinted backgrounds everywhere or arbitrary provider-specific brand colors. Theme changes must not alter data or verification status.

### 4.2 Typography

Use `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` by default. A locally bundled font is optional only if its license and performance are acceptable. The references suggest a modern sans-serif but do not establish the exact font.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Page title | 30px / 36px; mobile 25–26px / 32px | 700 |
| Section title | 18px / 24px | 650 |
| Card title | 16px / 22px | 600–650 |
| KPI value | 26px / 32px | 650–700 |
| Body / controls | 14px / 21px | 400–550 |
| Table body | 13px / 19px | 400–550 |
| Secondary metadata | 12px / 18px | 400–500 |
| Badge | 12px / 16px | 500–600 |

Use tabular numerals for prices, timestamps, counts and comparative metrics. Prefer sentence case. Avoid all-caps headings, excessively tight tracking or shrinking text to fit overcrowded cards. Use one primary `h1` per view and logical heading order.

### 4.3 Spacing, sizing and surfaces

| Token / element | Default |
| --- | --- |
| Spacing scale | 4, 8, 12, 16, 20, 24, 32, 40, 48px |
| Content width | 1320px maximum; centered |
| Page gutters | 32px desktop, 24px tablet, 16px mobile |
| Shared header | 64px desktop, 58px mobile |
| Page header → content | 24px |
| Section spacing | 24–32px |
| Card grid gap | 14–16px |
| Card padding | 16–20px |
| Card / panel radius | 16px; provider cards up to 20px |
| Button / input radius | 8–10px |
| Chip radius | Pill or 8px, consistent per component type |
| Borders | 1px solid neutral line |
| Default shadow | None or very subtle `0 1px 2px #00000008` |
| Overlay shadow | Subtle elevated shadow only for drawers, popovers and dialogs |
| Control height | 36–40px desktop; aim for 44px mobile touch targets |
| Row padding | 12–14px vertical, 14–16px horizontal |

Avoid inconsistent corner radii, double borders, unnecessary nested cards and arbitrary spacers. Equalize card action alignment without truncating important data. Prefer CSS grid/flex and fluid widths over fixed positions copied from screenshots.

## 5. Logos, icons and symbols

### Brand logos

- Use recognizable authentic logos for OpenAI/ChatGPT, Claude/Anthropic, Gemini/Google, Perplexity, GitHub, Microsoft Copilot, Grok, DeepSeek, Cursor, Windsurf, Lovable, Replit, ElevenLabs, Midjourney, Adobe, Jio, Airtel and future providers when appropriate and permitted.
- Bundle PNG or WebP files from official sources and document their origin. Check usage terms and the brand or product each mark identifies.
- Normalize aliases through the central registry. Give each verified partner its own tile. Use supplied theme variants and locally drawn PNG pictograms where usable artwork is unavailable. Show initials if the pictogram cannot load.
- Use a 36×36 px tile with a contained image. Preserve the artwork's original proportions and colors.
- Decorative logo beside visible provider text: empty alt or `aria-hidden`. Standalone meaningful logo: accessible provider name. Never use a logo alone to communicate verification.
- Maintain strict CSP. Do not load remote executable scripts or open broad CSP permissions to fix icons. If existing remote images cannot load, migrate to vetted local assets. Sanitize any external SVG before bundling.

### UI icon library

Use a single consistent outline SVG family (e.g., Lucide or existing local equivalents) and a shared renderer. Default 16px, 18px for actions, 20px for headers and 24px for empty states; stroke approximately 1.75–2px; consistent cap/join and `currentColor`.

| Area | Icon semantics |
| --- | --- |
| Dashboard | Layout grid |
| Offers | Gift / tag |
| Tools | Grid / app window |
| APIs | Key / code brackets |
| Models | CPU / layers |
| News | Newspaper |
| Developer | Terminal / code |
| My Hub | Bookmark |
| Settings | Gear |
| Source | Globe / layers |
| Analytics | Chart |
| Alerts | Bell |
| Verified / reached | Check / shield-check; different text labels for different meanings |
| Upcoming / expiry | Calendar / clock |
| Error / needs attention | Alert triangle |
| Search / filters | Search / sliders |
| Official link | External-link arrow |
| Refresh data | Circular refresh |
| Save / copy / download | Bookmark / copy / download |
| Expand / close / back | Chevron / X / back arrow |
| Theme | Sun / moon / monitor |

Prefer icon + concise label for normal actions; icon-only controls require accessible names and tooltips. Use consistent icons throughout navigation, filters, cards, tables and empty states, but do not add symbols to every text fragment. No emoji as a replacement for UI icons; a small country indicator may accompany the text `India` where helpful.

## 6. Information architecture and shared shell

Do not use each reference screenshot as a new route. Follow `PROJECT_BLUEPRINT.md` and `AGENTS.md`.

- Main navigation: **Dashboard · News · Tools · APIs · Models · Offers · Developer**. Only show implemented modules.
- Utility menu: **My Hub**, **Settings**, theme, global search (`Ctrl+K` / `Cmd+K`), and optionally saved-item access when implemented.
- Offers contains offer browsing, status filters, details, history and expired archive. No separate top-level ChatGPT report, offer history, source or offer details page.
- Settings uses a grouped sidebar on desktop and a disclosure menu on mobile. Preferences and system monitoring keep separate, directly addressable views.
- Keep the same header, active-route treatment, typography, toolbar, panel styles and footer across modules. Existing legacy routes should map to compatible destinations; do not break links unnecessarily.
- Desktop uses a fixed 224px sidebar that collapses to a 68px icon rail. Tablet starts in the compact rail. Mobile opens the same navigation in a modal drawer. My Hub and Settings sit below the main navigation.
- Show the owner-supplied mark beside the site name in expanded navigation and the footer, and by itself in the compact rail. Put the India date, global search, published data refresh and theme control in the shared content header.
- Page header: title + one concise description, with relevant actions aligned right on desktop and wrapped below on mobile.
- Footer: actual data freshness, attribution and limitations where relevant; no fake uptime or scan status.
- Refresh means reload published data. `Run scan on GitHub` is an external authorized workflow link, not a public privileged action. Never expose secrets or put an unauthenticated admin toggle on a public page.

## 7. Shared component specifications

| Component | Visual and behavior rules |
| --- | --- |
| KPI card | Label + outline icon in muted tile; prominent value; short contextual note. 4 columns desktop, 2 tablet/mobile, 1 if necessary. Unavailable is `—`, not 0. |
| Platform card | Logo tile upper left, status upper right, name, 1–2 line description, short stats and aligned actions. Expand source details on demand. |
| Offer card | Provider logo/name, title, benefit, price/access type, eligibility, expiry, status, primary details action. Put full terms in drawer. |
| Tool/API/model/resource card | Same skeleton as platform card, with module-specific facts and official link. Do not invent ratings. |
| Button | Primary solid monochrome; secondary neutral outline; tertiary ghost. Destructive actions distinct. Hover, focus, disabled and busy states. |
| Filter chips / tabs | Neutral inactive, black/white active. Use clear labels, accessible pressed/selected states, actual combined filtering and reset action. |
| Search / selects | Compact neutral fields with icons; search by meaningful text; visible label or accessible name; real result count. |
| Data table | Neutral header, row separators, readable aligned values, clear sortable columns when implemented. Horizontal overflow confined to table, not whole page. |
| Status chip | Short text with semantic icon/tint only where useful. Separate access type, lifecycle, review state and source health. |
| Detail drawer | Right-side panel ~520–680px desktop and full-screen on mobile. Keep the title and labeled × visible. Support closing with ×, Escape and clicks on the visible backdrop. Restore focus and keep the content and code samples keyboard-scrollable. Support shareable deep links where available. |
| Detail rows | Consistent icon, label and value; two columns when room allows. Long text wraps. Unknown values stay explicit. |
| Evidence panel | Official source/claim URLs, verification time, region/eligibility and caveats; link safely and distinguish facts from review status. |
| Timeline | Real recorded changes in chronological order; date, changed field, previous/new value and evidence. Empty history is valid. |
| Info / warning banner | Neutral information, amber caution, red error as needed; one concise message and actionable link/retry where appropriate. |
| Charts | Thin grid, neutral labels, limited semantic series colors, meaningful units, actual data only, text equivalent. No fabricated history or intelligence scores. |
| Empty / loading / error | Minimal icon, short title, useful description and action if possible. Skeletons should match layout and avoid misleading placeholder values. |
| Toast / feedback | Brief, nonblocking, accessible confirmation/error; use only for actual completed actions. |

## 8. Page-by-page layout rules

The following specify the target visuals, not permission to implement every future feature. Use the blueprint for actual behavior and phase scope.

| Module | Main composition | Secondary views |
| --- | --- | --- |
| Dashboard | Latest official headline and three recent updates beside quick access and saved resources. Show compact previews of tools, documented free APIs, models by known release date and verified offers. | Route expanded browsing into the catalogs. Link monitoring to Settings. |
| Offers | Clickable lifecycle summaries, primary category filters, search, advanced filters and an icon grid/list toggle. Grid is the default for new preferences. | Discover and History tabs, shareable detail drawer and filtered JSON export under More options. |
| Tools | Category rail, ranked search, shared filter popovers and responsive grid/list controls. Show product facts, access and launch links on cards. | Side-by-side comparison, local collections, shareable details, category-related alternatives and evidence-matched offers. |
| APIs | Clickable access summaries, provider card grid, accessible filters and visibly scoped quota units | Provider comparison, shareable setup and model details, token cost calculator, bookmarks and pricing or quota history |
| Models | Searchable specification table with capability shortcuts and a grid toggle | 2–4 model comparison, compatible benchmarks, variant-specific details and recorded changes |
| News | Chronological compact feed, provider filters and date groups | Release calendar, source links, article summary |
| Developer | Category tabs, card grid for agents/tools and compact resource list | Prompt preview/copy, skills/template download, official setup guides |
| My Hub | Private overview, followed-provider cards, organized bookmarks, expense ledger and keyboard calendar | Local budget and plan editors, all-day ICS, and a link to Privacy & Data |
| Settings | Grouped sidebar, aligned preference rows, theme previews, and compact monitoring panels | General, Appearance, Notifications, Privacy & Data, Sources, Analytics, Automation, Service Status, Alert Delivery and About |

### Daily briefing and command palette

- Use the shared neutral surfaces and system sans. Lead with one featured headline, then use divided rows for the other records. Stack the same reading order on phones.
- Show static skeletons while the first data request is pending. A failed refresh keeps a validated snapshot if available and shows its date. Empty offer and bookmark sections use a short message and link.
- Use [bundled Lucide SVGs](public/assets/LICENSE-lucide.txt) for dashboard and navigation controls. Pair provider names with official raster artwork or text initials.
- Open search with Ctrl+K, Cmd+K or the header button. Group results by module, rank exact titles ahead of title prefixes and incidental mentions, and support arrows, Enter and Escape. Record results use the same ID-based links as catalog details and bookmarks. Keep keyboard focus visible and restore it on close.

### Offers detail (reference 6 + reference 3)

- Use four compact offer cards per row on wide desktops and reduce the column count on narrower screens. Open details in the right-side drawer. The Offers page and drawer scroll with hidden scrollbar tracks.
- Header with provider/partner logos, title, benefit and review/lifecycle labels.
- Compact label/value grid: plan, pricing, eligibility, India availability, account restrictions, start, expiry, payment, renewal and cancellation.
- Official terms and claim actions; show actual prerequisites and source caveats. Never default missing payment requirement to `No` or price to `₹0`.
- Render the published title, price, eligibility and payment as written. Call out a card-required trial or a no-payment free offer only when the recorded terms support that label.
- Link to the official terms and claim page in redemption order. The current schema has no provider-specific instructions, so do not add signup or activation steps.
- Show offer-specific recorded changes in a collapsible timeline after the terms. The History tab shows the complete published offer history.
- Use labeled radio choices inside monochrome popovers. Support arrow keys, Enter and Escape, surface selected options, and keep panels within the mobile viewport.
- Do not clone a full separate page for each provider. Use existing module routing and reusable detail UI.

### Tools directory

- Group categories by task and use outline icons. Keep advanced access and platform filters in the shared keyboard-operable popover.
- Use the catalog review date and per-tool source timestamps for freshness. Use the official plan or license as evidence for access types. List precise prices and allowances only when the source supports them.
- Use real project or product destinations for Open Tool. For self-hosted software, that action opens its official setup or project page. Related alternatives share a category or a documented use case.
- Recently added uses catalog entry dates. Recently visited records Open Tool actions in this browser. Saved tools and follows use My Hub storage.

### Free AI API Hub

- Use the provider's units and scope for every limit. Keep model-specific or plan-specific thresholds visible and preserve unknown values. Separate hosted allocations, trial or initial credits, card requirements, paid access and self-hosted costs.
- Show catalog source review and automated metadata checks as distinct dates. Use the provider's official links for API keys and pricing. Render setup examples as copyable text and keep the calculator local.
- Comparison uses published fields. Show a Models link only for an exact catalog ID match, and label model aliases separately.

### Official News feed

- Lead with one feature card and up to two stacked highlights from distinct providers. Use compact date-grouped cards for the remaining feed. Display exact timestamps in IST and use explicit release, pricing, API, deprecation and India cues.
- Link headline-only updates directly to their official article. Use the drawer for source excerpts or reviewed details and show calendar dates separately from publication.
- Keep News freshness independent from offer scans. Use compact feed health, read state, provider follows and shared bookmarks.

### AI Model Explorer

- Default to the specification table. Keep horizontal scrolling inside its labelled region on small screens. Keep the grid preference local and preserve access to details, bookmarking and comparison in both views.
- Use explicit labels for base, instruction-tuned, quantized and hosted variants. Display unknown specifications where the official evidence leaves gaps. Scope hosted pricing and free access to the documented provider and routing ID.
- Keep comparison selection visible in a removable tray. Show only shared benchmark protocols in the comparison and export. Details can show individually sourced evaluations with their evaluator and method.
- Date Latest releases using official variant dates. Keep curated review, sampled API availability and recorded changes identifiable by their own timestamps and evidence.

### Developer Hub

- Use an Overview with a useful starter download and a compact index of six resource sections. Use agent cards for search and comparison and denser rows for prompts, skills and downloads.
- Put compatibility, prerequisites, installation scope and terms beside the workflow they affect. Keep OS selectors visible where they change commands or documentation.
- Render commands and prompt text as plain text with copy and fallback. Keep ZIP and Markdown downloads local. Display official sources and reviewed dates separately from browser-local saves.

### My Hub workspace

- Start with a compact overview of real saves, follows, deadlines and recorded spending. Keep quick actions beside their workspace context.
- Show recurring estimates separately from manual payments and retain original currencies. Use an archive for inactive plans and put dated trials on the calendar.
- Use small in-place empty states. Match the shared popover and drawer controls, and support typing ISO dates or choosing them with the keyboard calendar.
- Show browser-local storage and backup status inside Workspace settings. Keep restore and clear behind explicit confirmation.

### Settings → Sources (reference 1)

- Show actual total/reached/errors/unchecked counts. Reached is fetch/extraction status as defined by the scanner, not offer verification or long-term uptime.
- Group source records by provider. Three columns desktop, two tablet, one mobile. Show the provider name, official artwork or initials, recorded counts and a health label.
- `View sources` opens a drawer with official links, mode, last check, last successful check, last change and error details, keeping the card grid stable.
- Search by provider, domain or error and filter by health. When filtered, clearly distinguish matching counts from full-provider totals so status is not falsely reported as healthy.
- Analytics shows counts from the latest published scan, bars for recorded scans, an error breakdown and sortable provider totals. The scan table supplies exact counts and times.
- Service Status shows official incident reports with freshness and check errors. Alert Delivery shows published outcomes and authenticated GitHub links. Personal notification preferences and workspace controls live under Preferences.

## 9. Responsive and accessibility requirements

| Width | Layout |
| --- | --- |
| ≥ 1200px | Full navigation, 4 KPI columns, 3 catalog columns, 2-column detail layout |
| 900–1199px | Compact nav, 2–3 catalog columns as content permits |
| 650–899px | Responsive nav/overflow, 2 catalog and KPI columns, stacked panels when needed |
| < 650px | 1 catalog column, 2 or 1 KPI columns, stacked filters, mobile menu, full-width drawers |

- Validate at 360, 390, 768, 1024 and 1440px; support browser zoom and long labels. No whole-page horizontal overflow, clipped logos, overlapping controls or content hidden under sticky navigation.
- Aim for WCAG 2.2 AA: normal text ≥ 4.5:1, large text and meaningful UI boundaries ≥ 3:1 where applicable. Test actual light/dark combinations, focus indicators and disabled states; do not claim compliance from token values alone.
- Use semantic navigation, headings, buttons, links, form labels, table headers and status announcements. Visible keyboard focus, correct tab order, accessible menus, modal Escape handling and focus restoration.
- Provide text/status alternatives to icons, charts and color. Preserve reduced-motion preferences. Use subtle transitions around 120–180ms only for useful interaction feedback; no distracting animations or scroll hijacking.
- Avoid accidental double submissions, hidden overflow around focus indicators, hover-only interactions and unusable touch controls. Restore scroll/focus after refresh where reasonable.

## 10. Data truth, states and interaction behavior

- Reference artwork is illustrative. Never hardcode its sample offers, metrics, charts, dates, badges or claims into public production views.
- Render the actual published data; distinguish loading, empty, error, stale, offline and partial success. Preserve the last valid snapshot on errors and label its timestamp clearly.
- Separate review status from lifecycle status, source reachability and access type. A changed source is not a verified offer. Use `Needs review`, `Needs recheck`, `Unknown`, `Upcoming`, `Ended` and `Account-specific` only as supported by data.
- Prioritize India and free opportunities without confusing free tiers, free trials requiring a card, paid discounts, partner prerequisites and free credits. Never imply confirmed India access or unconditional free access when evidence is missing.
- Show INR only when official or clearly labeled as an estimate; preserve original currency and billing units. Use IST for displayed scan timestamps, with source dates/expiry semantics preserved. Unknown deadlines do not get countdowns.
- Filters, searches, sorting, view switches, downloads, local bookmarks and navigation must work on real data. Hide unimplemented controls and modules; do not add fake admin buttons, mock user avatars or artificial charts just to match a reference.
- Personal preferences remain local; no secrets in frontend storage or public files. Never render untrusted external content as raw HTML. Validate HTTPS links and preserve CSP and safe external link behavior.

## 11. Frontend implementation standards

- Keep the current Vercel-compatible HTML/CSS/JS frontend and Python/GitHub Actions backend unless an architecture change is explicitly approved.
- Reuse existing `public/index.html`, `public/style.css`, `public/app.js` and data contracts where practical. As modules grow, split into shared tokens, shell, components, assets and module-specific rendering only when it reduces complexity.
- Suggested asset organization (target, not a mandatory migration): `public/assets/logos/`, `public/assets/icons/`, a central logo registry and shared icon helper. Keep third-party license/attribution notices. Do not copy unlicensed assets from screenshots.
- Use semantic CSS variables, consistent component classes and reusable renderers. Avoid duplicate CSS, inline styles that violate CSP, `!important` overrides, repeated DOM listeners and unnecessary re-renders. Prefer local SVG assets and system fonts.
- Keep public routes usable with keyboard and direct navigation. Preserve existing data fetching, safe DOM rendering, scanner and deployment. Do not modify workflows or data schemas solely for visual matching.
- Use browser-local storage only for approved theme/view preferences and personal features described in the blueprint. Handle missing, corrupted or unavailable storage gracefully.
- No paid services or dependency changes solely for styling. If introducing a library is justified, check size, license, security, CSP compatibility and maintenance impact first.

## 12. Design review and definition of done

Run applicable skill-guided audits and actual tests. Do not claim an untested design is fully verified.

- [ ] Reference visual language retained: clean neutral theme, real logos, consistent outline icons, typography, spacing, borders and cards.
- [ ] One shared design system across implemented modules; no redundant top-level pages or future-module placeholders.
- [ ] Light/dark/system themes render consistently where implemented; preference survives reload.
- [ ] Logo assets load correctly; missing assets show a neutral fallback, not initials or a broken image.
- [ ] Desktop/tablet/mobile screenshots inspected against the reference patterns; no clipping, overflow or layout jumps.
- [ ] Keyboard navigation, focus, modal behavior, labels, contrast and reduced motion checked.
- [ ] Actual filters, search, navigation, details, links, copy/download and refresh tested as applicable.
- [ ] Loading, empty, partial failure, stale and invalid-data cases tested using isolated fixtures; no fixtures in public production data.
- [ ] Provider/group counts, history, prices, source status and verification labels reflect actual records.
- [ ] Existing scanner, published JSON, security headers, deployment and unrelated functionality preserved.
- [ ] Report files changed, skills actually used, tests passed/failed/not run, and remaining limitations. Do not claim deployment unless confirmed.

## 13. Short instruction for coding agents

> Read `AGENTS.md`, `PROJECT_BLUEPRINT.md` (relevant module only) and `Design.md`. Locate and use the relevant installed design skills. Use reference images for visual direction. Implement the requested UI using the shared monochrome design system, authentic permitted logos, accessible SVG icons, reusable components and modular navigation. Preserve real functionality, backend contracts, security and free hosting. Test affected views and report actual results. Stay token-efficient.

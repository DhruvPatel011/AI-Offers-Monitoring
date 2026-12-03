# AI Offers Watch India — Cloud edition

Free personal-use static dashboard on Vercel (or Render Static Site) + standard GitHub Actions Linux runner in a **public** repository. No always-on process, local PC, database service, paid API or custom domain needed. The public website loads the latest scan metadata from GitHub directly, independently of Vercel redeploys. Provider terms may change, sites may block fetching, jobs may be delayed, and no free provider guarantees uninterrupted uptime. Do not publish secrets or personal information.

## Deploy (GitHub + Vercel)
1. Create a new PUBLIC repository named `ai-offers-watch-india` at https://github.com/new. Use `main` as default branch. Public is intentional because standard Actions runners are free and the browser can fetch public JSON. If you need a private site/repo this architecture must change.
2. Extract this ZIP. Open PowerShell in the extracted `cloud-ai-offers` folder. Edit `public/config.json` to your real GitHub username/repository and branch (`main`). Do not include `https://github.com/` in the repository value.
3. Install Git if needed (https://git-scm.com/download/win). Push the folder to GitHub using the commands below. If prompted, authenticate in your browser. Use a new empty repo, not your old Windows project.

```powershell
git init -b main
git add .
git commit -m "Initial cloud AI offers tracker"
git remote add origin https://github.com/YOUR_USERNAME/ai-offers-watch-india.git
git push -u origin main
```

4. Enable Actions. The scan job requests `contents: write` on the default branch. Branch rules must allow its token to push the `public/data.json` commit. The publisher uses the temporary Actions token for Git fetch and push.
5. Open Actions > AI Offers Scan > Run workflow and select the default branch. Wait for a green run. Inspect the scan summary and source errors in the logs. Hourly runs are scheduled at minute 30 UTC, which is the top of every hour IST. GitHub may delay or drop scheduled runs and may disable schedules after 60 days of inactivity in public repositories.
6. At https://vercel.com/new sign in with GitHub, import the repository, choose Hobby for personal noncommercial use, Framework Preset Other, Root Directory repository root, no install/build command, Output Directory `public` (the included vercel.json also sets it). Click Deploy. Use the real `vercel.app` URL Vercel assigns.
7. Open the site. The last check and source errors should match Actions. The site refreshes every five minutes while open. A GitHub raw JSON fetch can be briefly cached. A stale-data warning appears after 3 hours. For Render instead, create a Static Site, connect the same repo, leave build command blank or use `echo static`, publish directory `public`. Do not use a free Render Web Service as the scheduler.

## Scan publication

The workflow runs its tests before scanning from the latest default-branch snapshot. If the branch advances during a push, the job rescans against the newer snapshot, using up to three publication attempts. A change to scanner code, registries, dependencies, tests, the pricing catalogs or the workflow requires a new run from the updated branch. The publication stages the generated offer, News and monitoring snapshots. If an optional collector fails, the offer scan can still publish and the previous collector snapshot stays available. An identical snapshot skips the commit.

## Optional Discord notification
Create a Discord channel webhook. In GitHub repository Settings > Secrets and variables > Actions > New repository secret, name it `DISCORD_WEBHOOK` and set its value to the webhook URL. Do not paste the URL into JSON, source code, Vercel frontend variables, commits, logs or chat. The workflow passes the webhook only to the notification step. It queues a reviewed offer when its normalized terms have a new fingerprint and the evidence excerpt still matches. Whitespace, equivalent Unicode, equivalent URL authority spelling, lifecycle transitions and excerpt edits alone do not trigger an alert. The scanner recognizes previous alert claims from legacy hashes when they match current terms or equivalent terms in the saved snapshot.

A successful push persists each claim before the workflow attempts its webhook once. Rate limits, timeouts and other failures get no automatic resend. The workflow publishes up to 100 recorded outcomes with the event ID, offer ID, attempt time and HTTP status when available. **Accepted by Discord** means the webhook returned HTTP 2xx. A failure or cancellation can leave a claimed alert without an outcome, including if the runner stops before recording or publishing the response. Check the channel and workflow logs before any manual resend. Alerts are optional.

## Verification and limitations
The scan reads public HTML from the sources in `sources.json`, including official Airtel terms and Replit documentation. It uses an exact HTTPS host allowlist, request timeouts and bounded discovery and concurrency. Transient connection failures and selected HTTP errors get at most one retry. Access denials, rate limits and responses with `Retry-After` are left for a later scan.

The schema 1 snapshot publishes source fingerprints and health. Source errors identify blocked access, disallowed redirects, unreadable pages or missing offer-related content. A readable index can have zero discovery candidates. On failure, the scanner retains the last valid source fingerprint, change time and success time, and keeps previously reviewed offers marked `Needs recheck`. Legacy fingerprints of empty page extracts are discarded when rechecked. The snapshot contains no raw page text.

The browser validates the schema 1 snapshot and its links and dates before displaying it. A failed reload can use the last valid snapshot or the bundled copy and shows the snapshot's origin and time. Sources displays totals and health across each provider's monitored rows. Filters narrow drawer results and show the matching counts. Provider marks are served locally, with [asset attribution](public/assets/logos/README.md) and a neutral fallback.

Dashboard lives at `#/dashboard` and Offers at `#/offers`. Settings groups General, Appearance, Notifications and Privacy & Data separately from Sources, Analytics, Automation, Service Status and Alert Delivery. Existing bare hash links still work, including `#/settings/alerts` and `#/my-hub/data`. Settings keeps the default view, regional format, time zone, theme, density, reduced motion and in-app notification preferences in this browser. Display time zones do not change offer lifecycle dates.

The dashboard brings together official headlines, documented free API allowances, models by release date, verified offers and browser-local bookmarks. Refresh data reloads published snapshots. If refresh fails or returns an older result, the UI can keep a newer valid snapshot and label it with its origin and timestamp. The scan workflow link is in Settings → Automation, and provider incident reports are in Settings → Service Status. Ctrl+K or Cmd+K opens search across published catalogs. Exact titles rank first and record results open their details by ID. Use arrows and Enter to navigate or Escape to close.

Discovery catalogs live under `public/data/` with their own schema version. News combines 23 first-party RSS, Atom and public release endpoints and checks them about every three hours during the hourly workflow. Conditional requests reuse validated records, and failures retain the last valid articles. News uses the newest valid bundled or published snapshot. Reviewed records in `news_reviewed.json` can supply a short summary, a documented event date and exact related resource IDs. Bookmarks and provider follows use My Hub. Read state stays in the current browser. Tools and APIs remain curated and show their official reference review dates.

Tools lists 58 entries with official product, project or plan sources. Search matches titles and capabilities, and comparison shows documented differences for up to three tools. Saved tools and follows use My Hub. Recently visited records up to 30 Open Tool actions locally. Refresh catalog reloads the published file. Review dates change when the source evidence is curated again.

APIs lists 20 hosted services and five self-hosted or local options. The token calculator uses selected documented USD input and output rates, with no inference calls. API bookmarks use My Hub, and API change history tracks edits to reviewed pricing, billing and quota fields. The existing scheduled job checks OpenRouter’s public model metadata at most daily without credentials, samples up to 12 zero-price free variants, and retains the last valid result on a failure. Other provider terms remain curated and may change between reviews.

Models lists 66 officially sourced variants from nine model providers. Search and filter the specification table or grid, compare two to four variants, and export their specifications and compatible benchmarks as JSON. Details link to official model cards, reviewed API listings, announcements and local setup where documented. Saved models and follows use My Hub. Release dates, catalog review and the bounded OpenRouter availability sample each display their own evidence. The scheduled collector preserves advertised context for exact sampled routing IDs and publishes reviewed catalog changes through the existing history feed.

Developer lists 44 reviewed resources across coding agents, prompts, skills, templates, setup guides and student benefits. Compare two to three agents, select operating-system instructions, copy prompts or documented commands, and save resources to My Hub. Commands are displayed as text for review and copying. Downloads include seven reusable Markdown templates and two runnable starter ZIPs. Rebuild the archives after changing the templates with `python scripts/build_developer_starters.py`.

Settings → Analytics retains up to 168 published scan reports (reported source successes and errors, with start and elapsed time when measured). It and Offers → Offer history show up to 120 recorded changes across reviewed offers and curated API/model pricing. Catalog edits are tracked on successful collector publication. Current provider incidents come from the official GitHub and Cloudflare status feeds. Failed feeds retain the last successful report with its timestamp. News → Release calendar uses documented model releases, verified offer dates in IST, and curated official conference schedules shown in the event's local time zone.

My Hub keeps personal data in the current browser. Overview summarizes follows, bookmarks, deadlines and recorded spending. Organize bookmarks with collections and private notes. Subscriptions keeps manual payments and monthly budgets separate by currency, alongside estimated recurring costs. Archive plans to remove them from forecasts. Calendar shows local reminders, trial ends and calculated renewal dates while the app is open. It imports deduplicated single all-day events and exports upcoming dates. Settings → Privacy & Data exports schema 2 JSON backups, accepts schema 1 backups and requires confirmation before replacing or clearing the workspace.

Source reachability and fingerprint changes are monitoring signals. A human must check India eligibility, dates, payment, renewal and cancellation before adding a reviewed offer to `offers.json`. Record account restrictions under `eligibility` and cancellation conditions under `renewal`. Use `Unknown` for terms the approved source leaves unspecified. Publication requires confirmed India availability, approved HTTPS links, and a matching evidence excerpt. The excerpt recheck may cover only part of the terms.

Use stable unique IDs and update the record when official terms change. The current schema accepts calendar dates as `YYYY-MM-DD` or `Unknown`. Enter a date only when the official terms support treating it as a calendar date in IST. Start and expiry dates are inclusive in IST. Leave an unconfirmed date as `Unknown`, including when the source gives a cutoff the date-only field cannot express. The website does not expose write access or a public admin panel.

Example schema (placeholder values only; do NOT insert without verifying actual terms):
```json
{
  "id": "stable-provider-promotion-id",
  "provider": "Provider",
  "title": "Actual offer title",
  "kind": "Free premium",
  "india": "Confirmed India",
  "eligibility": "Actual India terms",
  "price": "Actual price/value",
  "payment": "Actual payment requirement",
  "renewal": "Actual renewal conditions",
  "start": "Unknown",
  "expiry": "Unknown",
  "claim": "https://openai.com/actual-claim-page",
  "source": "https://openai.com/actual-terms-page",
  "evidence": "Exact excerpt of at least 20 characters from official terms"
}
```
Use an array of such entries in `offers.json`. Categories: `Free premium`, `Trial`, `Credits`, `Student/partner`, `Discount`, `Referral`, `Other`. `Free premium` should only be used if the reviewed terms justify it. The source and claim must be on the approved host list in `source_reader.py`. Keep evidence quotes brief and do not add any personal/account-specific data. On the next run, the site will display eligible reviewed offers and Discord will send new/changed versions if configured. An offer whose evidence changes must be re-reviewed. The public site is not a substitute for official redemption terms.

## Tests and troubleshooting
`python -m pip install -r requirements.txt` in a virtual environment, then `python -m unittest discover -s tests -v`. `node --test tests/*.mjs` runs the frontend tests and `node --check public/app.js` checks the entry point's syntax. For local preview, run `python -m http.server 8765 --directory public` and visit http://127.0.0.1:8765. If Actions cannot push, check workflow permissions, branch protections and concurrent repository updates before rerunning. If no data appears, check the public repository and branch in `public/config.json` and look for a successful scan in Actions. Check actual Discord delivery in the destination channel if alerts are configured. Free-tier usage limits and terms may change.

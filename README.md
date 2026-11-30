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

4. Open repository Settings > Actions > General. Ensure Actions are enabled and workflow contents write permission is allowed (the workflow explicitly requests `contents: write`). Do not turn on broader access or store secrets in files. Branch rules must allow the workflow to commit `public/data.json` to main.
5. Open Actions > AI Offers Scan > Run workflow > main. Wait for a green run. Inspect logs for failed sources and the scan summary. `public/data.json` should update. Hourly scheduled runs are at minute 30 UTC; this includes 09:00 IST (03:30 UTC). GitHub may delay/drop a scheduled run; inactive public repositories' scheduled workflows can be disabled after 60 days; check Actions periodically. This is scheduled scanning, not continuous polling.
6. At https://vercel.com/new sign in with GitHub, import the repository, choose Hobby for personal noncommercial use, Framework Preset Other, Root Directory repository root, no install/build command, Output Directory `public` (the included vercel.json also sets it). Click Deploy. Use the real `vercel.app` URL Vercel assigns.
7. Open the site. The last check and source errors should match Actions. The site refreshes every five minutes while open. A GitHub raw JSON fetch can be briefly cached. A stale-data warning appears after 3 hours. For Render instead, create a Static Site, connect the same repo, leave build command blank or use `echo static`, publish directory `public`. Do not use a free Render Web Service as the scheduler.

## Optional Discord notification
Create a Discord channel webhook. In GitHub repository Settings > Secrets and variables > Actions > New repository secret, name it `DISCORD_WEBHOOK`, value the webhook URL. Do not paste this into JSON, source code, Vercel frontend variables, commits, logs or chat. The workflow checks whether a secret exists and passes it only to the notification step. Alerts are sent only for reviewed offers whose evidence anchor is still present and whose recorded terms/version changed. State is committed before sending so retries do not spam; a crash/failure after commit can lose an alert. Check logs; resend only after checking the channel. No Discord subscription needed.

## Verification and limitations
The 29 seed sources come from the Windows tracker. A scan fetches public HTML with an HTTPS exact-host allowlist, timeouts, bounded discovery and bounded concurrency. Changed page fingerprints and source health are published; raw page text is not published. First observations are baselines, not claims. A source change is NOT an automatically verified promotion. No paid LLM is used, and generic pages, blocked pages, ambiguous claims and private offers cannot reliably be interpreted automatically. A human must check actual India eligibility, start, expiry, payment and renewal before adding a reviewed offer to `offers.json`; the scanner rechecks the supplied evidence anchor and shows stale/recheck status if it disappears. The anchor does not prove all terms; review the official source each time terms change. No fake deals are prepopulated. Use stable unique IDs for revisions, and remove or update entries when necessary. Dates use YYYY-MM-DD or `Unknown`. Unknown expiry is not a guarantee of ongoing availability. The website does not expose write access or host a public admin panel.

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
`python -m pip install -r requirements.txt` then `python -m unittest discover -s tests -v`. `node --check public/app.js` checks JS syntax. For local preview, `python -m http.server 8765 --directory public` and visit http://127.0.0.1:8765. Local preview is optional. If Actions cannot push, check workflow permissions, branch protections and concurrent manual commits; rerun after resolving. If no data appears, ensure public repository name/branch in `public/config.json` is correct and the first scan succeeded. No live deployment or Discord webhook delivery has been tested in your account. Free-tier usage limits and terms may change.

# Offers system audit

## End-to-end follow-up — December 4, 2026 IST

- Before the repair, GitHub and Vercel served the same offer scan from December 3 at 23:59 IST. It had 11 reviewed records and 39 of 42 sources reached. The three-hour verification window had elapsed, so the site could no longer confirm current availability. News on both hosts was from December 3 at 10:52 IST. These were publication gaps. Browser cache revalidation alone could not make either snapshot current.
- The public Actions workflow was active. Its most recent run before this repair was the successful December 3 schedule. Consecutive scheduled runs were roughly 22–25 hours apart in the observed history. The logs did not show a failed run for the missing hours. The workflow now scans on relevant default-branch pushes with Discord disabled, and the backup schedule evaluates the fetched default-branch snapshot. Schedule delivery remains best effort. [Workflow history](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/workflows/scan.yml)
- The December 4, 09:10 IST isolated live scan verified 16 records, six active across all regions and five active with confirmed India eligibility. It reached 65 of 67 official sources, retained 67 unverified candidates outside the website, and queued zero alerts. News reached all 23 feeds and produced 208 records. The two source errors were Perplexity enterprise pricing and Adobe Firefly India plans (HTTP 403). The official Midjourney trial document was readable locally.
- The December 4, 09:12 IST release scan published commit `140d627` with the same 16 verified records and six active offers, 64 of 67 sources reached, and 208 News records. Midjourney’s official trial documentation also returned HTTP 403 from the hosted runner. Discord steps were skipped. Vercel served the updated app and matched all ten inspected GitHub JSON endpoints byte for byte. Production Chrome at 390 and 1440 px passed all nine route headings, refresh, search, active count, offer details, Escape, history and theme changes. HTTP headers and Chrome showed no unsupported Permissions-Policy directives. [Hosted run](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/runs/47261139505) · [Published snapshot](https://github.com/DhruvPatel011/AI-Offers-Monitoring/commit/140d627bf253ac9c853bee547512c2d10a048bfd)

| India campaign | Evidence and classification |
| --- | --- |
| Alexa+ | Amazon documents free Early Access for eligible accounts. It gives no end date. Immediate access with eligible new hardware is a separate route. Account-specific. [Launch](https://www.aboutamazon.in/news/devices-and-alexa/alexa-plus-launch-india) · [Web rollout](https://www.aboutamazon.in/news/devices-and-alexa/alexa-plus-web-browser-india) |
| Jio Canva Pro and Pro Lite | Separate recharge-linked tiers and one redemption per eligible subscriber. The 12-month claim window is derived from the documented September 16, 2026 start. September 15, 2027 is the last whole day before the anniversary under the project’s IST convention, subject to Jio changing the period. [Terms](https://www.jio.com/en-in/jio-canva-offer/) · [Recharge tiers](https://www.jio.com/jiocanvaoffer/) |
| Xiaomi 17T Google AI Pro | Three months linked to device purchase and a qualifying payment method. Xiaomi India’s deadline of June 12, 2027 at 11:59 p.m. local time is earlier than Google’s general cutoff and controls the India listing. [Xiaomi India](https://www.mi.com/in/support/terms/google-ai-pro-17t/) · [Google One terms](https://one.google.com/offer/terms-and-conditions/xiaomi_3month_aip_trial) |
| Jio Xiaomi 17 Series Google AI Pro | Jio expressly closed new subscriptions. The date of closure is unknown. This historical record is separate from the Xiaomi 17T trial. [Jio terms](https://www.jio.com/offers/brand-partners/jio-xiaomi-17-series-offer-2026/) · [Xiaomi partner benefit](https://www.mi.com/in/support/terms/jio-benefits/) |
| Airtel Adobe Express Premium | Active Airtel service is required. Claims run through January 28, 2027, and Airtel says a credit card is unnecessary. [Terms](https://www.airtel.in/mobile/terms-conditions) · [Launch](https://www.airtel.in/press-release/01-2026/in-a-global-first-airtel-provides-360-million-indians-with-free-access-to-adobe-express-premium/) |

## Evidence from the repair

The read-only production check on December 3, 2026 found the same scan on GitHub and Vercel. It was published at 10:52 IST with 38 sources, 29 successful checks, nine failures, and zero offers. The previous local tree was one scanner commit behind. Local collection used the newer tracked snapshot as its baseline. [Hosted snapshot](https://ai-offers-monitoring.vercel.app/data.json) · [GitHub snapshot](https://github.com/DhruvPatel011/AI-Offers-Monitoring/blob/main/public/data.json)

The locally generated snapshot at `2026-12-03T18:29:16+00:00` (23:59 IST) contains 11 freshly verified records, five review candidates, 39 successful source checks, three failures, and zero pending alerts. It includes 10 reviewed registry records and one campaign registered automatically from OpenAI's official terms. The monitoring snapshot contains all 11 first observations with official links.

| Campaign | Result | Official terms |
| --- | --- | --- |
| Google AI Plus Student | Active in India and other supported markets. Twelve-month trial, payment method required, claim by December 31. | [Google India](https://blog.google/intl/en-in/products/start-the-academic-year-with-one-year-of-gemini-on-us/) |
| Google AI Pro Student | Active for eligible US students. Twelve-month trial, payment method required, claim by December 31. | [Google](https://blog.google/innovation-and-ai/products/gemini-app/student-offer-google-ai/) |
| Airtel Adobe Express Premium | Active for eligible Airtel users through January 28, 2027. Benefit lasts 12 months from redemption with active service. | [Airtel terms](https://www.airtel.in/mobile/terms-conditions) |
| GitHub Copilot Student | Ongoing benefit for verified GitHub Education students. GitHub checks eligibility monthly. | [GitHub Docs](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students) |
| ChatGPT Go India continuation | Existing users only. Account-specific paid price for three billing periods. | [OpenAI Help](https://help.openai.com/en/articles/20001631-chatgpt-go-india-trial-renewals-and-continuation-offers) |
| ChatGPT trial invitations | Account-specific guidance. Provider determines the plan, region, duration and payment terms for each invitation. | [OpenAI Help](https://help.openai.com/en/articles/8381046-chatgpt-promotional-subscriptionsfree-trial-invites-faq) |
| Claude Security launch credits | Ongoing automatic benefit for eligible Claude Enterprise organizations. Credits end by January 1, 2027 at 00:00 UTC. | [Claude Help](https://support.claude.com/en/articles/14661296-use-claude-security) |
| ChatGPT Go India free year | Expired for new claims. OpenAI reported closure as of January 21, 2026. | [OpenAI release notes](https://help.openai.com/en/articles/6825453-chatgpt-release-notes) |
| Airtel Perplexity Pro | New claims closed after January 16, 2026. Individual 12-month benefits have their own end dates. | [Airtel FAQ](https://www.airtel.in/airtel-app/faq/) |
| Jio Google AI Pro | New claims closed. Existing customers can retain up to 18 months with qualifying service. | [Jio terms](https://www.jio.com/en-in/jio-google-gemini-terms-and-conditions/) · [Jio FAQ](https://www.jio.com/help/faq/mobile/offers/google-gemini-offer/) |
| ChatGPT Free referral | Automatically extracted from the dedicated help article. Historical August–September 2026 campaign in India, Mexico and Indonesia. | [OpenAI Help](https://help.openai.com/en/articles/20001479-chatgpt-free-referral-campaign) |

## Nine recorded source failures

| Source in the production baseline | Investigation and local outcome |
| --- | --- |
| Perplexity Airtel terms | Challenge response. Verified the campaign from the authorized Airtel FAQ and postpaid terms, both readable locally. |
| Perplexity Hub | Challenge response. The official enterprise pricing replacement also returned HTTP 403. The public snapshot records that coverage gap. |
| xAI News | A direct probe returned HTTP 403. The official Grok and SpaceX Super Intelligence news indexes were readable in the finished scan. |
| Windsurf pricing | HTTP 308 to Devin. The official Devin pricing and documentation were readable. |
| Midjourney Free Trials | Challenge response in production. The official updates index returned insufficient readable content in the local scan. That coverage gap remains. |
| Adobe Firefly product page | HTTP 403. Adobe's official credits FAQ also returned HTTP 403 locally. Airtel's Adobe Express terms were readable and verified their separate partner promotion. |
| xAI API announcement | HTTP 308 to the official SpaceX Super Intelligence archive. The canonical article was readable. |
| xAI partner network announcement | HTTP 308 to the official SpaceX Super Intelligence archive. The article had no relevant promotion or pricing extract. The official newsroom remains monitored. |
| Jio Gemini landing page | HTTP 302 to Jio's not-found page. The official campaign terms were readable and expressly close new redemptions. |

## Publication and checks

- GitHub listed successful scheduled runs on December 1 at 12:36 IST, December 2 at 10:16 IST, and December 3 at 10:51 IST. Gaps were approximately 22 and 25 hours. The primary minute-30 UTC cron remains. A minute-53 UTC backup skips when a successful snapshot is at most 75 minutes old. GitHub can delay or drop scheduled work. [Workflow history](https://github.com/DhruvPatel011/AI-Offers-Monitoring/actions/workflows/scan.yml) · [GitHub scheduling behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
- The local live run followed the configured parsers and evidence gate, wrote `public/data.json`, and produced offer history. Headless Chrome loaded those real files and showed the 11 cards and three active records at 320, 390, 768 and 1440 px. Checks covered search, region and status filters, list layout, bookmarking, direct links, drawer keyboard focus, official link destinations and history. Browser scenarios also covered a valid empty catalog, a stale populated catalog and invalid JSON shape.
- 64 Python tests and 44 Node tests passed. The checks include publication races in disposable Git repos, corrupt-tip recovery with alerts disabled, fallback freshness, exact cutoff boundaries, provider parsing, review gates, retained records and historical alert suppression. Actionlint, JavaScript syntax and Git whitespace checks passed.
- Release approval is pending. Hosted GitHub publication, Vercel rendering with the populated catalog, the backup schedule's real cadence and live Discord delivery still need production verification.

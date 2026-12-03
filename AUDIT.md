# Offers system audit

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

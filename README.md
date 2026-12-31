# Sumlator Google Sheets Formulas (v2.0)

> Live docs & setup portal: https://sumlator.github.io/sumlator-sheets/

Enrich domain lists directly inside Google Sheets using [Sumlator](https://sumlator.com) — zero add-on install, zero API key required, **6-hour `CacheService` cache**, and single-request batch enrichment (`=SUMLATOR_BULK(A2:A100)`).

## Setup (30 seconds)
1. In Google Sheets, open **Extensions → Apps Script**.
2. Paste the contents of [`sumlator.gs`](./sumlator.gs) and click **Save**.
3. Return to your sheet and use any formula:

| Formula | Output |
| --- | --- |
| `=SUMLATOR_BULK(A2:A100)` | Batch-enriches up to 500 domains per request (`POST /api/v1/bulk`) into 6 columns: **Global Rank, Security Grade, Email Auth, CDN/Host, Tech Stack, Ref Subnets** (pass `TRUE` as 2nd arg to include headers) |
| `=SUMLATOR_RANK(A2)` | Sumlator Global Rank (multi-source CrUX / Tranco / Majestic / Umbrella / Open PageRank) |
| `=SUMLATOR_TECH(A2)` | Detected Tech Stack (comma-separated) |
| `=SUMLATOR_SECURITY(A2)` | HTTP Security Header Grade (`A+..F`) |
| `=SUMLATOR_DMARC(A2)` | SPF & DMARC email authentication posture |
| `=SUMLATOR_INFRA(A2)` | Infrastructure summary (`CDN | DNS | Email | ASN`) |
| `=SUMLATOR_BACKLINKS(A2)` | Common Crawl 126.1M inbound referring domains count |

### Why `=SUMLATOR_BULK(A2:A100)`?
Google Apps Script enforces daily `UrlFetchApp` quotas and per-formula execution limits. `=SUMLATOR_BULK(A2:A100)` deduplicates domains, checks the 6-hour `CacheService` cache first, and fetches all uncached domains in **1 single `POST /api/v1/bulk` call** instead of 100 individual requests.

## Links
- Web Bulk Checker (up to 2,000 domains): https://sumlator.com/bulk
- Live Web Search Engine (7.2M+ Crawled + 126.1M Archive): https://sumlator.com/explorer
- Web CVE Exposure Catalog (1,487 CVEs): https://sumlator.com/cve
- Reverse Brand Ownership: https://sumlator.com/tools/reverse-ownership
- Technology Migrations: https://sumlator.com/migrations
- Official MCP Server (20 tools): https://github.com/sumlator/sumlator-mcp
- Companion CLI (`sumlator` v2.0): https://github.com/sumlator/sumlator-cli
- GitHub Action Security Audit (SARIF 2.1.0 + CVE Gate): https://github.com/sumlator/sumlator-security-audit

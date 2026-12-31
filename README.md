# Sumlator Google Sheets Formulas (Free & Open)

Enrich domain lists directly inside Google Sheets using [Sumlator](https://sumlator.com) across **19.3M+ ranked domains** and **6.5M+ crawled websites** — zero paid add-ons, zero login required, 6-hour built-in cache.

## Setup (30 seconds)
1. In Google Sheets, open **Extensions → Apps Script**.
2. Paste the contents of [`sumlator.gs`](./sumlator.gs) and click **Save**.
3. Return to your sheet and use any formula:
   - `=SUMLATOR_RANK(A2)` — Sumlator Global Rank (multi-source CrUX/Tranco/Majestic/Umbrella/OPR)
   - `=SUMLATOR_TECH(A2)` — Detected Tech Stack
   - `=SUMLATOR_DMARC(A2)` — SPF & DMARC compliance posture
   - `=SUMLATOR_SECURITY(A2)` — HTTP Security Header Grade (`A+..F`)

## Links
- Web Bulk Checker (up to 500 domains): https://sumlator.com/bulk
- Raw HTML/Header Search Engine (6.5M+ Crawled Sites + 126.1M Backlink Graph): https://sumlator.com/explorer
- Reverse Script, Header & Stack Lookup: https://sumlator.com/tools/reverse-stack
- Expired / Dropped Domain Hunter: https://sumlator.com/tools/expired-domains
- 80 Stack-vs-Stack Comparisons: https://sumlator.com/tech-compare
- 125 Curated Website Cohorts: https://sumlator.com/lists
- 15 SQL-Verified Studies (SHA-256): https://sumlator.com/reports
- Open Datasets (Parquet / CSV): https://sumlator.com/datasets
- Open Datasets GitHub Repo (CC BY 4.0): https://github.com/tqpqpqp/sumlator-open-datasets
- README Profile Card Studio: https://sumlator.com/badge
- API & MCP Docs: https://sumlator.com/developers
- Official MCP Server (20 tools): https://github.com/tqpqpqp/sumlator-mcp

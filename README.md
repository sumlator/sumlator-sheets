# Sumlator for Google Sheets — Website Rankings, Raw Web Stack Search & Bulk Enrichment

> Live docs & setup portal: https://sumlator.github.io/sumlator-sheets/

Enrich domain lists directly inside Google Sheets using **[Sumlator](https://sumlator.com)** — the free, zero-auth open Web Intelligence platform combining 4 core pillars:

1. **Multi-Source Website Rankings (`19.5M+` domains · `9` independent public sources · `238` countries):** Chrome CrUX, Cloudflare Radar, Tranco, Majestic, Cisco Umbrella, Open PageRank, Common Crawl, Host.io, and BuiltWith.
2. **Raw Web Stack Search Engine (`8.9M+` deep crawled sites + `126.1M` archive & backlinks):** query `html:`, `header:`, `body:`, `path:`, `tech:`, and `schema:` signals.
3. **Tech Stack & Infrastructure Intelligence:** `9,200+` technology signatures, DNS/CDN/Email/Hosting/ASN telemetry, and verified stack migrations.
4. **Security, OSINT & AI-Readiness:** HTTP security header grades (`A+..F`), SPF/DMARC/DNSSEC, SSL/TLS, CVE telemetry, and `/llms.txt` audits.

---

## Option 1: Zero-Script `=IMPORTDATA` (No Apps Script Needed!)

Paste directly into cell `A1` of any Google Sheet — works immediately with **0 setup and 0 API keys**:

### Bulk Enrich Up to 100 Domains as Live CSV (`GET /api/v1/bulk?format=csv`)
```excel
=IMPORTDATA("https://sumlator.com/api/v1/bulk?domains=cloudflare.com,stripe.com,github.com&format=csv")
```

Or build the URL dynamically from column `A2:A20`:
```excel
=IMPORTDATA("https://sumlator.com/api/v1/bulk?domains=" & TEXTJOIN(",", TRUE, A2:A20) & "&format=csv")
```

### Live CC BY 4.0 Open Datasets & Verified Stack Migrations
```excel
=IMPORTDATA("https://sumlator.com/api/v1/datasets/top-1000-global?format=csv")
=IMPORTDATA("https://sumlator.com/api/v1/datasets/tech-market-share?format=csv")
=IMPORTDATA("https://sumlator.com/api/v1/datasets/ai-economy-index?format=csv")
=IMPORTDATA("https://sumlator.com/api/v1/migrations?window=30d&format=csv")
```

---

## Option 2: Custom Apps Script Formulas (8 Formulas + 6-Hour Cache)

For batch enrichment up to 500 domains per call (`POST /api/v1/bulk`), live B2B technographics prospecting (`=SUMLATOR_EXPLORE`), and Common Crawl backlinks:

1. In Google Sheets, open **Extensions → Apps Script**.
2. Paste the contents of [`sumlator.gs`](./sumlator.gs) and click **Save**.
3. Return to your sheet and use any formula:

| Formula | Output |
| --- | --- |
| `=SUMLATOR_EXPLORE("tech:shopify country:DE", 25, TRUE)` | Pulls live B2B technographics lead tables directly from `GET /api/v1/explore` into 7 columns: **Domain, Global Rank, Country, Security Grade, Email Provider, CDN, Tech Stack** (cached 6 hours) |
| `=SUMLATOR_BULK(A2:A100)` | Batch-enriches up to 500 domains per request (`POST /api/v1/bulk`) into 6 columns: **Global Rank, Security Grade, Email Auth, CDN/Host, Tech Stack, Ref Subnets** (pass `TRUE` as 2nd arg to include headers) |
| `=SUMLATOR_RANK(A2)` | Sumlator Global Rank (multi-source CrUX / Cloudflare Radar / Tranco / Majestic / Umbrella / Open PageRank / Common Crawl) |
| `=SUMLATOR_TECH(A2)` | Detected Tech Stack (comma-separated) |
| `=SUMLATOR_SECURITY(A2)` | HTTP Security Header Grade (`A+..F`) |
| `=SUMLATOR_DMARC(A2)` | SPF & DMARC email authentication posture |
| `=SUMLATOR_INFRA(A2)` | Infrastructure summary (`CDN \| DNS \| Email \| ASN`) |
| `=SUMLATOR_BACKLINKS(A2)` | Common Crawl 126.1M inbound referring domains count |

### Why `=SUMLATOR_BULK(A2:A100)`?
Google Apps Script enforces daily `UrlFetchApp` quotas and per-formula execution limits. `=SUMLATOR_BULK(A2:A100)` deduplicates domains, checks the 6-hour `CacheService` cache first, and fetches all uncached domains in **1 single `POST /api/v1/bulk` call** instead of 100 individual requests.

## B2B Technographics & Workflow Automation (n8n, Clay, DuckDB)
- **Official n8n Community Node (`npm install n8n-nodes-sumlator`):** https://github.com/sumlator/n8n-nodes-sumlator
- **DuckDB SQL, n8n & Clay Cookbook:** https://github.com/sumlator/sumlator-duckdb-cookbook
- **AI Agent Starter Pack (Claude Code, OpenAI Agents, LangGraph, CrewAI, Vercel AI SDK):** https://github.com/sumlator/sumlator-ai-agent-examples

## Links & Ecosystem
- Web Bulk Checker (up to 2,000 domains): https://sumlator.com/bulk
- Live Raw Web Stack Search Engine (`8.9M+` Crawled + `126.1M` Archive): https://sumlator.com/explorer
- Multi-Source Website Rankings (`19.5M+` Domains / `9` Sources): https://sumlator.com
- Verified Technology Migrations: https://sumlator.com/migrations
- Official 3-Pillar MCP Server (`28` Tools · `v2.1.0`): https://github.com/sumlator/sumlator-mcp
- Zero-Dependency TypeScript/JS SDK (`npm install sumlator-sdk`): https://github.com/sumlator/sumlator-sdk
- Zero-Dependency Typed Python SDK: https://github.com/sumlator/sumlator-python
- Zero-Dependency CLI (`npx sumlator-cli` · `v2.1.0`): https://github.com/sumlator/sumlator-cli
- GitHub Action Security Audit (`@v2`, SARIF 2.1.0 + CVE Gate): https://github.com/sumlator/sumlator-security-audit

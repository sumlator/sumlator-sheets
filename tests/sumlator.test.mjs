import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const GS_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'sumlator.gs');
const GS_SOURCE = readFileSync(GS_PATH, 'utf8');

function createSandbox(fetchHandler) {
  const store = new Map();
  let getAllCalls = 0;
  const cache = {
    get(k) {
      return store.has(k) ? store.get(k) : null;
    },
    getAll(keys) {
      getAllCalls += 1;
      const out = {};
      for (const k of keys) {
        if (store.has(k)) out[k] = store.get(k);
      }
      return out;
    },
    put(k, v) {
      store.set(k, String(v));
    },
    putAll(obj) {
      for (const [k, v] of Object.entries(obj)) {
        store.set(k, String(v));
      }
    },
  };
  const sandbox = {
    CacheService: {
      getScriptCache: () => cache,
    },
    UrlFetchApp: {
      fetch: fetchHandler,
    },
    _store: store,
    _getAllCalls: () => getAllCalls,
  };
  vm.createContext(sandbox);
  vm.runInContext(GS_SOURCE, sandbox, { filename: 'sumlator.gs' });
  return sandbox;
}

test('sumlator.gs single-domain formulas match real /api/v1/domain and /api/v1/bulk schemas with CacheService', () => {
  let profileFetches = 0;
  let bulkFetches = 0;
  const sandbox = createSandbox((url, opts) => {
    if (url === 'https://sumlator.com/api/v1/bulk') {
      bulkFetches += 1;
      assert.equal(opts.method, 'post');
      return {
        getResponseCode: () => 200,
        getContentText: () =>
          JSON.stringify({
            results: [
              {
                domain: 'stripe.com',
                global_rank: 185,
                security_grade: 'A+',
                has_spf: true,
                has_dmarc: true,
                cdn_provider: 'Fastly',
                tech_stack: ['React', 'Ruby on Rails'],
                ref_subnets: 12000,
              },
            ],
          }),
      };
    }

    profileFetches += 1;
    assert.match(url, /\/api\/v1\/domain\/stripe\.com$/);
    // Exact real /api/v1/domain/:domain payload shape (no tech.security_grade, peeringdb.name + asn)
    return {
      getResponseCode: () => 200,
      getContentText: () =>
        JSON.stringify({
          domain: 'stripe.com',
          global_rank: 185,
          cc_in_degree: 94210,
          tech: {
            dns_provider: 'AWS Route 53',
            email_provider: 'Google Workspace',
            cdn_provider: 'Fastly',
            has_spf: true,
            has_dmarc: true,
            http_status: 200,
          },
          search_index: {
            tech_stack: ['React', 'Ruby on Rails'],
          },
          infra_intel: {
            ip: '151.101.1.1',
            ip_version: 4,
            asn: 54113,
            peeringdb: { asn: 54113, name: 'Fastly, Inc.' },
          },
        }),
    };
  });

  assert.equal(sandbox.SUMLATOR_RANK('https://www.Stripe.com/pricing'), 185);
  assert.equal(sandbox.SUMLATOR_TECH('stripe.com'), 'React, Ruby on Rails');
  assert.equal(sandbox.SUMLATOR_DMARC('stripe.com'), 'SPF + DMARC');
  assert.equal(sandbox.SUMLATOR_BACKLINKS('stripe.com'), 94210);
  assert.equal(
    sandbox.SUMLATOR_INFRA('stripe.com'),
    'CDN: Fastly | DNS: AWS Route 53 | Email: Google Workspace | ASN: AS54113 Fastly, Inc.',
  );
  // All 5 profile formulas share 1 HTTP request thanks to CacheService
  assert.equal(profileFetches, 1);

  // SUMLATOR_SECURITY uses /api/v1/bulk (since /api/v1/domain/:domain omits security_grade) and caches it
  assert.equal(sandbox.SUMLATOR_SECURITY('stripe.com'), 'A+');
  assert.equal(sandbox.SUMLATOR_SECURITY('stripe.com'), 'A+');
  assert.equal(bulkFetches, 1);
});

test('SUMLATOR_BULK uses cache.getAll, batches in 1 POST /api/v1/bulk, and surfaces HTTP 429/500 errors explicitly', () => {
  const bulkCalls = [];
  let failMode = false;
  const sandbox = createSandbox((url, opts) => {
    assert.equal(url, 'https://sumlator.com/api/v1/bulk');
    assert.equal(opts.method, 'post');
    if (failMode) {
      return { getResponseCode: () => 429, getContentText: () => '{"error":"rate_limited"}' };
    }
    const body = JSON.parse(opts.payload);
    bulkCalls.push(body.domains);
    return {
      getResponseCode: () => 200,
      getContentText: () =>
        JSON.stringify({
          results: [
            {
              domain: 'stripe.com',
              global_rank: 185,
              security_grade: 'A+',
              has_spf: true,
              has_dmarc: true,
              cdn_provider: 'Fastly',
              tech_stack: ['React', 'Stripe'],
              ref_subnets: 12000,
            },
            {
              domain: 'github.com',
              global_rank: 42,
              security_grade: 'A',
              has_spf: true,
              has_dmarc: true,
              cdn_provider: 'Fastly',
              tech_stack: ['Ruby on Rails'],
              ref_subnets: 95000,
            },
          ],
        }),
    };
  });

  const rows = JSON.parse(
    JSON.stringify(sandbox.SUMLATOR_BULK([['stripe.com'], [''], ['https://www.github.com/'], ['stripe.com']], true)),
  );
  assert.equal(bulkCalls.length, 1);
  assert.equal(sandbox._getAllCalls(), 1);
  assert.deepEqual(bulkCalls[0], ['stripe.com', 'github.com']);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0], ['Global Rank', 'Security Grade', 'Email Auth', 'CDN / Host', 'Tech Stack', 'Ref Subnets']);
  assert.deepEqual(rows[1], [185, 'A+', 'SPF + DMARC', 'Fastly', 'React, Stripe', 12000]);
  assert.deepEqual(rows[2], ['', '', '', '', '', '']);
  assert.deepEqual(rows[3], [42, 'A', 'SPF + DMARC', 'Fastly', 'Ruby on Rails', 95000]);
  assert.deepEqual(rows[4], [185, 'A+', 'SPF + DMARC', 'Fastly', 'React, Stripe', 12000]);

  // Second call for cached domains hits cache.getAll with 0 new HTTP requests
  const cachedRows = JSON.parse(JSON.stringify(sandbox.SUMLATOR_BULK([['github.com']])));
  assert.equal(bulkCalls.length, 1);
  assert.equal(sandbox._getAllCalls(), 2);
  assert.deepEqual(cachedRows[0], [42, 'A', 'SPF + DMARC', 'Fastly', 'Ruby on Rails', 95000]);

  // HTTP 429 on uncached domain returns explicit Error row, never "Unranked"
  failMode = true;
  const errRows = JSON.parse(JSON.stringify(sandbox.SUMLATOR_BULK([['ratelimited.example']])));
  assert.equal(errRows[0][0], 'Error: HTTP 429');
});

test('single-domain formulas return explicit Error on HTTP 500 instead of Unranked/Unscanned', () => {
  const sandbox = createSandbox(() => ({
    getResponseCode: () => 500,
    getContentText: () => '{"error":"internal"}',
  }));
  assert.equal(sandbox.SUMLATOR_RANK('down.example'), 'Error: HTTP 500');
  assert.equal(sandbox.SUMLATOR_DMARC('down.example'), 'Error: HTTP 500');
  assert.equal(sandbox.SUMLATOR_SECURITY('down.example'), 'Error: HTTP 500');
  assert.equal(sandbox.SUMLATOR_BACKLINKS('down.example'), 'Error: HTTP 500');
});

test('SUMLATOR_EXPLORE fetches live B2B technographics cohort, caches 6h, and formats 7 columns', () => {
  let exploreCalls = 0;
  const sandbox = createSandbox((url) => {
    exploreCalls += 1;
    assert.equal(url, 'https://sumlator.com/api/v1/explore?q=tech%3Ashopify%20country%3ADE&limit=15');
    return {
      getResponseCode: () => 200,
      getContentText: () =>
        JSON.stringify({
          items: [
            {
              domain: 'eventim.de',
              global_rank: 3898,
              primary_country: 'DE',
              security_grade: 'B',
              email_provider: 'Proofpoint',
              cdn_provider: 'Cloudflare',
              tech_stack: ['Shopify', 'Cloudflare'],
            },
          ],
        }),
    };
  });

  const rows = JSON.parse(JSON.stringify(sandbox.SUMLATOR_EXPLORE('tech:shopify country:DE', 15, true)));
  assert.equal(exploreCalls, 1);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], ['Domain', 'Global Rank', 'Country', 'Security Grade', 'Email Provider', 'CDN', 'Tech Stack']);
  assert.deepEqual(rows[1], ['eventim.de', 3898, 'DE', 'B', 'Proofpoint', 'Cloudflare', 'Shopify, Cloudflare']);

  // Second call hits CacheService with 0 additional HTTP requests
  const cached = JSON.parse(JSON.stringify(sandbox.SUMLATOR_EXPLORE('tech:shopify country:DE', 15, false)));
  assert.equal(exploreCalls, 1);
  assert.equal(cached.length, 1);
  assert.equal(cached[0][0], 'eventim.de');
});

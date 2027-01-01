/**
 * Sumlator Free Google Sheets Domain Intelligence Formulas (v2.0)
 * Source: https://sumlator.com/developers | https://github.com/sumlator/sumlator-sheets
 *
 * Installation (30 seconds):
 *   1. Open Google Sheets -> Extensions -> Apps Script
 *   2. Paste this file and Save
 *   3. Use directly in any cell:
 *        =SUMLATOR_RANK(A2)
 *        =SUMLATOR_TECH(A2)
 *        =SUMLATOR_SECURITY(A2)
 *        =SUMLATOR_DMARC(A2)
 *        =SUMLATOR_INFRA(A2)
 *        =SUMLATOR_BACKLINKS(A2)
 *        =SUMLATOR_BULK(A2:A100)
 */

var SUMLATOR_API_ORIGIN = 'https://sumlator.com';
var SUMLATOR_API_BASE = SUMLATOR_API_ORIGIN + '/api/v1/domain/';
var SUMLATOR_BULK_URL = SUMLATOR_API_ORIGIN + '/api/v1/bulk';
var SUMLATOR_EXPLORE_URL = SUMLATOR_API_ORIGIN + '/api/v1/explore';
var SUMLATOR_CACHE_TTL_SEC = 21600; // 6 hours
var SUMLATOR_BULK_CHUNK_SIZE = 500;

function _sumlatorNormalizeDomain(raw) {
  if (raw === null || raw === undefined) return '';
  var s = String(raw).trim().toLowerCase();
  if (!s) return '';
  s = s.replace(/^https?:\/\//, '').split('/')[0].split('?')[0].split('#')[0];
  s = s.replace(/:\d+$/, '').replace(/\.+$/, '');
  while (s.indexOf('www.') === 0) {
    s = s.slice(4);
  }
  if (!s || s.length > 253 || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)) {
    return '';
  }
  return s;
}

function _sumlatorGetCache() {
  try {
    return CacheService.getScriptCache();
  } catch (e) {
    return null;
  }
}

function _sumlatorCacheGetAll(cache, keys) {
  if (!cache || !keys.length) return {};
  if (typeof cache.getAll === 'function') {
    try {
      return cache.getAll(keys) || {};
    } catch (e) {}
  }
  var out = {};
  for (var i = 0; i < keys.length; i++) {
    try {
      var val = cache.get(keys[i]);
      if (val !== null && val !== undefined) out[keys[i]] = val;
    } catch (e) {}
  }
  return out;
}

function _sumlatorCachePutAll(cache, entries) {
  if (!cache) return;
  try {
    if (typeof cache.putAll === 'function') {
      cache.putAll(entries, SUMLATOR_CACHE_TTL_SEC);
      return;
    }
    for (var key in entries) {
      if (Object.prototype.hasOwnProperty.call(entries, key)) {
        cache.put(key, entries[key], SUMLATOR_CACHE_TTL_SEC);
      }
    }
  } catch (e) {}
}

function _sumlatorFetchProfile(rawDomain) {
  var domain = _sumlatorNormalizeDomain(rawDomain);
  if (!domain) return { ok: true, found: false, data: null };

  var cache = _sumlatorGetCache();
  var cacheKey = 'sumlator_v2_profile_' + domain;
  if (cache) {
    var cached = cache.get(cacheKey);
    if (cached) {
      try {
        return { ok: true, found: true, data: JSON.parse(cached) };
      } catch (e) {}
    }
  }

  var resp = UrlFetchApp.fetch(SUMLATOR_API_BASE + encodeURIComponent(domain), {
    muteHttpExceptions: true,
    headers: { Accept: 'application/json' },
  });
  var code = resp.getResponseCode();
  if (code === 404) {
    return { ok: true, found: false, data: null };
  }
  if (code !== 200) {
    return { ok: false, found: false, data: null, error: 'HTTP ' + code };
  }

  var text = resp.getContentText();
  if (!text) {
    return { ok: false, found: false, data: null, error: 'Empty response' };
  }
  var parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { ok: false, found: false, data: null, error: 'Invalid JSON' };
  }

  if (cache && text.length <= 95000) {
    try {
      cache.put(cacheKey, text, SUMLATOR_CACHE_TTL_SEC);
    } catch (e) {}
  }
  return { ok: true, found: true, data: parsed };
}

function _sumlatorCompactBulkItem(item) {
  return {
    domain: item.domain,
    global_rank: item.global_rank || null,
    security_grade: item.security_grade || null,
    has_spf: typeof item.has_spf === 'boolean' ? item.has_spf : null,
    has_dmarc: typeof item.has_dmarc === 'boolean' ? item.has_dmarc : null,
    cdn_provider: item.cdn_provider || null,
    hosting_provider: item.hosting_provider || null,
    tech_stack: Array.isArray(item.tech_stack) ? item.tech_stack.slice(0, 8) : [],
    ref_subnets: typeof item.ref_subnets === 'number' ? item.ref_subnets : null,
  };
}

function _sumlatorFetchBulkChunk(chunk, cache) {
  var resp = UrlFetchApp.fetch(SUMLATOR_BULK_URL, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    headers: { Accept: 'application/json' },
    payload: JSON.stringify({ domains: chunk }),
  });
  var code = resp.getResponseCode();
  if (code !== 200) {
    return { ok: false, error: 'HTTP ' + code, items: {} };
  }

  var payload = null;
  try {
    payload = JSON.parse(resp.getContentText());
  } catch (e) {
    return { ok: false, error: 'Invalid JSON', items: {} };
  }
  if (!payload || !Array.isArray(payload.results)) {
    return { ok: false, error: 'Invalid response', items: {} };
  }

  var items = {};
  var toCache = {};
  for (var k = 0; k < payload.results.length; k++) {
    var item = payload.results[k];
    if (!item || !item.domain) continue;
    var compact = _sumlatorCompactBulkItem(item);
    items[item.domain] = compact;
    toCache['sumlator_v2_bulk_' + item.domain] = JSON.stringify(compact);
  }
  if (cache && Object.keys(toCache).length > 0) {
    _sumlatorCachePutAll(cache, toCache);
  }
  return { ok: true, items: items };
}

function _sumlatorFetchBulkSingle(rawDomain) {
  var domain = _sumlatorNormalizeDomain(rawDomain);
  if (!domain) return { ok: true, found: false, item: null };

  var cache = _sumlatorGetCache();
  var key = 'sumlator_v2_bulk_' + domain;
  if (cache) {
    var raw = cache.get(key);
    if (raw) {
      try {
        return { ok: true, found: true, item: JSON.parse(raw) };
      } catch (e) {}
    }
  }

  var res = _sumlatorFetchBulkChunk([domain], cache);
  if (!res.ok) {
    return { ok: false, found: false, item: null, error: res.error };
  }
  var foundItem = res.items[domain] || null;
  return { ok: true, found: Boolean(foundItem), item: foundItem };
}

function _sumlatorFormatEmailPosture(hasSpf, hasDmarc) {
  if (hasSpf === true && hasDmarc === true) return 'SPF + DMARC';
  if (hasSpf === true) return hasDmarc === false ? 'SPF only' : 'SPF (DMARC not checked)';
  if (hasDmarc === true) return hasSpf === false ? 'DMARC only' : 'DMARC (SPF not checked)';
  if (hasSpf === false && hasDmarc === false) return 'Missing';
  return 'Not checked';
}

/**
 * Returns the Sumlator Global Rank for a domain.
 * @param {string} domain Domain or URL (e.g. "github.com")
 * @return {number|string} Global rank integer, "Unranked", or "Error: ..."
 * @customfunction
 */
function SUMLATOR_RANK(domain) {
  var res = _sumlatorFetchProfile(domain);
  if (!res.ok) return 'Error: ' + res.error;
  if (!res.found || !res.data || !res.data.global_rank) return 'Unranked';
  return Number(res.data.global_rank);
}

/**
 * Returns detected technologies (comma-separated) for a domain.
 * @param {string} domain Domain or URL
 * @return {string} Detected tech stack
 * @customfunction
 */
function SUMLATOR_TECH(domain) {
  var res = _sumlatorFetchProfile(domain);
  if (!res.ok) return 'Error: ' + res.error;
  var data = res.data;
  var stack =
    (data && data.search_index && Array.isArray(data.search_index.tech_stack) && data.search_index.tech_stack) ||
    [];
  return stack.length ? stack.join(', ') : '—';
}

/**
 * Returns SPF & DMARC email authentication posture for a domain.
 * @param {string} domain Domain or URL
 * @return {string} "SPF + DMARC", "SPF only", "DMARC only", "Missing", "Not checked", or "Error: ..."
 * @customfunction
 */
function SUMLATOR_DMARC(domain) {
  var res = _sumlatorFetchProfile(domain);
  if (!res.ok) return 'Error: ' + res.error;
  var tech = res.data && res.data.tech ? res.data.tech : null;
  if (!tech) return 'Unscanned';
  return _sumlatorFormatEmailPosture(tech.has_spf, tech.has_dmarc);
}

/**
 * Returns the HTTP security header grade (A+..F) for a domain via /api/v1/bulk (6h cached).
 * @param {string} domain Domain or URL
 * @return {string} Grade, "—", or "Error: ..."
 * @customfunction
 */
function SUMLATOR_SECURITY(domain) {
  var res = _sumlatorFetchBulkSingle(domain);
  if (!res.ok) return 'Error: ' + res.error;
  var g = res.item && res.item.security_grade ? String(res.item.security_grade).trim() : '';
  return g || '—';
}

/**
 * Returns infrastructure providers (CDN / DNS / Email / ASN) for a domain.
 * @param {string} domain Domain or URL
 * @return {string} Infrastructure summary
 * @customfunction
 */
function SUMLATOR_INFRA(domain) {
  var res = _sumlatorFetchProfile(domain);
  if (!res.ok) return 'Error: ' + res.error;
  var data = res.data;
  if (!data) return '—';
  var parts = [];
  var tech = data.tech || {};
  var infra = data.infra_intel || {};
  if (tech.cdn_provider) parts.push('CDN: ' + tech.cdn_provider);
  if (tech.dns_provider) parts.push('DNS: ' + tech.dns_provider);
  if (tech.email_provider) parts.push('Email: ' + tech.email_provider);
  if (infra.peeringdb && infra.peeringdb.name) {
    parts.push('ASN: ' + (infra.asn ? 'AS' + infra.asn + ' ' : '') + infra.peeringdb.name);
  } else if (infra.asn) {
    parts.push('ASN: AS' + infra.asn);
  }
  return parts.length ? parts.join(' | ') : '—';
}

/**
 * Returns inbound referring domains count (Common Crawl 126.1M graph or OPR referring domains).
 * @param {string} domain Domain or URL
 * @return {number|string} Referring domains count, "—", or "Error: ..."
 * @customfunction
 */
function SUMLATOR_BACKLINKS(domain) {
  var res = _sumlatorFetchProfile(domain);
  if (!res.ok) return 'Error: ' + res.error;
  var data = res.data;
  if (!data) return '—';
  if (typeof data.cc_in_degree === 'number' && data.cc_in_degree >= 0) {
    return Number(data.cc_in_degree);
  }
  if (typeof data.opr_ref_domains === 'number' && data.opr_ref_domains >= 0) {
    return Number(data.opr_ref_domains);
  }
  return '—';
}

function _sumlatorBulkRowFromItem(item) {
  if (!item) {
    return ['Unranked', '—', 'Unscanned', '—', '—', '—'];
  }
  var rank = item.global_rank ? Number(item.global_rank) : 'Unranked';
  var grade = item.security_grade ? String(item.security_grade).trim() : '—';
  var emailAuth = _sumlatorFormatEmailPosture(item.has_spf, item.has_dmarc);
  var cdn = item.cdn_provider || item.hosting_provider || '—';
  var stack = Array.isArray(item.tech_stack) && item.tech_stack.length ? item.tech_stack.slice(0, 6).join(', ') : '—';
  var refSubnets = typeof item.ref_subnets === 'number' ? Number(item.ref_subnets) : '—';
  return [rank, grade, emailAuth, cdn, stack, refSubnets];
}

/**
 * Batch-enriches a range of domains (e.g. A2:A100) using a single POST /api/v1/bulk request
 * with 6-hour CacheService caching (cache.getAll + cache.putAll) instead of 100 individual HTTP calls.
 * Returns 6 columns per row: [Global Rank, Security Grade, Email Auth, CDN/Host, Tech Stack, Ref Subnets].
 *
 * @param {Array<Array<string>>|string} domainRange Range of domains (e.g. A2:A100)
 * @param {boolean=} includeHeader Optional: set TRUE to prepend column headers (default FALSE)
 * @return {Array<Array<string|number>>} 2D array aligned with input rows
 * @customfunction
 */
function SUMLATOR_BULK(domainRange, includeHeader) {
  var rows = Array.isArray(domainRange) ? domainRange : [[domainRange]];
  var normalizedRows = [];
  var uniqueDomains = [];
  var seen = {};

  for (var i = 0; i < rows.length; i++) {
    var cellVal = Array.isArray(rows[i]) ? rows[i][0] : rows[i];
    var norm = _sumlatorNormalizeDomain(cellVal);
    normalizedRows.push(norm);
    if (norm && !seen[norm]) {
      seen[norm] = true;
      uniqueDomains.push(norm);
    }
  }

  var cache = _sumlatorGetCache();
  var resolvedMap = {};
  var errorMap = {};
  var uncached = [];

  var cacheKeys = [];
  for (var j = 0; j < uniqueDomains.length; j++) {
    cacheKeys.push('sumlator_v2_bulk_' + uniqueDomains[j]);
  }
  var cachedEntries = _sumlatorCacheGetAll(cache, cacheKeys);

  for (var m = 0; m < uniqueDomains.length; m++) {
    var d = uniqueDomains[m];
    var rawCached = cachedEntries['sumlator_v2_bulk_' + d];
    var hit = null;
    if (rawCached) {
      try {
        hit = JSON.parse(rawCached);
      } catch (e) {
        hit = null;
      }
    }
    if (hit) {
      resolvedMap[d] = hit;
    } else {
      uncached.push(d);
    }
  }

  // Fetch all uncached domains in chunks of 500 via POST /api/v1/bulk
  for (var start = 0; start < uncached.length; start += SUMLATOR_BULK_CHUNK_SIZE) {
    var chunk = uncached.slice(start, start + SUMLATOR_BULK_CHUNK_SIZE);
    var res = _sumlatorFetchBulkChunk(chunk, cache);
    if (!res.ok) {
      for (var c = 0; c < chunk.length; c++) {
        errorMap[chunk[c]] = res.error;
      }
      continue;
    }
    for (var domKey in res.items) {
      if (Object.prototype.hasOwnProperty.call(res.items, domKey)) {
        resolvedMap[domKey] = res.items[domKey];
      }
    }
  }

  var output = [];
  if (includeHeader === true) {
    output.push(['Global Rank', 'Security Grade', 'Email Auth', 'CDN / Host', 'Tech Stack', 'Ref Subnets']);
  }

  for (var r = 0; r < normalizedRows.length; r++) {
    var dom = normalizedRows[r];
    if (!dom) {
      output.push(['', '', '', '', '', '']);
    } else if (errorMap[dom]) {
      output.push(['Error: ' + errorMap[dom], '—', '—', '—', '—', '—']);
    } else {
      output.push(_sumlatorBulkRowFromItem(resolvedMap[dom] || null));
    }
  }

  return output;
}

/**
 * Pull live B2B technographics lead tables directly from Sumlator Explorer (/api/v1/explore).
 * Example: =SUMLATOR_EXPLORE("tech:shopify country:DE", 25, TRUE)
 *
 * @param {string} query Sumlator Explorer query (e.g. "tech:shopify country:DE", "tech:stripe country:DE")
 * @param {number=} limit Number of domains to return (1..50, default 20)
 * @param {boolean=} includeHeader Pass TRUE to include a header row (default TRUE)
 * @return {Array<Array<*>>} 2D table: [Domain, Global Rank, Country, Security Grade, Email Provider, CDN, Tech Stack]
 * @customfunction
 */
function SUMLATOR_EXPLORE(query, limit, includeHeader) {
  var q = String(query === null || query === undefined ? '' : query).trim();
  if (!q) return [['Error: Provide a Sumlator query (e.g. "tech:shopify country:DE")']];

  var parsedLimit = Number(limit);
  var safeLimit = isFinite(parsedLimit) && parsedLimit >= 1 ? Math.min(50, Math.floor(parsedLimit)) : 20;
  var withHeader = includeHeader !== false;

  var cache = _sumlatorGetCache();
  var cacheKey = 'sumlator_v2_explore_' + safeLimit + '_' + q.slice(0, 140);
  var items = null;

  if (cache) {
    var cached = cache.get(cacheKey);
    if (cached) {
      try {
        items = JSON.parse(cached);
      } catch (e) {
        items = null;
      }
    }
  }

  if (!items) {
    var url = SUMLATOR_EXPLORE_URL + '?q=' + encodeURIComponent(q) + '&limit=' + safeLimit;
    var resp = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      headers: { Accept: 'application/json' },
    });
    var code = resp.getResponseCode();
    if (code !== 200) {
      return [['Error: HTTP ' + code]];
    }
    var text = resp.getContentText();
    var parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return [['Error: Invalid JSON']];
    }
    items = Array.isArray(parsed && parsed.items) ? parsed.items : [];
    if (cache) {
      try {
        var serialized = JSON.stringify(items);
        if (serialized.length <= 95000) {
          cache.put(cacheKey, serialized, SUMLATOR_CACHE_TTL_SEC);
        }
      } catch (e) {}
    }
  }

  var rows = [];
  if (withHeader) {
    rows.push(['Domain', 'Global Rank', 'Country', 'Security Grade', 'Email Provider', 'CDN', 'Tech Stack']);
  }
  for (var i = 0; i < items.length; i++) {
    var it = items[i] || {};
    var stack = Array.isArray(it.tech_stack) ? it.tech_stack.slice(0, 6).join(', ') : '';
    rows.push([
      it.domain || '—',
      it.global_rank !== null && it.global_rank !== undefined ? it.global_rank : '—',
      it.primary_country || '—',
      it.security_grade || '—',
      it.email_provider || '—',
      it.cdn_provider || '—',
      stack || '—',
    ]);
  }
  return rows;
}

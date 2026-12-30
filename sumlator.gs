/**
 * Sumlator Free Google Sheets Domain Intelligence Formulas
 * Source: https://sumlator.com/developers | https://github.com/tqpqpqp/sumlator-sheets
 *
 * Installation (30 seconds):
 *   1. Open Google Sheets -> Extensions -> Apps Script
 *   2. Paste this file and Save
 *   3. Use directly in any cell:
 *        =SUMLATOR_RANK(A2)
 *        =SUMLATOR_TECH(A2)
 *        =SUMLATOR_DMARC(A2)
 *        =SUMLATOR_SECURITY(A2)
 */

var SUMLATOR_API_BASE = 'https://sumlator.com/api/v1/domain/';
var SUMLATOR_CACHE_TTL_SEC = 21600; // 6 hours

function _sumlatorNormalizeDomain(raw) {
  if (!raw) return '';
  var s = String(raw).trim().toLowerCase();
  s = s.replace(/^https?:\/\//, '').split('/')[0].split('?')[0].split('#')[0];
  s = s.replace(/^www\./, '');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(s)) return '';
  return s;
}

function _sumlatorFetchProfile(rawDomain) {
  var domain = _sumlatorNormalizeDomain(rawDomain);
  if (!domain) return null;

  var cache = CacheService.getScriptCache();
  var cacheKey = 'sumlator_v1_' + domain;
  var cached = cache.get(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {}
  }

  var resp = UrlFetchApp.fetch(SUMLATOR_API_BASE + encodeURIComponent(domain), {
    muteHttpExceptions: true,
    headers: { Accept: 'application/json' },
  });
  if (resp.getResponseCode() !== 200) return null;

  var text = resp.getContentText();
  try {
    cache.put(cacheKey, text.slice(0, 95000), SUMLATOR_CACHE_TTL_SEC);
  } catch (e) {}
  return JSON.parse(text);
}

/**
 * Returns the Sumlator Global Rank for a domain.
 * @param {string} domain Domain or URL (e.g. "github.com")
 * @return {number|string} Global rank integer or "Unranked"
 * @customfunction
 */
function SUMLATOR_RANK(domain) {
  var data = _sumlatorFetchProfile(domain);
  if (!data || !data.global_rank) return 'Unranked';
  return Number(data.global_rank);
}

/**
 * Returns detected technologies (comma-separated) for a domain.
 * @param {string} domain Domain or URL
 * @return {string} Detected tech stack
 * @customfunction
 */
function SUMLATOR_TECH(domain) {
  var data = _sumlatorFetchProfile(domain);
  var stack = data && data.tech && Array.isArray(data.tech.tech_stack) ? data.tech.tech_stack : [];
  return stack.length ? stack.join(', ') : '—';
}

/**
 * Returns SPF & DMARC email authentication posture for a domain.
 * @param {string} domain Domain or URL
 * @return {string} "SPF + DMARC", "SPF only", "DMARC only", "Missing", or "Not checked" (that lookup got no answer)
 * @customfunction
 */
function SUMLATOR_DMARC(domain) {
  var data = _sumlatorFetchProfile(domain);
  var tech = data && data.tech ? data.tech : null;
  if (!tech) return 'Unscanned';
  if (tech.has_spf && tech.has_dmarc) return 'SPF + DMARC';
  if (tech.has_spf) return tech.has_dmarc === false ? 'SPF only' : 'SPF (DMARC not checked)';
  if (tech.has_dmarc) return tech.has_spf === false ? 'DMARC only' : 'DMARC (SPF not checked)';
  return tech.has_spf === false && tech.has_dmarc === false ? 'Missing' : 'Not checked';
}

/**
 * Returns the HTTP security header grade (A+..F) for a domain.
 * @param {string} domain Domain or URL
 * @return {string} Grade or "—"
 * @customfunction
 */
function SUMLATOR_SECURITY(domain) {
  var data = _sumlatorFetchProfile(domain);
  var g = data && data.tech && data.tech.security_grade ? String(data.tech.security_grade).trim() : '';
  return g || '—';
}

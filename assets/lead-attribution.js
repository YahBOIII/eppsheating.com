// Shared privacy-safe vocabulary used by the browser and service-request API.
// No cookies, IDs, arbitrary campaign strings, or customer data are collected.
export const SOURCES = new Set(["google","google_business_profile","chatgpt","bing","facebook","instagram","newsletter"]);
export const MEDIUMS = new Set(["cpc","paid_search","paid_social","referral","email","organic","display","search_unclassified"]);
export const CAMPAIGNS = new Set(["heating-repair","ac-repair","emergency-hvac","brand","winter-heating","business-profile"]);
export const PAGES = new Set(["/","/index.html","/services.html","/furnace-repair.html","/boiler-repair.html","/emergency-hvac.html","/ac-repair.html","/service-request.html","/service-areas.html","/about.html","/faq.html","/tips.html","/privacy.html","/cary-hvac.html","/barrington-hvac.html","/crystal-lake-hvac.html"]);

function allowed(set, value) {
  return typeof value === "string" && set.has(value) ? value : "";
}
export function sanitizeAttribution(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = allowed(SOURCES,value.source);
  if (!source) return {};
  const medium = allowed(MEDIUMS,value.medium);
  const campaign = allowed(CAMPAIGNS,value.campaign);
  const landing = allowed(PAGES,value.landing);
  return {source, ...(medium && {medium}), ...(campaign && {campaign}), ...(landing && {landing:landing === "/index.html" ? "/" : landing})};
}

export function getAttribution(rawUrl, referrer, optedOut = false) {
  if (optedOut) return {};
  const url = new URL(rawUrl);
  const params = url.searchParams;
  const tagged = sanitizeAttribution({
    source:params.get("utm_source"), medium:params.get("utm_medium"),
    campaign:params.get("utm_campaign"), landing:params.get("lead_from") || url.pathname
  });
  if (tagged.source) return tagged;
  try {
    const ref = new URL(referrer);
    if (ref.origin === url.origin || !["https:","http:"].includes(ref.protocol)) return {};
    const host = ref.hostname.toLowerCase();
    // Untagged search traffic is not necessarily organic. Never infer paid vs organic.
    const sources = [
      [/^(?:www\.)?google\.(?:com|ca|co\.uk)$/,"google","search_unclassified"],
      [/^(?:www\.)?bing\.com$/,"bing","search_unclassified"],
      [/^(?:[a-z0-9-]+\.)?facebook\.com$/,"facebook","referral"],
      [/^(?:[a-z0-9-]+\.)?instagram\.com$/,"instagram","referral"],
      [/^(?:www\.)?chatgpt\.com$/,"chatgpt","referral"]
    ];
    const match = sources.find(([pattern]) => pattern.test(host));
    if (match) return sanitizeAttribution({source:match[1],medium:match[2],landing:url.pathname});
  } catch (_) { /* No referrer (or invalid URL). */ }
  return {};
}

export function attributedLink(raw, currentUrl, attribution) {
  if (!attribution.source || !raw || raw.startsWith("#")) return null;
  try {
    const url = new URL(raw,currentUrl);
    if (url.origin !== new URL(currentUrl).origin || !PAGES.has(url.pathname)) return null;
    for (const [key,value] of Object.entries({utm_source:attribution.source,utm_medium:attribution.medium,utm_campaign:attribution.campaign,lead_from:attribution.landing})) {
      if (value && !url.searchParams.has(key)) url.searchParams.set(key,value);
    }
    return url.pathname + url.search + url.hash;
  } catch (_) { return null; }
}

/* Cookieless Vercel Web Analytics. No GTM/GA4, consent UI, region calls,
   advertising cookies or persistent visitor IDs. Only production traffic. */
(function () {
  "use strict";
  const production = location.hostname === "eppsheating.com" || location.hostname === "www.eppsheating.com";
  const optedOut = () => {
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" ||
        navigator.doNotTrack === "yes" || window.doNotTrack === "1") return true;
    try { return localStorage.getItem("epps_analytics_consent_v1") === "decline"; }
    catch (_) { return false; }
  };
  const eventNames = new Set(["click_to_call","click_to_text","request_click","form_start","generate_lead","google_reviews_click","leave_review_click","service_select","service_area_select","service_view"]);
  const pageNames = new Set(["home","services","furnace-repair","boiler-repair","emergency-hvac","ac-repair","service-request","areas","about","faq","tips","privacy"]);
  const serviceNames = new Set(["Heating","Air Conditioning","Boiler","Emergency HVAC","Water Heater","Tune-Up","Estimate","Indoor Air Quality","Plumbing & Gas Piping","Electrical","Mini-Splits / Ductless","Ducts & Ventilation","Other"]);
  const placements = new Set(["quick_actions","phone_banner","header","footer","main"]);
  const campaignSources = new Set(["google","chatgpt","bing","facebook","instagram","newsletter"]);
  const campaignMediums = new Set(["cpc","paid_search","paid_social","referral","email","organic","display"]);
  const campaignNames = new Set(["heating-repair","ac-repair","emergency-hvac","brand","winter-heating"]);
  const rawPage = document.body.dataset.page;
  const page = pageNames.has(rawPage) ? rawPage : "other";
  const params = new URLSearchParams(location.search);
  const source = params.get("utm_source");
  const medium = params.get("utm_medium");
  const campaign = params.get("utm_campaign");
  const campaignParams = new URLSearchParams();
  if (campaignSources.has(source)) campaignParams.set("utm_source",source);
  if (campaignMediums.has(medium)) campaignParams.set("utm_medium",medium);
  if (campaignNames.has(campaign)) campaignParams.set("utm_campaign",campaign);
  const measurementEnabled = production && !optedOut();
  window.eppsAnalytics = Object.freeze({ track(name,details) {
    if (!measurementEnabled || optedOut() || !eventNames.has(name)) return;
    const data = {page};
    if (details && serviceNames.has(details.service)) data.service = details.service;
    if (details && placements.has(details.placement)) data.placement = details.placement;
    if (campaignSources.has(source)) data.source = source;
    if (campaignMediums.has(medium)) data.medium = medium;
    if (campaignNames.has(campaign)) data.campaign = campaign;
    // Supported by Vercel Pro and Enterprise. No fake page views are generated.
    window.va("event", {name,data});
  }});
  if (!measurementEnabled) return;
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va("beforeSend", function(event) {
    if (optedOut()) return null;
    try {
      const url = new URL(event.url,location.origin);
      if (url.origin !== location.origin) return null;
      if (!/^\/(?:index\.html|services\.html|furnace-repair\.html|boiler-repair\.html|emergency-hvac\.html|ac-repair\.html|service-request\.html|service-areas\.html|about\.html|faq\.html|tips\.html|privacy\.html)?$/.test(url.pathname)) return null;
      // Vercel includes the external document referrer on its first pageview.
      // Suppress a pageview if that referrer contains arbitrary query strings,
      // fragments or a non-root path rather than forwarding potentially private data.
      if (event.type === "pageview" && document.referrer) {
        const ref = new URL(document.referrer);
        if (ref.origin !== location.origin && (ref.search || ref.hash || ref.pathname !== "/")) return null;
      }
      url.search = "";
      url.hash = "";
      if (campaignSources.has(source)) url.searchParams.set("utm_source",source);
      if (campaignMediums.has(medium)) url.searchParams.set("utm_medium",medium);
      if (campaignNames.has(campaign)) url.searchParams.set("utm_campaign",campaign);
      return {...event,url:url.href};
    } catch (_) { return null; }
  });
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = "/_vercel/insights/script.js";
  document.head.appendChild(script);
  const track = window.eppsAnalytics.track;
  // Keep only approved campaign labels across ordinary internal navigation.
  // No cookie, storage, unique ID, click ID or arbitrary query value is added.
  if (campaignParams.size) {
    document.querySelectorAll("a[href]").forEach(link => {
      const raw = link.getAttribute("href") || "";
      if (!raw || raw.startsWith("#")) return;
      try {
        const url = new URL(raw,location.href);
        if (url.origin !== location.origin || !/^\/(?:index\.html|services\.html|furnace-repair\.html|boiler-repair\.html|emergency-hvac\.html|ac-repair\.html|service-request\.html|service-areas\.html|about\.html|faq\.html|tips\.html|privacy\.html)?$/.test(url.pathname)) return;
        for (const [key,value] of campaignParams) {
          if (!url.searchParams.has(key)) url.searchParams.set(key,value);
        }
        link.setAttribute("href",url.pathname+url.search+url.hash);
      } catch (_) {}
    });
  }
  if (page === "services" || serviceNames.has(document.body.dataset.service)) track("service_view",{service:document.body.dataset.service});
  function placement(link) {
    if (link.closest(".sticky-actions")) return "quick_actions";
    if (link.closest(".phone-band")) return "phone_banner";
    if (link.closest("header,.topbar")) return "header";
    if (link.closest("footer")) return "footer";
    return "main";
  }
  document.addEventListener("click",function(e) {
    const link = e.target instanceof Element && e.target.closest("a[href]");
    if (!link || e.defaultPrevented) return;
    const raw = link.getAttribute("href") || "";
    const where = placement(link);
    if (/^tel:/i.test(raw)) return track("click_to_call",{placement:where,service:document.body.dataset.service});
    if (/^sms:/i.test(raw)) return track("click_to_text",{placement:where,service:document.body.dataset.service});
    let url;
    try { url = new URL(raw,location.href); } catch (_) { return; }
    if (url.origin === location.origin && url.pathname === "/service-request.html") {
      const service = url.searchParams.get("service");
      track("request_click",{placement:where,service});
      if (serviceNames.has(service)) track("service_select",{placement:where,service});
      if (url.searchParams.has("city")) track("service_area_select",{placement:where});
    } else if (url.hostname === "g.page" && url.pathname.endsWith("/review")) {
      track("leave_review_click",{placement:where});
    } else if (url.hostname === "www.google.com" && url.pathname === "/search" && /reviews/i.test(url.searchParams.get("q") || "")) {
      track("google_reviews_click",{placement:where});
    }
  });
  const form = document.querySelector("#serviceForm");
  let formStarted = false;
  if (form) form.addEventListener("input",function() {
    if (!formStarted && !optedOut()) { formStarted = true; track("form_start"); }
  });
})();

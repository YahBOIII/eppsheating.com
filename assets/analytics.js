/* Footer-only analytics choices. Default measurement is limited to verified
   Illinois visitors; unknown/other regions require voluntary opt-in.
   Production traffic only, except explicit Tag Assistant QA. */
(function () {
  "use strict";
  const GTM_ID = "GTM-546VH44R";
  const GA_ID = "G-QGKP5X2LPR";
  const KEY = "epps_analytics_consent_v1";
  const host = location.hostname;
  const production = host === "eppsheating.com" || host === "www.eppsheating.com";
  const previewQA = /^eppsheating-[a-z0-9-]+-yahboiiis-projects\.vercel\.app$/i.test(host)
    && (new URLSearchParams(location.search).has("gtm_debug") || new URLSearchParams(location.search).get("analytics_preview") === "1");
  const pages = new Set(["home","services","service-request","areas","about","faq","tips","privacy"]);
  const eventNames = new Set(["click_to_call","click_to_text","request_click","form_start","generate_lead","google_reviews_click","leave_review_click","service_select","service_area_select","service_view"]);
  const serviceNames = new Set(["Heating","Air Conditioning","Water Heater","Tune-Up","Estimate","Indoor Air Quality","Plumbing & Gas Piping","Electrical","Mini-Splits / Ductless","Ducts & Ventilation","Other"]);
  const page = document.body.dataset.page;
  const pageName = pages.has(page) ? page : "other";
  const route = location.pathname === "/" || location.pathname === "/index.html" ? "/" :
    /^\/(services|service-request|service-areas|about|faq|tips|privacy)\.html$/.test(location.pathname) ? location.pathname : "/";
  // Never use arbitrary query strings, URL fragments, field values or link text as event parameters.
  const safeLocation = "https://www.eppsheating.com" + route;
  let safeReferrer = "";
  try { if (document.referrer) safeReferrer = new URL(document.referrer).origin + "/"; } catch (_) {}
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  const denied = {analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"};
  gtag("consent", "default", denied);
  let choice = null;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "allow" || saved === "decline") choice = saved;
  } catch (_) {}
  const gpc = navigator.globalPrivacyControl === true;
  if (gpc) choice = "decline";
  let started = false;
  let formStarted = false;
  const track = function (name, details) {
    if (choice !== "allow" || !eventNames.has(name)) return;
    const event = {event:name,epps_page:pageName,epps_page_location:safeLocation,epps_page_referrer:safeReferrer,epps_service:null,epps_placement:null};
    if (details && serviceNames.has(details.service)) event.epps_service = details.service;
    if (details && ["quick_actions","phone_banner","header","footer","main"].includes(details.placement)) event.epps_placement = details.placement;
    window.dataLayer.push(event);
  };
  window.eppsAnalytics = Object.freeze({track});
  function enable() {
    if (started || gpc || choice !== "allow") return;
    started = true;
    window["ga-disable-" + GA_ID] = false;
    gtag("consent", "update", {...denied,analytics_storage:"granted"});
    window.dataLayer.push({epps_page:pageName,epps_page_location:safeLocation,epps_page_referrer:safeReferrer,epps_preview:previewQA});
    if (production || previewQA) {
      window.dataLayer.push({"gtm.start":Date.now(),event:"gtm.js"});
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = "https://www.googletagmanager.com/gtm.js?id=" + GTM_ID;
      document.head.appendChild(script);
    }
    if (production) {
      const vercel = document.createElement("script");
      vercel.async = true;
      vercel.referrerPolicy = "no-referrer";
      vercel.src = "https://cdn.vercel-insights.com/v1/script.js";
      document.head.appendChild(vercel);
    }
    if (pageName === "services") track("service_view");
  }
  function clearGoogleCookies() {
    for (const entry of document.cookie.split(";")) {
      const name = entry.split("=")[0].trim();
      if (!/^_ga(?:_|$)/.test(name)) continue;
      document.cookie = name + "=; Max-Age=0; Path=/; SameSite=Lax";
      if (production) document.cookie = name + "=; Max-Age=0; Path=/; Domain=eppsheating.com; SameSite=Lax";
    }
  }
  const panel = document.createElement("section");
  panel.className = "analytics-consent";
  panel.id = "analytics-consent";
  panel.hidden = true;
  panel.setAttribute("aria-labelledby", "analytics-consent-title");
  panel.innerHTML = '<h2 id="analytics-consent-title">Privacy settings</h2><p>Optional website analytics help us understand site usage and service inquiries. Allowing or turning off analytics does not affect your ability to request service.</p><p id="analytics-consent-status" role="status"></p><p><a href="./privacy.html">Privacy Policy</a></p><div class="analytics-consent-actions"><button type="button" data-consent="decline">Turn off analytics</button><button type="button" data-consent="allow">Allow analytics</button><button type="button" data-consent-close>Close</button></div>';
  const footer = document.querySelector("footer .container");
  if (footer) footer.appendChild(panel);
  else document.body.appendChild(panel);
  const status = panel.querySelector("#analytics-consent-status");
  const allowButton = panel.querySelector("[data-consent=allow]");
  const settingsButtons = Array.from(document.querySelectorAll("[data-privacy-settings]"));
  let openedBy = null;
  function updateStatus() {
    status.textContent = gpc ? "Analytics are off because your browser has Global Privacy Control enabled." :
      choice === "allow" ? "Analytics are enabled." : "Analytics are off.";
    allowButton.disabled = gpc;
  }
  function hide() {
    panel.hidden = true;
    settingsButtons.forEach(btn => btn.setAttribute("aria-expanded","false"));
    if (openedBy) openedBy.focus();
  }
  function show(btn) {
    openedBy = btn;
    updateStatus();
    panel.hidden = false;
    settingsButtons.forEach(el => el.setAttribute("aria-expanded","true"));
    panel.querySelector("[data-consent=decline]").focus();
  }
  function save(value) {
    if (value === "allow" && gpc) return;
    const wasActive = started;
    choice = value;
    try { localStorage.setItem(KEY,value); } catch (_) {}
    hide();
    if (value === "allow") enable();
    else {
      window["ga-disable-" + GA_ID] = true;
      clearGoogleCookies();
      // Reload on withdrawal to stop previously loaded optional scripts.
      if (wasActive) location.reload();
    }
  }
  panel.addEventListener("click", function(e) {
    const control = e.target.closest("[data-consent]");
    if (control) save(control.dataset.consent);
    else if (e.target.closest("[data-consent-close]")) hide();
  });
  settingsButtons.forEach(btn => {
    btn.setAttribute("aria-controls",panel.id);
    btn.setAttribute("aria-expanded","false");
    btn.addEventListener("click",function() {
      if (!panel.hidden && openedBy === btn) hide();
      else show(btn);
    });
  });
  // Never open the settings panel automatically. Default-on is limited to
  // verified Illinois traffic; a failed/unknown region check leaves tracking off.
  if (gpc) {
    window["ga-disable-" + GA_ID] = true;
    clearGoogleCookies();
  } else if (choice === "allow") enable();
  else if (choice === "decline") window["ga-disable-" + GA_ID] = true;
  else if (production) {
    window["ga-disable-" + GA_ID] = true;
    fetch("/api/analytics-region", {method:"GET",cache:"no-store",credentials:"same-origin"})
      .then(response => response.ok ? response.json() : null)
      .then(result => {
        if (choice === null && result?.defaultAnalytics === true && !gpc) {
          choice = "allow";
          enable();
          if (!panel.hidden) updateStatus();
        }
      }).catch(() => {});
  }
  function placement(link) {
    if (link.closest(".sticky-actions")) return "quick_actions";
    if (link.closest(".phone-band")) return "phone_banner";
    if (link.closest("header,.topbar")) return "header";
    if (link.closest("footer")) return "footer";
    return "main";
  }
  document.addEventListener("click", function(e) {
    const target = e.target instanceof Element && e.target.closest("a[href]");
    if (!target || e.defaultPrevented) return;
    const raw = target.getAttribute("href") || "";
    const where = placement(target);
    if (/^tel:/i.test(raw)) return track("click_to_call",{placement:where});
    if (/^sms:/i.test(raw)) return track("click_to_text",{placement:where});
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
  if (form) form.addEventListener("input", function() {
    if (!formStarted && choice === "allow") { formStarted = true; track("form_start"); }
  });
  // Synchronize withdrawal across tabs without transmitting an event.
  window.addEventListener("storage", function(e) {
    if (e.key === KEY && e.newValue === "decline") {
      choice = "decline";
      window["ga-disable-" + GA_ID] = true;
      clearGoogleCookies();
      if (started) location.reload();
      else if (!panel.hidden) updateStatus();
    }
  });
})();

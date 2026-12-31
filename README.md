# eppsheating.com

Static marketing site for Epp’s Custom Heating & Air with a Vercel serverless endpoint for online service requests.

## Service request form

The online request page lives at `service-request.html` and submits to `/api/service-request`.

Required Vercel environment variables:

- `SMTP_USER`
- `SMTP_PASSWORD`

Optional environment variables:

- `SMTP_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SERVICE_REQUEST_TO`

If `SERVICE_REQUEST_TO` is not set, service requests are sent to `EppsHeating@gmail.com` by default.

## Local install

Install the serverless dependency before deploying or testing the API:

```bash
npm install
```

## Phase 1 website quality checks

Run locally before opening a PR (no network or SMTP credentials required):

```sh
python3 scripts/check_site.py
node --test tests/*.test.js
node --check assets/site.js
node --check assets/analytics.js
node --check api/service-request.js
```

GitHub Actions checks local links (including fragments, asset and form prefill references), canonical URLs, page metadata, JSON-LD and sitemap consistency. External websites are not live-checked by the deterministic CI workflow.

### Service request attribution

The form accepts a phone number or email, validates the service selection and field sizes, and captures the optional street address, unit, city, state and ZIP Code. The API only sends real email when Vercel identifies the deployment as production. A preview validates the request and reports success without sending mail.

The site carries only allowlisted campaign labels through ordinary same-site links, without cookies, persistent visitor identifiers, ad click IDs, or raw referrer URLs. Supported examples:

- Paid heating search: `?utm_source=google&utm_medium=cpc&utm_campaign=winter-heating`
- Google Business Profile: `?utm_source=google_business_profile&utm_medium=organic&utm_campaign=business-profile`

Approved values are defined in `assets/lead-attribution.js`. The request email includes source, medium, campaign and landing page if available; untagged Google/Bing referrals are marked search-unclassified rather than assumed organic. Direct/unknown or opt-out traffic remains uncategorized. The preview never delivers a real email.

The existing Vercel Analytics custom events still require a supported hosting plan. Email attribution is independent of those events. Phone clicks are not verified phone calls; call attribution and booked/revenue reporting require additional implementation. Honeypot, bounded input, same-origin browser validation and preview safeguards do not provide distributed rate limiting; configure a shared limiter if needed.

Original image assets remain available; the site loads smaller optimized WebP versions.

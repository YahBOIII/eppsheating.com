// Returns a conservative eligibility flag, never a location or IP address.
// Vercel sets these approximate IP-country and region headers.
export default function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("Vercel-CDN-Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({defaultAnalytics:false});
  }
  const country = req.headers["x-vercel-ip-country"];
  const region = req.headers["x-vercel-ip-country-region"];
  const gpc = req.headers["sec-gpc"] === "1";
  return res.status(200).json({defaultAnalytics: !gpc && country === "US" && region === "IL"});
}

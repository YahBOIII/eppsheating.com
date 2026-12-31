import nodemailer from "nodemailer";
import {validateRequest, makeMessage} from "../lib/service-request.js";

const DEFAULT_TO_EMAIL = "EppsHeating@gmail.com";
const MAX_BODY_BYTES = 16 * 1024;
export default async function handler(req, res) {
  res.setHeader("Cache-Control","no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow","POST");
    return res.status(405).json({error:"Method not allowed."});
  }
  // Browser requests must be same-origin. This is not a substitute for rate limiting.
  if (req.headers?.origin) {
    try {
      const origin = new URL(req.headers.origin);
      if (origin.host !== req.headers.host) return res.status(403).json({error:"Unable to submit request."});
    } catch (_) { return res.status(403).json({error:"Unable to submit request."}); }
  }
  let raw, body;
  try {
    raw = typeof req.body==="string" ? req.body : JSON.stringify(req.body);
    if (!raw || Buffer.byteLength(raw,"utf8")>MAX_BODY_BYTES) return res.status(413).json({error:"Request is too large."});
    body = JSON.parse(raw);
  } catch (_) { return res.status(400).json({error:"Invalid service request."}); }
  const {data,error}=validateRequest(body);
  if (error) return res.status(400).json({error});
  // Non-production deployments are safe for testing and never send real customer emails.
  if (process.env.VERCEL_ENV !== "production") {
    return res.status(200).json({message:"Preview test successful. No service email was sent.",preview:true});
  }
  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    return res.status(500).json({error:"Online requests are temporarily unavailable. Please call or text us."});
  }
  const port = Number.parseInt(process.env.SMTP_PORT || "587",10);
  const transporter=nodemailer.createTransport({
    host:process.env.SMTP_HOST || "smtp.gmail.com",
    port:Number.isNaN(port)?587:port,
    secure:process.env.SMTP_SECURE==="true",
    auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD},
    connectionTimeout:10000,
    greetingTimeout:10000,
    socketTimeout:15000
  });
  try {
    await transporter.sendMail({
      from:process.env.SMTP_FROM || process.env.SMTP_USER,
      to:process.env.SERVICE_REQUEST_TO || DEFAULT_TO_EMAIL,
      ...makeMessage(data)
    });
    return res.status(200).json({message:"Your request has been submitted. We’ll contact you soon."});
  } catch (_) {
    // Avoid logging potentially sensitive request or SMTP details.
    console.error("Service request email failed.");
    return res.status(500).json({error:"Unable to submit your request right now. Please call or text us."});
  }
}

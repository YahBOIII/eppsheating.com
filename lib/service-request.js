import {sanitizeAttribution} from "../assets/lead-attribution.js";

export const SERVICES = new Set(["Heating","Boiler","Emergency HVAC","Air Conditioning","Water Heater","Tune-Up","Estimate","Indoor Air Quality","Plumbing & Gas Piping","Electrical","Mini-Splits / Ductless","Ducts & Ventilation","Other"]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FIELDS = {name:100,phone:40,email:254,service:80,address:200,address2:100,city:100,state:50,postalCode:10,description:2000,company:100};
function single(value) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]+/g," ").replace(/\s+/g," ").trim() : "";
}
function multi(value) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"").replace(/\r/g,"").trim() : "";
}
export function escapeHtml(value) {
  return String(value || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
export function validateRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return {error:"Invalid service request."};
  if (Object.entries(MAX_FIELDS).some(([key,max]) => body[key] != null && (typeof body[key] !== "string" || body[key].length > max))) return {error:"Please check the length and format of the information provided."};
  const data = Object.fromEntries(Object.keys(MAX_FIELDS).map(key => [key,key==="description"?multi(body[key]):single(body[key])]));
  if (data.company) return {error:"Unable to submit request."};
  if (!data.name || !SERVICES.has(data.service) || !data.description) return {error:"Please enter your name, select a service and describe the issue."};
  if (!data.phone && !data.email) return {error:"Please provide a phone number or email address so we can contact you."};
  if (data.email && !EMAIL_PATTERN.test(data.email)) return {error:"Please enter a valid email address."};
  if (data.phone && !/^[+\d().\s-]+(?:\s*(?:x|ext\.?)\s*\d{1,6})?$/i.test(data.phone)) return {error:"Please enter a valid phone number."};
  if (data.phone) {
    const digits=data.phone.split(/\s*(?:x|ext\.?)\s*/i)[0].replace(/\D/g,"");
    if (digits.length<10 || digits.length>15) return {error:"Please enter a valid phone number."};
  }
  if (data.postalCode && !/^[0-9]{5}(?:-[0-9]{4})?$/.test(data.postalCode)) return {error:"Please enter a valid 5-digit ZIP Code or ZIP+4."};
  return {data:{...data,attribution:sanitizeAttribution(body.attribution)}};
}
export function makeMessage(data) {
  const a=data.attribution || {};
  const fields=[
    ["Name",data.name],["Phone",data.phone],["Email",data.email],["Service",data.service],
    ["Service address",data.address],["Apartment / suite / unit",data.address2],
    ["City",data.city],["State",data.state],["ZIP Code",data.postalCode],["Description",data.description],
    ["Marketing source",a.source || "Unknown / not captured"],
    ["Medium",a.medium],["Campaign",a.campaign],["Landing page",a.landing]
  ];
  return {
    subject:"New Service Request: "+data.service,
    text:"New Service Request\n\n"+fields.map(([label,value])=>label+": "+(value||"Not provided")).join("\n")+"\n\nSource is a visitor-provided or inferred label, not verified revenue attribution.",
    html:"<h2>New Service Request</h2>"+fields.map(([label,value])=>"<p><strong>"+escapeHtml(label)+":</strong> "+escapeHtml(value||"Not provided").replace(/\n/g,"<br />")+"</p>").join("")+"<p><small>Source is a visitor-provided or inferred label, not verified revenue attribution.</small></p>",
    ...(data.email && {replyTo:data.email})
  };
}

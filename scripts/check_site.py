"""Deterministic offline checks for published HTML, local links, metadata, and JSON-LD."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote, parse_qs
import json, re, sys, xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://eppsheating.com"
PAGES = sorted(ROOT.glob("*.html"))
ERRORS = []
def error(page, message): ERRORS.append(f"{page}: {message}")

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path, self.links, self.ids, self.meta, self.canon, self.schemas = path, [], set(), {}, [], []
        self.title, self.h1, self.mode, self.buf, self.options = "", 0, "", "", set()
        self.in_service = False
        self.feed(path.read_text(encoding="utf-8"))
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            if a["id"] in self.ids: error(self.path.name, f"duplicate id {a['id']}")
            self.ids.add(a["id"])
        if tag == "title": self.mode, self.buf = "title", ""
        if tag == "h1": self.h1 += 1
        if tag == "meta":
            key = a.get("name") or a.get("property")
            if key: self.meta[key] = a.get("content", "")
        if tag == "link" and a.get("rel") == "canonical": self.canon.append(a.get("href",""))
        if tag == "script" and a.get("type") == "application/ld+json": self.mode,self.buf = "schema",""
        for attr in ("href","src","action","poster"):
            if a.get(attr): self.links.append(a[attr])
        if a.get("srcset"):
            self.links.extend(i.strip().split()[0] for i in a["srcset"].split(",") if i.strip())
        if tag == "img" and "alt" not in a: error(self.path.name, "image missing alt text")
        if tag == "select" and a.get("name") == "service": self.in_service = True
        if tag == "option" and self.in_service and a.get("value"): self.options.add(a["value"])
    def handle_data(self, data):
        if self.mode: self.buf += data
    def handle_endtag(self, tag):
        if tag == "title" and self.mode == "title": self.title, self.mode = self.buf.strip(), ""
        if tag == "script" and self.mode == "schema":
            try: self.schemas.append(json.loads(self.buf))
            except ValueError as exc: error(self.path.name, f"invalid JSON-LD: {exc}")
            self.mode = ""
        if tag == "select": self.in_service = False

pages = {p.name:Page(p) for p in PAGES}
canonical = {name: BASE + ("/" if name=="index.html" else "/"+name) for name in pages if name!="contact.html"}
titles, descriptions, external = {}, {}, set()
business_reference = next(s for s in pages["index.html"].schemas if s.get("@type")=="HVACBusiness")
link_count = 0
def check_link(page, raw):
    global link_count
    try: u=urlsplit(raw)
    except ValueError: error(page, f"invalid URL {raw}"); return
    if u.scheme in ("mailto","tel","sms","data"): return
    if u.scheme not in ("","http","https"): error(page,f"unsupported URL {raw}"); return
    if u.netloc and u.netloc not in ("eppsheating.com","www.eppsheating.com"):
        external.add(raw); return
    link_count+=1
    path=unquote(u.path).lstrip("/")
    if not u.path: path=page
    elif not path: path="index.html"
    if path in ("api/service-request",): 
        if not (ROOT/"api/service-request.js").is_file(): error(page,"missing service API")
        return
    target=(ROOT/path).resolve()
    if not target.is_relative_to(ROOT) or not target.is_file(): error(page,f"broken local link {raw}"); return
    if u.fragment and path in pages and unquote(u.fragment) not in pages[path].ids:
        error(page,f"missing fragment {raw}")
    if path=="service-request.html":
        for service in parse_qs(u.query).get("service",[]):
            if service not in pages[path].options: error(page,f"unsupported service prefill {service}")
for name,p in pages.items():
    for href in p.links: check_link(name,href)
    if name=="contact.html": continue
    if p.canon != [canonical[name]]: error(name,"missing/incorrect canonical")
    if p.h1!=1: error(name,f"expected one H1, found {p.h1}")
    for value,seen,label in ((p.title,titles,"title"),(p.meta.get("description",""),descriptions,"description")):
        if not value: error(name,f"missing {label}")
        elif value in seen: error(name,f"duplicate {label} with {seen[value]}")
        else: seen[value]=name
    for key,value in {"og:url":canonical[name],"og:title":p.title,"og:description":p.meta.get("description"),"twitter:title":p.title,"twitter:description":p.meta.get("description")}.items():
        if p.meta.get(key)!=value: error(name,f"{key} does not match page metadata")
    for key in ("og:image","twitter:image"):
        if not p.meta.get(key): error(name,f"missing {key}")
        else: check_link(name,p.meta[key])
    if "noindex" in p.meta.get("robots","").lower(): error(name,"unexpected noindex")
    if name!="privacy.html":
        business=[s for s in p.schemas if s.get("@type")=="HVACBusiness"]
        if len(business)!=1 or business[0].get("@id")!=BASE+"/#business" or business[0].get("url")!=BASE+"/":
            error(name,"missing/inconsistent HVACBusiness identity")
        else:
            for key in ("name","telephone","email","address","areaServed","logo","hasOfferCatalog"):
                if business[0].get(key)!=business_reference.get(key): error(name,f"inconsistent business {key}")
            for key in ("geo","priceRange","aggregateRating","review","openingHours","openingHoursSpecification"):
                if key in business[0]: error(name,f"unverified business property {key}")
    for schema in p.schemas:
        if schema.get("@context")!="https://schema.org" or not schema.get("@type"): error(name,"invalid schema identity")
        if schema.get("@type")=="Service":
            if schema.get("provider",{}).get("@id")!=BASE+"/#business" or schema.get("url")!=canonical[name]: error(name,"inconsistent service schema")
        if schema.get("@type")=="BreadcrumbList":
            for item in schema.get("itemListElement",[]):
                if isinstance(item.get("item"),str): check_link(name,item["item"])
    if name in ("furnace-repair.html","boiler-repair.html","emergency-hvac.html","ac-repair.html","cary-hvac.html","barrington-hvac.html","crystal-lake-hvac.html") and not any(s.get("@type")=="Service" for s in p.schemas): error(name,"missing Service schema")
# Local service pages must be discoverable, correctly identify their service area,
# and retain city-specific request links without inventing separate business locations.
for slug,city in (("cary-hvac","Cary"),("barrington-hvac","Barrington"),("crystal-lake-hvac","Crystal Lake")):
    name=slug+".html"
    if name not in pages:
        error(name,"missing local service page"); continue
    p=pages[name]
    service=[s for s in p.schemas if s.get("@type")=="Service"]
    if len(service)!=1 or service[0].get("areaServed")!={"@type":"City","name":city+", IL"}:
        error(name,"incorrect city-specific Service schema")
    crumbs=[s for s in p.schemas if s.get("@type")=="BreadcrumbList"]
    if len(crumbs)!=1 or [i.get("item") for i in crumbs[0].get("itemListElement",[])]!=[BASE+"/",BASE+"/service-areas.html",canonical[name]]:
        error(name,"incorrect location breadcrumb hierarchy")
    if not any(urlsplit(h).path.lstrip("./")=="service-request.html" and parse_qs(urlsplit(h).query).get("city")==[city] for h in p.links):
        error(name,"missing city-prefilled service request")
    for source in ("index.html","service-areas.html"):
        if not any(urlsplit(h).path.lstrip("./")==name for h in pages[source].links):
            error(source,f"missing contextual link to {name}")
    for script,needle in (("lead-attribution.js",f'"/{name}"'),("analytics.js",f'"{slug}"')):
        if needle not in (ROOT/"assets"/script).read_text(): error(name,f"missing {script} registration")
try:
    root=ET.parse(ROOT/"sitemap.xml")
    locations=[n.text for n in root.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    if len(locations)!=len(set(locations)) or set(locations)!=set(canonical.values()): error("sitemap.xml","does not match the canonical page set")
except Exception as exc: error("sitemap.xml",str(exc))
if f"Sitemap: {BASE}/sitemap.xml" not in (ROOT/"robots.txt").read_text(): error("robots.txt","missing canonical sitemap")
for css in (ROOT/"assets").glob("*.css"):
    for raw in re.findall(r'url\(\s*["\']?([^\s)"\']+)',css.read_text()):
        if raw.startswith(("data:","https:","http:","#")): continue
        if not (css.parent/raw).is_file(): error(css.name,f"missing CSS asset {raw}")
print(f"Checked {len(pages)} HTML files, {link_count} local URL references, metadata, JSON-LD and sitemap. {len(external)} distinct external URLs not live-checked.")
if ERRORS:
    print("\n".join(ERRORS)); sys.exit(1)
print("All static checks passed.")

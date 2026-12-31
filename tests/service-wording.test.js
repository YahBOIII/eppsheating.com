import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read = slug => readFileSync(new URL("../"+slug+".html", import.meta.url), "utf8");
const decode = s => s.replaceAll("&amp;","&");
const core = {
  "ac-repair":"Air Conditioning Repair, Installation & Service",
  "furnace-repair":"Furnace Repair, Installation & Service",
  "boiler-repair":"Boiler Repair, Installation & Service",
  "emergency-hvac":"24/7 Emergency HVAC Service",
};
test("shared service pages distinguish business base from regional coverage",()=>{
  for(const [slug,heading] of Object.entries(core)){
    const body=read(slug);
    assert.equal(decode(body.match(/<h1>(.*?)<\/h1>/s)[1]),heading);
    assert.match(body,/Based in Fox River Grove, IL, we serve Cary, Barrington, Crystal Lake and surrounding communities/);
    const schemas=[...body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x=>JSON.parse(x[1]));
    const service=schemas.find(s=>s["@type"]==="Service");
    assert.equal(service.name,heading);
    assert.equal(service.serviceType,heading);
    assert.equal(service.description,decode(body.match(/<meta name="description" content="([^"]+)"/)[1]));
    assert.equal(service.url,"https://eppsheating.com/"+slug+".html");
    const breadcrumb=schemas.find(s=>s["@type"]==="BreadcrumbList").itemListElement.at(-1);
    assert.equal(breadcrumb.name,body.match(/<span aria-current="page">(.*?)<\/span>/)[1]);
    for(const city of ["Fox River Grove","Cary","Barrington","Crystal Lake"]) assert.ok(service.areaServed.some(a=>a.name===city+", IL"));
  }
});
test("city service cards retain direct service details and city-specific request links",()=>{
  for(const [slug,city] of [["cary","Cary"],["barrington","Barrington"],["crystal-lake","Crystal Lake"]]){
    const body=read(slug+"-hvac");
    for(const [service,page] of [["Air Conditioning","ac-repair"],["Furnace","furnace-repair"],["Boiler","boiler-repair"]]){
      const card=[...body.matchAll(/<article class="panel city-service-card">([\s\S]*?)<\/article>/g)].map(m=>m[1]).find(x=>x.includes("<h3>"+service+" Repair, Installation &amp; Service</h3>"));
      assert.ok(card);
      assert.ok(card.includes('href="./'+page+'.html"'));
      assert.ok(card.includes("city="+encodeURIComponent(city)+"&amp;service="));
    }
  }
});
test("Fox River Grove leads homepage local navigation and points to the local-base hero",()=>{
  const home=read("index");
  assert.match(home,/<section class="stage" id="local-base">/);
  assert.match(home,/Local service: <a href="#local-base">Fox River Grove<\/a> · <a href=".\/cary-hvac.html">Cary<\/a>/);
  assert.match(home,/<h1>HVAC Repair &amp; Installation <span>Based in <b>Fox River Grove<\/b>/);
});

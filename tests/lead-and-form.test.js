import test from "node:test";
import assert from "node:assert/strict";
import {getAttribution, attributedLink, sanitizeAttribution} from "../assets/lead-attribution.js";
import {validateRequest, makeMessage} from "../lib/service-request.js";
const site="https://eppsheating.com";
const base={name:"Test Customer",phone:"847-555-0101",email:"",service:"Ducts & Ventilation",description:"Test only",city:"Cary"};
test("tagged campaign travels to form without changing service or city",()=>{
  const a=getAttribution(site+"/furnace-repair.html?utm_source=google&utm_medium=cpc&utm_campaign=winter-heating&gclid=private-id","");
  assert.deepEqual(a,{source:"google",medium:"cpc",campaign:"winter-heating",landing:"/furnace-repair.html"});
  const link=attributedLink("/service-request.html?service=Heating&city=Cary",site+"/furnace-repair.html",a);
  const url=new URL(link,site);
  assert.equal(url.searchParams.get("service"),"Heating");
  assert.equal(url.searchParams.get("city"),"Cary");
  assert.equal(url.searchParams.has("gclid"),false);
  assert.deepEqual(getAttribution(url.href,site+"/furnace-repair.html"),a);
});
test("untagged search is not claimed as organic; opt-out suppresses campaign",()=>{
  assert.deepEqual(getAttribution(site+"/","https://www.google.com/search?q=private"),{source:"google",medium:"search_unclassified",landing:"/"});
  assert.deepEqual(getAttribution(site+"/?utm_source=google","",true),{});
  assert.deepEqual(getAttribution(site+"/","https://www.google.com.evil.example/"),{});
});
test("unknown labels and arbitrary personal strings are dropped",()=>{
  assert.deepEqual(sanitizeAttribution({source:"google",medium:"person@example.com",campaign:"private",landing:"/customer"}),{source:"google"});
  assert.deepEqual(sanitizeAttribution({source:"bad"}),{});
  assert.equal(attributedLink("https://external.example/",site,{source:"google"}),null);
});
test("one valid contact method is enough and new service is allowed",()=>{
  assert.ok(validateRequest(base).data);
  assert.ok(validateRequest({...base,phone:"",email:"test@example.com"}).data);
  assert.ok(validateRequest({...base,phone:"",email:""}).error);
  assert.ok(validateRequest({...base,phone:"123"}).error);
  assert.ok(validateRequest({...base,email:"invalid"}).error);
  assert.ok(validateRequest({...base,service:"Fake service"}).error);
  assert.ok(validateRequest({...base,description:"x".repeat(2001)}).error);
  assert.ok(validateRequest({...base,company:"bot"}).error);
});
test("email renders city and validated source, escapes content and includes reply-to",()=>{
  const {data}=validateRequest({...base,email:"test@example.com",description:"<script>alert(1)</script>",attribution:{source:"google",medium:"cpc",campaign:"winter-heating",landing:"/furnace-repair.html"}});
  const msg=makeMessage(data);
  assert.match(msg.text,/City: Cary/);
  assert.match(msg.text,/Marketing source: google/);
  assert.match(msg.text,/Landing page: \/furnace-repair.html/);
  assert.match(msg.html,/&lt;script&gt;/);
  assert.doesNotMatch(msg.html,/<script>/);
  assert.equal(msg.replyTo,"test@example.com");
});

test("complete browser-autofilled address is retained in email",()=>{
  const {data}=validateRequest({...base,address:"123 Example Street",address2:"Suite 200",city:"Cary",state:"IL",postalCode:"60013-1234"});
  assert.ok(data);
  const msg=makeMessage(data);
  for (const [label,value] of [["Service address","123 Example Street"],["Apartment / suite / unit","Suite 200"],["City","Cary"],["State","IL"],["ZIP Code","60013-1234"]]) {
    assert.ok(msg.text.includes(label+": "+value));
    assert.ok(msg.html.includes(value));
  }
  assert.ok(validateRequest({...base,postalCode:"60013"}).data);
  assert.ok(validateRequest({...base,postalCode:""}).data);
  assert.ok(validateRequest({...base,postalCode:"ABC"}).error);
  assert.ok(validateRequest({...base,postalCode:"123456"}).error);
});

test("local landing pages preserve original attribution and complete city prefill",()=>{
  for (const [slug, city] of [["cary-hvac","Cary"],["barrington-hvac","Barrington"],["crystal-lake-hvac","Crystal Lake"]]) {
    const landing = "/"+slug+".html";
    const a=getAttribution(site+landing+"?utm_source=google&utm_medium=cpc&utm_campaign=heating-repair","");
    assert.equal(a.landing,landing);
    const next=attributedLink("/furnace-repair.html",site+landing,a);
    const fromService=getAttribution(site+next,site+landing);
    const form=attributedLink("/service-request.html?city="+encodeURIComponent(city)+"&service=Heating",site+next,fromService);
    const url=new URL(form,site);
    assert.equal(url.searchParams.get("city"),city);
    assert.equal(url.searchParams.get("service"),"Heating");
    assert.deepEqual(getAttribution(url.href,site+next),a);
    assert.ok(makeMessage(validateRequest({...base,city,attribution:a}).data).text.includes("Landing page: "+landing));
    assert.equal(attributedLink(landing,site+"/",a).split("?")[0],landing);
  }
});

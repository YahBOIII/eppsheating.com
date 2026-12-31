import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const script=readFileSync(new URL("../assets/analytics.js",import.meta.url),"utf8");
function load(path, host="eppsheating.com"){
  const url=new URL("https://"+host+path+"?utm_source=google&city=private&gclid=private");
  const window={};
  const doc={body:{dataset:{page:path.slice(1,-5)}},referrer:"",createElement:()=>({}),head:{appendChild:()=>{}},addEventListener:()=>{},querySelector:()=>null};
  vm.runInNewContext(script,{window,document:doc,location:url,URL,URLSearchParams,navigator:{},localStorage:{getItem:()=>null}});
  return window;
}
test("city page analytics retain allowlisted source only; previews disabled",()=>{
  for(const slug of ["cary-hvac","barrington-hvac","crystal-lake-hvac"]){
    const path="/"+slug+".html";
    const w=load(path);
    const beforeSend=w.vaq.find(v=>v[0]==="beforeSend")[1];
    const event=beforeSend({type:"pageview",url:"https://eppsheating.com"+path+"?city=private#private"});
    assert.equal(event.url,"https://eppsheating.com"+path+"?utm_source=google");
    w.eppsAnalytics.track("request_click",{placement:"main"});
    const tracked=w.vaq.find(v=>v[0]==="event")[1];
    assert.equal(tracked.data.page,slug);
    assert.equal(beforeSend({type:"pageview",url:"https://eppsheating.com/private.html"}),null);
    const preview=load(path,"preview.vercel.app");
    preview.eppsAnalytics.track("request_click",{placement:"main"});
    assert.equal(preview.vaq,undefined);
  }
});

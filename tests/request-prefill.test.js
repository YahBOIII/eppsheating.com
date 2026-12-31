import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {applyRequestPrefill} from "../assets/request-prefill.js";
import {validateRequest,makeMessage} from "../lib/service-request.js";

function fields(city="", state="", zip="") {
  const input = {
    "#city": {value:city}, "#state": {value:state}, "#postal-code": {value:zip},
    "#service": {value:"",options:[{value:"Heating"},{value:"Boiler"}]},
  };
  return {input, form: {querySelector(id){return input[id];}}};
}
test("city landing links suggest a city and service but leave state and ZIP blank",()=>{
  for(const city of ["Cary","Crystal Lake","Barrington"]){
    const {input,form}=fields();
    applyRequestPrefill(form,"?city="+encodeURIComponent(city)+"&service=Heating");
    assert.equal(input["#city"].value,city);
    assert.equal(input["#service"].value,"Heating");
    assert.equal(input["#state"].value,"");
    assert.equal(input["#postal-code"].value,"");
  }
});
test("prefill preserves an already-entered or saved address and ignores unknown services",()=>{
  const {input,form}=fields("Kenosha","WI","53140");
  applyRequestPrefill(form,"?city=Cary&state=IL&postalCode=60013&service=Unknown");
  assert.equal(input["#city"].value,"Kenosha");
  assert.equal(input["#state"].value,"WI");
  assert.equal(input["#postal-code"].value,"53140");
  assert.equal(input["#service"].value,"");
});
test("plain request and state field have no default state; native address autocomplete remains configured",()=>{
  const {input,form}=fields();
  applyRequestPrefill(form,"");
  assert.equal(input["#state"].value,"");
  assert.equal(input["#city"].value,"");
  const markup=readFileSync(new URL("../service-request.html",import.meta.url),"utf8");
  const state=markup.match(/<input\b[^>]*\bid="state"[^>]*>/)?.[0];
  assert.ok(state);
  assert.doesNotMatch(state,/\b(?:value|placeholder)=/);
  for(const token of ["address-line1","address-line2","address-level2","address-level1","postal-code"]){
    assert.ok(markup.includes('autocomplete="section-service '+token+'"'));
  }
});
test("non-Illinois address is accepted and retained in the email",()=>{
  const {data}=validateRequest({name:"Test",phone:"8475550100",service:"Heating",description:"Test only",address:"123 Example Street",city:"Kenosha",state:"WI",postalCode:"53140"});
  assert.ok(data);
  assert.match(makeMessage(data).text,/State: WI/);
  assert.match(makeMessage(data).text,/ZIP Code: 53140/);
});

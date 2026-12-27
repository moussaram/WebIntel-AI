import test from "node:test";
import assert from "node:assert/strict";
import { parseExtractionJSON, deduplicateRecords } from "../src/lib/extraction.js";

test("parses valid JSON object returned by AI",()=>{
  assert.deepEqual(parseExtractionJSON('{"records":[{"name":"Example"}]}'),{records:[{name:"Example"}]});
});
test("accepts JSON wrapped in markdown fences",()=>{
  assert.deepEqual(parseExtractionJSON('```json\n{"summary":"ok"}\n```'),{summary:"ok"});
});
test("rejects invalid JSON and arrays",()=>{
  assert.throws(()=>parseExtractionJSON("not json"));
  assert.throws(()=>parseExtractionJSON("[1,2]"));
});
test("deduplicates records with same fields regardless of field order",()=>{
  assert.equal(deduplicateRecords([{name:"A",type:"company",meta:{city:"Cotonou",score:1}},{meta:{score:1,city:"Cotonou"},type:"company",name:"A"},{name:"B"}]).length,2);
});

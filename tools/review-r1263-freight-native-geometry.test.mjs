// Pure original map geometry regression. Run with exact archival district JSON and source root.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {reviewFreightGeometry,pin} from "./review-r1263-freight-native-geometry.mjs";
const [rawPath,root]=process.argv.slice(2);
if(!rawPath||!root)throw Error("usage: node test <exact original district JSON> <exact archival source root>");
const names=["city2d-rebuild-district","city2d-rebuild-block","city2d-grid","city2d-map-contract","city2d-rebuild-services","city2d-nation-data","city2d-rebuild-area"];
const rows=await Promise.all(names.map(async n=>{const path="site/"+n+".js";return {path,content:await readFile(join(root,path),"utf8")}}));
const raw=await readFile(rawPath),r=reviewFreightGeometry(raw,pin,rows);
assert.equal(r.candidates.length,6);
assert(r.candidates.every(q=>q.vertical&&q.dimensionalFit&&!q.formalPickup&&q.occupied===null&&q.assignedTo===null));
assert.equal(r.formalPickup,null);assert.equal(r.committable,false);
for(const k of ["district","door","city","model","manifestDigest","revision"])assert.throws(()=>reviewFreightGeometry(raw,{...pin,[k]:"wrong"},rows));
assert.throws(()=>reviewFreightGeometry(Buffer.concat([raw,Buffer.from("\n")]),pin,rows));
assert.throws(()=>reviewFreightGeometry(raw,pin,[]));
assert.throws(()=>reviewFreightGeometry(raw,pin,rows.map((x,i)=>i===0?{...x,content:x.content+"\n"}:x)));
assert.equal(reviewFreightGeometry(raw,{...pin,occupied:false,title:"mock"},rows).committable,false);
console.log("actual 6 native geometric candidates; all 10 negative/non-authority cases passed");

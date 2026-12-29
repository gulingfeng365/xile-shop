// Reuse the original #1261 isolated owner fixture; only change the line
// selection and explicitly assert the new own-seat projection.
// Read-only: no production network/DB/account access.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const sourceRoot=process.env.R895_OWNER_ROOT??fileURLToPath(new URL('../../../',import.meta.url));
const site=path.join(sourceRoot,'site'),prefix=pathToFileURL(site+'/').href;
const manifest=JSON.parse(fs.readFileSync(new URL('./asset-manifest.json',import.meta.url),'utf8')).assets;
const roots=(process.env.R895_ASSET_ROOTS??site).split(':').filter(Boolean);
let embedded=null;
const sha=s=>createHash('sha256').update(s).digest('hex');
if(process.env.R895_WORKER_MAIN){
 const raw=fs.readFileSync(process.env.R895_WORKER_MAIN,'utf8');
 assert.equal(sha(raw),'ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b');
 embedded=new Map([...raw.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(q=>[q[1].replace(/^\//,''),q[2]]));
}
const used=new Set();
registerHooks({
 resolve(spec,ctx,next){if(spec.startsWith('.')&&ctx.parentURL){const url=new URL(spec,ctx.parentURL);if(url.href.startsWith(prefix)&&manifest[url.pathname.slice(site.length+1)])return {url:url.href,shortCircuit:true}}return next(spec,ctx)},
 load(url,ctx,next){if(!url.startsWith(prefix))return next(url,ctx);
 const name=new URL(url).pathname.slice(site.length+1),h=manifest[name];if(!h)return next(url,ctx);
 let s=embedded?.has(name)?gunzipSync(Buffer.from(embedded.get(name),'base64')).toString('utf8'):null;
 if(!s)for(const base of roots)try{const v=fs.readFileSync(path.join(base,name),'utf8');if(sha(v)===h){s=v;break}}catch{}
 assert(s,'MISSING_EXACT '+name);assert.equal(sha(s),h,'asset '+name);used.add(name);return{format:'module',source:s,shortCircuit:true}}
});
const original=path.join(sourceRoot,'development/society/world63-seat-owner-candidate.test.mjs'),base=pathToFileURL(original);
const originalFixture=fs.readFileSync(original,'utf8');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
assert.equal(blob(originalFixture),'7bbb71cf049ee9d80ee3eb1d28d32bbd90d3ce78');
const fleetSource=fs.readFileSync(path.join(sourceRoot,'development/society/world63-bus-fleet.mjs'),'utf8');
assert.equal(blob(fleetSource),'86be6a38d5096debcf2ab18feb3e555b84319399');
assert.equal(sha(fs.readFileSync(path.join(sourceRoot,'development/society/world63-bus-motion.sql'),'utf8')),'6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a');
let s=originalFixture.slice(0,originalFixture.indexOf('/* Ported #333'));
s=s.replace(/from (["'])(\.\.?\/[^"']+)\1/g,(_,q,spec)=>'from '+q+new URL(spec,base).href+q);
s=s.replaceAll('import.meta.url',JSON.stringify(base.href));
function replace(a,b){assert.equal(s.split(a).length,2,'fixture anchor '+a);s=s.replace(a,b)}
replace('apricotLines[5],policy=apricotTiming[5]','apricotLines[1],policy=apricotTiming[1]');
replace('numbers:[6]','numbers:[2]');
replace('fleet(numbers=[6])','fleet(numbers=[2])');
replace("assert.ok(boarded.leaseId);const lease=boarded.leaseId;","assert.ok(boarded.leaseId);assert.match(boarded.seatId,/^v-city:[0-9]+$/);const lease=boarded.leaseId;const seatId=boarded.seatId;");
replace("SELECT boarding_receipt,route_key,cycle,vehicle_id FROM","SELECT boarding_receipt,route_key,cycle,vehicle_id,seat_id FROM");
replace("assert.equal(receipt.route_key,route);","assert.equal(receipt.route_key,route);assert.equal(receipt.seat_id,seatId);");
replace("assert.equal(replay.leaseId,lease);","assert.equal(replay.leaseId,lease);assert.equal(replay.seatId,seatId);");
replace("assert.equal(restored.leaseId,lease);","assert.equal(restored.leaseId,lease);assert.equal(restored.seatId,seatId);assert.equal(restored.cycle,receipt.cycle);");
replace("assert.equal(delivered.state,'walking',JSON.stringify(delivered));","assert.equal(delivered.state,'walking',JSON.stringify(delivered));assert.equal(delivered.seatId,undefined);");
replace("assert.equal(later.cycle,2);","assert.equal(later.cycle,2);assert.match(later.seatId,/^v-city:[0-9]+$/);");
await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
console.log('Exact R895 map assets loaded:',used.size);

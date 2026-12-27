// Cache-key regression using actual packed preimage and current native HTTP.
// It models two browser asset caches (returning and fresh), not a browser
// rendering test; the real Chromium and formal dedicated-account UI test remain separate.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const assetRoot='/world63-assets/';
const sha=x=>createHash('sha256').update(x).digest('hex');
function unpack(source,name){
 const re=new RegExp('"/'+name.replaceAll('.','\\.')+'":"([A-Za-z0-9+/=]+)"','g');
 const entries=[...source.matchAll(re)];assert.equal(entries.length,1,name);
 return gunzipSync(Buffer.from(entries[0][1],'base64')).toString();
}
function ref(content,name){
 const re=new RegExp(name.replaceAll('.','\\.')+'\\?v=[\\w.-]+','g');
 const refs=[...content.matchAll(re)];assert.equal(refs.length,1,name);
 return assetRoot+refs[0][0];
}
function lastDigest(path){return path.match(/-catalog-([0-9a-f]{12})$/)?.[1]}
export async function verifyCatalogCacheChain({origin,opts,freshOpts,baseline,candidate}){
 const before=readFileSync(baseline,'utf8'),after=readFileSync(candidate,'utf8');
 const page='open-world.html',city='city2d.js',society='city2d-society.js',panel='world63-pop-catalog-staffing-ui.js';
 const oldPage=unpack(before,page),oldCity=unpack(before,city),oldSociety=unpack(before,society);
 assert.doesNotMatch(oldSociety,/appendCatalogStaffing/);
 const oldCityURL=ref(oldPage,city),oldSocietyURL=ref(oldCity,society);
 // Seed a returning immutable module cache from the exact prior served bytes.
 const cached=new Map([[oldCityURL,oldCity],[oldSocietyURL,oldSociety]]);
 const urls=[];
 for(const [label,requestOpts,cache] of [['returning',opts,new Map(cached)],['fresh',freshOpts,new Map()]]){
  const response=await fetch(origin+'/open-world?pop-catalog-staffing=1',requestOpts);
  assert.equal(response.status,200,label); const cacheControl=response.headers.get('cache-control')||'';
  // A reload/navigation to the protected query may not reuse unvalidated HTML.
  assert.match(cacheControl,/no-cache|no-store|max-age=0/,label+' HTML cache policy');
  const html=await response.text();assert.match(html,/data-world63-pop-catalog-staffing="1"/);
  const fetched=[];
  async function load(path,name){
   assert.equal(cache.has(path),false,label+' stale module cache hit '+path);
   const res=await fetch(origin+path,requestOpts);assert.equal(res.status,200,path);
   const body=await res.text();assert.equal(sha(body),sha(unpack(after,name)),name);
   assert.equal(lastDigest(path),sha(body).slice(0,12),name+' content-key binding');
   cache.set(path,body);fetched.push(path);return body;
  }
  const newCityURL=ref(html,city);assert.notEqual(newCityURL,oldCityURL);
  const currentCity=await load(newCityURL,city),newSocietyURL=ref(currentCity,society);assert.notEqual(newSocietyURL,oldSocietyURL);
  const currentSociety=await load(newSocietyURL,society);assert.match(currentSociety,/appendCatalogStaffing/);
  const panelURL=ref(currentSociety,panel),panelBody=await load(panelURL,panel);assert.match(panelBody,/mountCatalogStaffing/);
  assert.equal(fetched.length,3);urls.push({label,htmlCacheControl:cacheControl,fetched:3});
 }
 return {warmOldModules:cached.size,graph:urls,actualBrowser:false};
}

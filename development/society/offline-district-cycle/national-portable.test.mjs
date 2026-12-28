import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {openingRoster} from './national-roster.mjs';
import {decodeDistrict} from './national-portable-codec.mjs';
import {familyReader,traceReader} from './national-viewer-reader.mjs';
import {openNationalWorkday} from './national-workday.mjs';

const dir=process.env.NATIONAL_PACKAGE,file=process.env.NATIONAL_VIEWER_DB;
test('portable snapshot reads the same households at both boundaries of all 296 districts',
 {skip:!dir||!file||!process.env.STREET_CHROMIUM},async t=>{
 const {chromium}=process.env.PLAYWRIGHT_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE)):await import('playwright');
 const day=JSON.parse(readFileSync(join(dir,'audit.json'))).day;
 const rows=populationIndexInfo().districts;
 const run=await openNationalWorkday(file,{readOnly:true});
 t.after(()=>run.close());
 const {places}=run.snapshot(day),inspect=familyReader(run,day,places),trace=traceReader(run,day);
 const browser=await chromium.launch({executablePath:process.env.STREET_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:760}});
 const errors=[],sources=new Set();
 const root='http://127.0.0.1:17718/';
 page.on('pageerror',err=>errors.push(err.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 // No listener or live server. Fulfil only exact local files.
 await page.route('**/*',async route=>{
  const url=route.request().url(),name=url.slice(root.length);
  if(!url.startsWith(root)||!/^(index\.html|reader\.js|data\/[0-9]{1,3}\.js)$/.test(name)){
   errors.push(url);
   return route.abort();
  }
  sources.add(name);
  return route.fulfill({path:join(dir,name)});
 });
 await page.goto(root+'index.html');
 assert.deepEqual(errors,[]);
 assert.equal(sources.size,2);
 const read=q=>page.evaluate(async q=>{
  const value=await window.nationalView.read(new URL(q,location.href));
  if(!value.ok)return null;
  return JSON.stringify(await value.json());
 },q);
 const compare=async q=>{
  const fn=q.startsWith('trace?')?trace:inspect;
  const expected=fn(new URLSearchParams(q.split('?')[1]));
  assert.deepEqual(JSON.parse(await read(q)),JSON.parse(JSON.stringify(expected)),q);
 };
 await page.locator('#inspect').click();
 await page.locator('#familyBody').waitFor();
 await page.locator('#findSlot').fill('24999999');
 await page.locator('#findHome button[type=submit]').click();
 await page.locator('#familyJob').getByText(/居民 24999999 ·/).waitFor();
 await page.locator('#follow').click();
 await page.waitForFunction(()=>document.querySelector('#members span')?.textContent==='切换跟随');
 await page.locator('#follow').click();
 await page.locator('#familyClose').click();
 assert.equal(await read('household?slot=0&minute=0'),null);
 assert.equal(await read('household?opening=25000001&minute=600'),null);
 for(const [i,d] of rows.entries()){
  for(const slot of [d.ordinalFirst,d.ordinalLast])await compare('household?slot='+slot+'&minute='+(i*19%1440));
  if(i%31===0)await compare('trace?slot='+d.ordinalFirst);
 }
 let start=1,bus=0;
 for(const p of places){
  const row=rows.find(r=>r.ordinalLast>=start);
  if(p.rides?.length&&bus++===0){
   const slot=row.ordinalFirst+p.rides[0].slots[0];
   await compare('trace?slot='+slot);
   await compare('household?opening='+run.openingPosition(slot).ordinal+'&minute=600');
  }
  if(start===row.ordinalFirst&&start===1)await compare('household?place='+p.id+'&minute=610');
  start+=p.population;
 }
 assert.equal(start,25000001);
 assert.equal(bus,63);
 assert.equal(sources.size,298);
 assert.deepEqual(errors,[]);
 // Wrong district, wrong day and truncated payload must fail closed.
 const compressed=readFileSync(join(dir,'data/0.js'),'utf8').split('"')[1];
 const raw=gunzipSync(Buffer.from(compressed,'base64'));
 const buffer=Uint8Array.from(raw).buffer;
 assert.throws(()=>decodeDistrict(buffer,rows[1],day,openingRoster),/wrong-portable-district/);
 assert.throws(()=>decodeDistrict(buffer,rows[0],day+1,openingRoster),/wrong-portable-district/);
 assert.throws(()=>decodeDistrict(buffer.slice(0,-1),rows[0],day,openingRoster));
});

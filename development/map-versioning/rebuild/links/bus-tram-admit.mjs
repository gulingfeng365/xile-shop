// Build a new private candidate from the reviewed collision-free subset and
// separately pinned admission reports. No files from an unlisted folder
// become active. Unchanged workings keep exactly their previous bytes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {busManifest,busRoot} from './bus-reader.mjs';
import {sealBusRows} from './bus-seal.mjs';
import {cityBusEvidence} from './bus-reschedule.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {verifiedBusBundle} from './bus-increment.mjs';
import {tableCounts} from './bus-subset.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';

const raw=q=>Buffer.from(JSON.stringify(q)),sha=b=>createHash('sha256').update(b).digest('hex');
const ref=(key,b)=>({key,bytes:b.length,digest:sha(b)});
const file=root=>key=>readFileSync(join(root,key));

export function reviewedAdditions(pin,proofs){
  const byId=new Map();
  for(const {read,bytes,digest} of proofs){
    assert.equal(sha(bytes),digest);
    const r=JSON.parse(bytes);
    assert.deepEqual(r.pin,pin);assert.deepEqual(r.errors,[]);
    for(const {hash,...summary} of r.accepted){
      const {id,asset,separation,surrounding}=summary;
      assert.match(id,/^\d{4}$/);assert.ok(!byId.has(id));
      assert.ok(summary.review==='world63-tram-priority-v1'&&separation.ok&&separation.clearanceM>0&&
        Number.isSafeInteger(separation.cycles)&&separation.cycles>0&&surrounding.busM>0&&
        surrounding.otherTramM>0&&surrounding.body.marginM>100);
      const evidence=read('audit/'+id+'.json');
      assert.equal(sha(evidence),hash);
      const item=JSON.parse(evidence);
      assert.deepEqual(summary,item.summary);
      assert.equal(item.result.digest,asset);
      assert.equal(item.result.id,id);assert.equal(item.result.key,summary.key);
      assert.equal(item.result.name,'r-'+id+'.json');
      assert.equal(item.result.adjustment?.basis??item.result.shortTurn?.basis,summary.basis);
      byId.set(id,{read,item,digest});
    }
  }
  assert.ok(byId.size>0);
  return byId;
}

export function mergeTimetables(old,addition,read,extra,write){
  assert.deepEqual(old.pin,addition.pin);assert.equal(old.source,addition.source);
  assert.equal(old.format,addition.format);
  const routes=[...old.routes,...addition.routes].sort((a,b)=>a.key.localeCompare(b.key,'en'));
  assert.equal(new Set(routes.map(r=>r.group)).size,routes.length);
  assert.equal(new Set(routes.map(r=>r.key)).size,routes.length);
  const seen=new Set(),places=new Map(),cities=[];
  for(const [table,source] of [[old,read],[addition,extra]]){
    for(const r of table.cities){
      const data=source(r.key);
      assert.equal(sha(data),r.digest);
      const row=JSON.parse(data);
      assert.equal(row.city,r.city);assert.equal(row.stops.length,r.stops);
      const prior=places.get(r.city)??[];
      for(const s of row.stops){
        assert.ok(!seen.has(s[0]));seen.add(s[0]);prior.push(s);
      }
      places.set(r.city,prior);
    }
  }
  for(const city of [...places.keys()].sort((a,b)=>a-b)){
    const stops=places.get(city),key=busRoot+'c-'+String(city).padStart(2,'0')+'.json';
    const x=stops.map(s=>s[2]),y=stops.map(s=>s[3]);
    const bounds=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
    const b=raw({city,stops});assert.ok(b.length<=1_000_000);
    write(key,b);cities.push({...ref(key,b),city,bounds,stops:stops.length});
  }
  const stats={...old.stats,unavailable:{...old.stats.unavailable}};
  for(const [k,v] of Object.entries(addition.stats))if(k!=='unavailable'){
    assert.ok(Number.isSafeInteger(v)&&v>=0);stats[k]=(stats[k]??0)+v;
  }
  assert.equal(stats.groups,routes.length);assert.equal(stats.stops,seen.size);
  assert.ok(stats.unavailable.clearance>=addition.stats.groups);
  stats.unavailable.clearance-=addition.stats.groups;
  if(!stats.unavailable.clearance)delete stats.unavailable.clearance;
  const m={...old,stats,cities,routes};
  tableCounts(m);
  const bytes=raw(m);assert.ok(bytes.length<=1_000_000);
  write(busManifest,bytes);
  return {manifest:m,anchor:{pin:m.pin,...ref(busManifest,bytes)}};
}

export function admitTramGroups({base,anchor,read,write,proofs,specs}){
  const {m,stops}=verifiedBusBundle(base,anchor);
  const keys=specs.map((s,i)=>i?(s.runs??[s]).map(r=>r.key):null);
  assert.equal(m.source,sha(raw({pin:m.pin,keys})));
  const additions=reviewedAdditions(m.pin,proofs),rows=[],working=[],pending=[];
  for(const r of m.routes){
    assert.match(r.key,/^links\/bus-map\/r-\d{4}\.json$/);
    const data=base(r.key);assert.equal(sha(data),r.digest);assert.equal(data.length,r.bytes);
    write(r.key,data);
  }
  const existing=new Map(m.routes.map(r=>[r.group,r]));
  for(const [i,s] of specs.entries()){
    const id=String(i).padStart(4,'0'),path='survey/'+id+'.json',b=base(path),before=JSON.parse(b);
    assert.ok(before.id===id&&before.key===s.key&&before.source===m.source);
    const approval=additions.get(id);
    if(!approval){
      const retained=existing.get(s.key);
      assert.equal(before.status==='verified',!!retained);
      if(retained)assert.equal(retained.digest,before.digest);
      else pending.push({id,key:s.key,status:before.status,detail:before.detail});
      write(path,b);continue;
    }
    const {item:{result,summary},digest}=approval;
    assert.ok(i>0&&before.status==='clearance'&&before.detail[1]==='tram-clearance'&&!existing.has(s.key));
    assert.equal(before.detail[2].basis,summary.prior);
    assert.equal(before.detail[2].tramCity,summary.city);
    assert.equal(result.source,m.source);assert.equal(result.key,s.key);
    assert.ok(result.stations.every(([siteId])=>!stops.has(siteId)));
    const assets=approval.read('assets/'+id+'.json');
    assert.equal(sha(assets),result.digest);
    write(busRoot+result.name,assets);write(path,raw(result));
    const span=result.shortTurn,runs=keys[i];
    if(span)assert.equal(span.total,runs.length);
    const services=span?runs.slice(span.first,span.end):runs;
    rows.push({id,key:s.key,services,result});
    working.push({approval:digest,...summary});
  }
  assert.equal(rows.length,additions.size);
  const staging=new Map();
  const {manifest:added}=sealBusRows({pin:m.pin,source:m.source,rows,read,write:(k,b)=>staging.set(k,b)});
  const sealed=mergeTimetables(m,added,base,k=>staging.get(k),write);
  const cities=cityBusEvidence(sealed.manifest),files=[sealed.anchor,...sealed.manifest.routes,...sealed.manifest.cities];
  const evidence={anchor:sealed.anchor,prior:anchor,source:m.source,stats:sealed.manifest.stats,cities,
    added:added.stats,proofs:proofs.map(p=>p.digest),working,pending,files:files.length,
    bytes:files.reduce((n,r)=>n+r.bytes,0),largest:Math.max(...files.map(r=>r.bytes))};
  write('links-bus-pin.json',raw(sealed.anchor));
  write('links-bus-evidence.json',raw(evidence));
  return evidence;
}
if(import.meta.main){
  const [input,pin,output,flag,...parts]=process.argv.slice(2);
  assert.ok(input&&pin&&output&&flag==='--admit-tram-priority'&&parts.length>0&&!(parts.length%3),
    'bus-tram-admit.mjs PROTECTED_ROOT PROTECTED_PIN NEW_ROOT --admit-tram-priority [APPROVAL_FOLDER APPROVAL_JSON SHA]...');
  const root=resolve(input),out=resolve(output);
  assert.ok(root!==out&&(!existsSync(out)||!readdirSync(out).length));
  const proofs=[];
  for(let i=0;i<parts.length;i+=3){
    assert.notEqual(resolve(parts[i]),out);
    proofs.push({read:file(parts[i]),bytes:readFileSync(parts[i+1]),digest:parts[i+2]});
  }
  const anchor=JSON.parse(readFileSync(pin));
  assert.deepEqual(anchor.pin,JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url))));
  mkdirSync(join(out,busRoot),{recursive:true});mkdirSync(join(out,'survey'));
  const result=admitTramGroups({base:file(root),anchor,read:file(out),
    write:(k,b)=>writeFileSync(join(out,k),b,{flag:'wx'}),proofs,specs:[silverRightBus,...releasedRegionalGroups()]});
  const {anchor:current,stats,added,bytes,largest,files}=result;
  console.log(JSON.stringify({anchor:current,stats,added,bytes,files}));
}

// Public, locally compiled schedules only. Bind both the service source
// and its navigation fixture to the same immutable national map edition.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sha} from '../artifact.mjs';
import {approved} from './evidence.mjs';
import {cityBuses,activeStops,siteDigest} from './surface-bundle.mjs';
import {compiler} from './surface-cover.mjs';
import {surfaceBounds} from './catchment.mjs';

const read=p=>JSON.parse(readFileSync(p));
export async function linkSources(root=process.env.CORRIDOR_LINK_ROOT??resolve(import.meta.dirname,'../../../..')){
  const digests={};
  const load=async name=>{
    const p=join(root,name);
    digests[name]=sha(readFileSync(p));
    return import(pathToFileURL(p).href);
  };
  const links=name=>load('development/map-versioning/rebuild/links/'+name+'.mjs');
  const site=name=>load('site/city2d-rebuild-link-'+name+'.js');
  const {linksFixture}=await links('fixture'),fixture=await linksFixture();
  assert.deepEqual(fixture.pin,approved);
  const {linkGround}=await links('net');
  const groundAt=linkGround(fixture),tram=await site('tram'),bus=await site('bus');
  const {releasedRegionalGroups,surveyRegionalGroup,auditBusMotion}=await links('bus-survey');
  const {regionalSeparatedRelease}=await load('site/city2d-regional-bus.js');
  const {apricotBus,silverRightBus,surveyBusBerth}=await load('site/city2d-physical-bus.js');
  const {stops}=await load('site/city2d-transit.js');
  const {measuredTile}=await load('site/city2d-rebuild-world.js');
  const {verifyBusStop}=await links('bus');
  const {linkApproachGround}=await site('ground');
  const {checkedGround:ownerGround}=await load('development/map-versioning/rebuild/station-reuse.mjs');
  for(const name of ['ground','streets','physics','air-airport'])await load('site/city2d-rebuild-'+name+'.js');
  const visit=await site('visit'),motion=await site('motion');
  const roster=[null,...releasedRegionalGroups()];
  assert.equal(roster.length,1809);
  const source=sha(JSON.stringify({pin:approved,keys:roster.map(s=>s&&(s.runs??[s]).map(r=>r.key))}));
  return {...fixture,ownerGround,groundAt,tram,bus,visit,motion,linkApproachGround,verifyBusStop,
    source,roster,digests,
    surveyRegionalGroup,auditBusMotion,surveyBusBerth,regionalSeparatedRelease,stops,
    measuredTile,reserved:[apricotBus,silverRightBus,...roster.slice(1)]};
}

export function publicIndex(runtime,busRoot=null,pinDigest=null){
  assert(!!busRoot===!!pinDigest,'supply an independently pinned package or leave both blank for tram only');
  const book=busRoot?cityBuses(busRoot,pinDigest):{stops:new Map(),routes:new Map()};
  if(busRoot)assert.equal(book.source,runtime.source);
  const rows=activeStops(runtime,book),trams=rows.filter(s=>s.mode==='tram');
  assert.equal(trams.length,1386);assert.equal(new Set(trams.map(s=>s.key)).size,63);
  const summary={sealed:book.anchor??null,tramStops:trams.length,tramLines:63,busStops:book.stops.size,
    busGroups:book.routes.size,directory:runtime.roster.length,source:runtime.source,
    stations:siteDigest(rows),digests:runtime.digests};
  return {byDistrict:Map.groupBy(rows,s=>s.district),book,summary};
}

export function localServices(demand,index){
  const rows=index.byDistrict.get(demand.row.district)??[];
  const {atEntry,atExit}=surfaceBounds(demand,rows);
  const options=[];
  for(const a of atEntry)for(const b of atExit){
    if(a.key!==b.key||a.mode!==b.mode||a.siteId===b.siteId)continue;
    options.push({mode:a.mode,key:a.key,origin:a.siteId,destination:b.siteId});
  }
  return {atEntry,atExit,options};
}

export function pairCompiler(runtime,index){
  const stops=new Map(),offer=compiler(runtime,index.book);
  for(const rows of index.byDistrict.values())for(const s of rows)stops.set(s.siteId,s);
  return async({key,mode,origin,destination})=>{
    const a=stops.get(origin),b=stops.get(destination);
    assert(a&&b&&a.district===b.district&&[a,b].every(q=>q.key===key&&q.mode===mode));
    return offer(a,b);
  };
}

import {national,pixelsPerKm} from './city2d-grid.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {openDistrict} from './city2d-rebuild-district.js';
import {expectRevision,requirePin,requireId,buildingPrefix,sameRevision} from './city2d-map-contract.js';
import {createMapUpdates,mapUpdate} from './city2d-map-updates.js';

// Host-provided pin, never a query string or a client-selected revision.
// The host resolves names under one immutable root and owns authorization.
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  b=>b.toString(16).padStart(2,'0')).join('');
function immutable(x){
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){
    Object.freeze(x);
    for(const v of Object.values(x))immutable(v);
  }
  return x;
}
function put(map,id,value) {
  if(map.has(requireId(id)))throw Error('duplicate map id');
  map.set(id,value);
}
const districtId=id=>/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(id);
const sha=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const pinCopy=p=>Object.freeze({...requirePin(p)});
function checkIndex(manifest,pin) {
  expectRevision({...manifest.format,revision:manifest.revision,manifestDigest:pin.manifestDigest},pin);
  if(!national||!sha(manifest.sourceManifestDigest)||!manifest.sourceRevision||
    !Array.isArray(manifest.districts)||manifest.districts.length!==296||
    manifest.seams!==405||!['candidate','approved'].includes(manifest.status))
    throw Error('incomplete national snapshot');
  const districts=new Map(),cities=new Map(),states=new Set(),lines=new Map();
  for(const row of manifest.districts){
    const {id,city,state}=row;
    if(!districtId(id)||!id.startsWith(requireId(city)+'-')||!city.startsWith(requireId(state)+'-')||
       !sha(row.digest)||!sha(row.adminDigest)||!Number.isSafeInteger(row.bytes)||row.bytes<1||
       !Number.isSafeInteger(row.settlements)||row.settlements<1)throw Error('invalid district reference');
    put(districts,id,row);
    if(cities.has(city)&&cities.get(city)!==state)throw Error('inconsistent district hierarchy');
    cities.set(city,state);states.add(state);
    for(const line of row.lines??[])put(lines,line,id);
  }
  if(cities.size!==63||states.size!==12)throw Error('incomplete city or state list');
  return {districts,cities,states,lines};
}
async function verifyDirectory(dir,refs,nextTurn){
  let until=nextTurn?performance.now()+8:0;
  const places=new Map(),doors=new Map(),districts=new Map();
  for(const row of dir){
    const ref=refs.get(row.id);
    if(!ref||!Array.isArray(row.places)||row.places.length!==ref.settlements||
        !Array.isArray(row.doors)||row.doors.length!==ref.summary.housing.legacyBuildings+ref.summary.services.legacyBuildings)
      throw Error('incomplete district directory');
    put(districts,row.id,row);
    for(const id of row.places)put(places,buildingPrefix(id),row.id);
    for(const id of row.doors){
      if(id.startsWith('xlb-'))throw Error('reserved door prefix');
      put(doors,id,row.id);
    }
    // A partially checked index never escapes this function. Workers do not yield.
    if(nextTurn&&performance.now()>=until){await nextTurn();until=performance.now()+8}
  }
  if(districts.size!==refs.size||places.size!==18138)throw Error('incomplete address directory');
  function districtFor(id){
    if(typeof id!=='string')return null;
    if(doors.has(id))return doors.get(id);
    return id.startsWith('xlb-')?places.get(id.slice(0,id.lastIndexOf('-')+1))??null:null;
  }
  return {districtFor,legacy:id=>doors.has(id),districts};
}

export const openMapSnapshot=options=>readSnapshot(options);
async function readSnapshot({pin:given,read,limit=6,cacheBlocks=128,acceptCandidate=false}={},previous) {
  if(!national||typeof read!=='function'||!Number.isSafeInteger(limit)||limit<1||limit>296||
     !Number.isSafeInteger(cacheBlocks)||cacheBlocks<1)
    throw Error('invalid map reader');
  const pin=pinCopy(given);
  // The owner/Worker still runs its original synchronous validator. Browsers
  // may yield between signed-data stages without exposing a partial snapshot.
  const ui=typeof document!=='undefined'&&typeof window!=='undefined';
  const nextTurn=ui?()=>typeof globalThis.scheduler?.yield==='function'?
    globalThis.scheduler.yield():new Promise(resolve=>setTimeout(resolve,0)):null;
  async function sealDownloaded(node) {
    if(!ui)return immutable(node);
    // Only private, freshly JSON-decoded trees reach this path. No cycles,
    // accessors, custom array keys or object identity from active game state.
    // Object.values on large arrays would itself allocate a full duplicate.
    let until=performance.now()+8,units=0;
    const stack=[];
    const visit=x=>{
      if(x===null||typeof x!=='object'||Object.isFrozen(x))return;
      Object.freeze(x);
      stack.push({x,keys:Array.isArray(x)?null:Object.keys(x),i:0});
    };
    visit(node);
    while(stack.length){
      const frame=stack[stack.length-1],{x,keys,i}=frame;
      if(i===(keys?keys.length:x.length)){stack.pop();continue}
      frame.i++;
      visit(x[keys?keys[i]:i]);
      if(++units===256){units=0;if(performance.now()>=until){await nextTurn();until=performance.now()+8}}
    }
    return node;
  }
  async function checked(path,ref,max) {
    const bytes=await read(path,pin);
    if(!(bytes instanceof ArrayBuffer||bytes instanceof Uint8Array)||!bytes.byteLength||bytes.byteLength>max||
       ref.bytes!=null&&bytes.byteLength!==ref.bytes)throw Error('invalid map data length');
    const copy=new Uint8Array(bytes instanceof ArrayBuffer?bytes.slice(0):bytes);
    if(await digest(copy)!==ref.digest)throw Error('map data digest mismatch');
    if(ui)await nextTurn();
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(copy));
  }
  const rawManifest=await checked('manifest.json',{digest:pin.manifestDigest},4*1024*1024);
  const manifest=ui?await sealDownloaded(rawManifest):immutable(rawManifest);
  const {districts,cities,states,lines}=checkIndex(manifest,pin);
  if(manifest.status==='candidate'&&acceptCandidate!==true)throw Error('unapproved map');
  const dir=await checked('directory.json',manifest.directory,32*1024*1024);
  if(ui)await nextTurn();
  const directory=await verifyDirectory(dir,districts,nextTurn);
  const recent=new Map(),pending=new Map();
  function cached(id) {
    const data=recent.get(id);
    if(!data)return null;
    recent.delete(id);recent.set(id,data);
    return data;
  }
  // Scene reuse is a real read of this exact already-verified object.
  // Never reinsert an evicted district or accept a caller-supplied object.
  function touch(id,held) {
    if(!held||recent.get(id)!==held)return false;
    return cached(id)===held;
  }
  function store(id,data) {
    recent.set(id,data);
    while(recent.size>limit)recent.delete(recent.keys().next().value);
    return data;
  }
  // Only the active reader may seed a replacement with already checked
  // districts. Neither external callers nor subscribers can add cache rows.
  if(previous)for(const id of previous.loaded().slice(-limit)){
    if(previous.ref(id)?.digest===districts.get(id)?.digest)store(id,previous.cached(id));
  }
  async function district(id,expected=pin){
    expectRevision(pin,expected);
    const ref=districts.get(id);
    if(!ref)throw Error('unknown district');
    const hit=cached(id);
    if(hit)return hit;
    if(!pending.has(id)){
      const task=checked('districts/'+id+'.json',ref,16*1024*1024).then(async raw=>{
        if(raw.district!==id||raw.state!==ref.state||raw.city!==ref.city||raw.places.length!==ref.settlements||
           raw.legacy.length!==directory.districts.get(id).doors.length||
           raw.legacy.some(([door])=>directory.districtFor(door)!==id)||
           raw.places.some(place=>directory.districtFor(buildingPrefix(place.id)+'1')!==id))
          throw Error('unmatched district contents');
        const sealed=ui?await sealDownloaded(raw):immutable(raw);
        if(ui)await nextTurn();
        return store(id,openDistrict(sealed,{cacheLimit:cacheBlocks,seal:immutable}));
      }).finally(()=>pending.delete(id));
      pending.set(id,task);
    }
    const result=await pending.get(id);
    expectRevision(pin,expected);
    return result;
  }
  const districtAt=(x,y)=>districtAtKm([x/pixelsPerKm,y/pixelsPerKm]);
  return Object.freeze({
    pin,manifest,districtAt,district,districtFor:directory.districtFor,isLegacy:directory.legacy,
    lineDistrict:id=>lines.get(id)??null,
    hierarchy:id=>districts.get(id)?{state:districts.get(id).state,city:districts.get(id).city,district:id}:
      cities.has(id)?{state:cities.get(id),city:id}:states.has(id)?{state:id}:null,
    async locate(door,expected=pin) {
      expectRevision(pin,expected);
      const id=directory.districtFor(door);
      return id?(await district(id,expected)).locate(door):null;
    },
    async at(x,y,expected=pin) {
      expectRevision(pin,expected);
      const id=districtAt(x,y);
      return id?(await district(id,expected)).at(x,y):null;
    },
    // Synchronous game frames use only previously verified districts.
    cached,touch,loaded:()=>[...recent.keys()],ref:id=>districts.get(id)??null
  });
}

// Install a complete replacement atomically. A reader already awaiting a
// district from the old pin must never return it as part of the new world.
export async function createNationalMap(options) {
  const policy={...options};
  let active=await openMapSnapshot(policy),changing=false;
  const updates=createMapUpdates(active.pin);
  async function guarded(key,args,expected) {
    const before=active;
    const result=await before[key](...args,expected);
    expectRevision(active.pin,expected);
    return result;
  }
  async function replace(next,changes,expected) {
    if(changing)throw Error('map update already pending');
    expectRevision(active.pin,expected);
    changing=true;
    let stage;
    try{
      const fresh=await readSnapshot({...policy,pin:next.pin,read:next.read??policy.read},active);
      const add=fresh.manifest.stationReview??fresh.manifest.amendment;
      const undo=active.manifest.stationReview??active.manifest.amendment;
      const forward=add&&sameRevision(active.pin,add.parent);
      const backward=undo&&sameRevision(fresh.pin,undo.parent);
      const recorded=forward?add.changes:backward?
        undo.changes.map(c=>({...c,before:c.after,after:c.before})):null;
      if(!recorded||JSON.stringify(recorded)!==JSON.stringify(changes))
        throw Error('unverified update scope or parent');
      const event=mapUpdate(active.pin,fresh.pin,recorded);
      const affected=new Set(event.districts.map(row=>row.district));
      const dirty=fresh.manifest.districts.filter(row=>active.ref(row.id)?.digest!==row.digest);
      if(!dirty.length||dirty.some(row=>!affected.has(row.id))||[...affected].some(id=>!fresh.ref(id)))
        throw Error('unreported map change');
      if(!sameRevision(active.pin,expected))throw Error('map changed during update');
      // Keep unchanged resident shards. Validate every changed payload before
      // making the new pointer visible to the first subscriber.
      for(const row of dirty)await fresh.district(row.id);
      expectRevision(active.pin,expected);
      // Optional server-only staging happens before the synchronous swap.
      // Refusal or a failed read cannot discard an in-progress journey.
      if(policy.stageMapChange){
        stage=await policy.stageMapChange({previous:active,current:fresh,event});
        expectRevision(active.pin,expected);
        if(typeof stage?.commit!=='function'||typeof stage?.cancel!=='function')
          throw Error('invalid map owner transaction');
        stage.commit();
        stage=null;
      }
      active=fresh;
      return updates.apply(active.pin,recorded,expected);
    }finally{changing=false;stage?.cancel?.()}
  }
  return Object.freeze({
    pin:updates.pin,subscribe:updates.subscribe,replace,view:()=>active,
    district:(id,expected=active.pin)=>guarded('district',[id],expected),
    locate:(id,expected=active.pin)=>guarded('locate',[id],expected),
    at:(x,y,expected=active.pin)=>guarded('at',[x,y],expected)
  });
}

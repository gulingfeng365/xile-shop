// Synthetic residents, not accounts. No client timestamps, profile overrides,
// real demographic inputs or per-election seed enter this module.
import { createHash } from 'node:crypto';

export const SCHEMA = 'c38-census-1';
export const TIERS = Object.freeze(['interactive', 'life', 'political', 'background']);
export const PARTY_POSITIONS = Object.freeze([-.75, -.25, .25, .75]);
export const STATIONS_PER_DISTRICT = 16;
const DAY = 86_400_000, OFFSET = 8 * 3_600_000, LAST = 253402271999999;
const MAX = 99_999_999;
const JOBS = ['零售','制造','物流','公共交通','设计','餐饮','建筑','教育','临床','研究','公共服务','农业','软件','法律','自由职业'];
const EDU = ['学龄前','基础教育','中等教育','职业教育','高等教育','研究生'];
const ROLES = ['resident','volunteer','worker-representative','association','journalist',
               'civil-servant','poll-worker','scholar','organizer','party-member'];
const hash = s => createHash('sha256').update(s,'utf8').digest('hex');
const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
const integer = (x,lo,hi,k) => {
  if (!Number.isSafeInteger(x) || x<lo || x>hi) throw new RangeError(k);
  return x;
};
function text(x,k){
  if (typeof x!=='string' || !/^[A-Za-z0-9:._-]{1,96}$/.test(x)) throw new TypeError(k);
  return x;
}
function keys(x,allowed) {
  if (!x || typeof x!=='object' || Array.isArray(x) || ![Object.prototype,null].includes(Object.getPrototypeOf(x)) ||
    Object.keys(x).some(k=>!allowed.includes(k))) throw new TypeError('unexpected field');
}
function parse(config) {
  keys(config,['seed','epochMs','size','districtCount']);
  let { seed='xile-v1', epochMs=Date.UTC(2026,0,1), size=10_000, districtCount=8 } = config;
  if (Number.isSafeInteger(seed)) seed=String(seed);
  return Object.freeze({seed:text(seed,'seed'), epochMs:integer(epochMs,0,LAST,'epochMs'),
    size:integer(size,1,MAX,'size'), districtCount:integer(districtCount,1,256,'districtCount')});
}
// Counter-based pseudorandom fields. Adding a field or changing iteration order
// cannot shift another resident's draw. The 32-bit mixer isn't a credential.
function mix(x) {
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
const draw=(key,n)=>mix(key+Math.imul(n,0x9e3779b9))/4294967296;
const cidOf=i=>'PN'+String(i+1).padStart(9,'0');
export function indexOfCid(cid) {
  if (typeof cid!=='string' || !/^PN[0-9]{9}$/.test(cid)) throw new TypeError('cid');
  return integer(Number(cid.slice(2))-1,0,MAX-1,'cid');
}
function calendar(ms){
  const d=new Date(ms+OFFSET);
  return [d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()];
}
// Leap-day birthdays use March 1 outside leap years. Dates are already in
// game milliseconds. Never multiply by the world rate a second time.
export function ageAt(birthMs, worldMs) {
  integer(worldMs,0,LAST,'worldMs'); integer(birthMs,-8640000000000000,worldMs,'birthMs');
  const [by,bm,bd]=calendar(birthMs), [y,m,d]=calendar(worldMs);
  return y-by-Number(m<bm || (m===bm && d<bd));
}
function household(i) {
  const pos=i%10;
  return i-pos+(pos===0 ? 0 : pos<=2 ? 1 : pos<=5 ? 3 : 6);
}
function born(personKey, homeKey, head, slot, epoch) {
  const kind=head%10, parent=25+Math.floor(draw(homeKey,1)*40);
  let years;
  if (kind===0) years=19+Math.floor(draw(personKey,2)*70);
  else if (kind===1) years=23+Math.floor(draw(homeKey,1)*59)+(slot ? Math.floor(draw(personKey,2)*9)-4 : 0);
  else if (slot<2) years=parent+(slot ? Math.floor(draw(personKey,2)*9)-4 : 0);
  else years=Math.floor(draw(personKey,2)*Math.min(29,parent-21));
  const [y,m,d]=epoch;
  const month=Math.floor(draw(personKey,3)*12), days=new Date(Date.UTC(2000,month+1,0)).getUTCDate();
  const day=1+Math.floor(draw(personKey,4)*days);
  const year=y-years-Number(month>m || (month===m && day>d));
  // Clamp the *natal* date to a real day. This avoids a later rollover.
  const lim=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return Date.UTC(year,month,Math.min(day,lim))-OFFSET;
}
function canonical(e,config){
  const fields={tier:['cid','tier'], death:['cid'], income:['cid','delta'],
    services:['district','delta'], policy:['district','delta','issue'], participation:['cid','contest']};
  if (!e || !Object.hasOwn(fields,e.kind)) throw new TypeError('unknown event');
  keys(e,['id','kind','worldMs',...fields[e.kind]]);
  const record={id:text(e.id,'id'), kind:e.kind,worldMs:integer(e.worldMs,config.epochMs,LAST,'worldMs')};
  for(const k of fields[e.kind]){
    if (k==='cid') integer(indexOfCid(e.cid),0,config.size-1,'cid');
    if (k==='tier' && !TIERS.includes(e.tier)) throw new TypeError('tier');
    if (k==='district') integer(e.district,0,config.districtCount-1,'district');
    if (k==='delta') integer(e.delta,-100,100,'delta');
    if (k==='issue' && !['education','housing','transport'].includes(e.issue)) throw new TypeError('issue');
    if (k==='contest') text(e.contest,'contest');
    record[k]=e[k];
  }
  return Object.freeze(record);
}
export function createPopulation(config={}, beforeCommit=null) {
  const cfg=parse(config), {size,epochMs,districtCount,seed}=cfg;
  const key=parseInt(hash(SCHEMA+'|'+seed).slice(0,8),16), epoch=calendar(epochMs);
  const seq=new WeakMap(), archive=[], eventsById=new Map(), personEvents=new Map(), regionEvents=new Map();
  const origin=hash(JSON.stringify([SCHEMA,cfg]));
  let fingerprint=origin, lastMs=epochMs;

  function at(index,worldMs){
    integer(index,0,size-1,'index'); integer(worldMs,epochMs,LAST,'worldMs');
    const cid=cidOf(index), head=household(index), slot=index-head;
    const personal=mix(index^key), home=mix(head^key^0x5246b35d);
    const district=Math.floor(draw(home,2)*districtCount);
    const station=district*STATIONS_PER_DISTRICT + Math.floor(draw(home,3)*STATIONS_PER_DISTRICT);
    const birthMs=born(personal,home,head,slot,epoch);
    const level=draw(personal,6);
    let tier=level<.00015 ? TIERS[0] : level<.04 ? TIERS[1] : level<.70 ? TIERS[2] : TIERS[3];
    let deathMs=null, incomeChange=0, pastParticipation=0;
    const history=personEvents.get(cid);
    if (history) for (const event of history){
      if (event.worldMs>worldMs) break;
      if (event.kind==='death') deathMs=event.worldMs;
      if (event.kind==='tier') tier=event.tier;
      if (event.kind==='income') incomeChange+=event.delta/100;
      if (event.kind==='participation') pastParticipation++;
    }
    const age=ageAt(birthMs,deathMs??worldMs);
    const alive=deathMs===null, eligible=alive && age>=18;
    const educ=draw(personal,7);
    const grade=age<6 ? 0 : age<15 ? 1 : age<18 ? 2 :
      educ<.28 ? 2 : educ<.58 || age<22 ? 3 : educ<.92 || age<25 ? 4 : 5;
    const employed=age>=18 && age<65 && !(age<22 && educ>=.58);
    const job=Math.floor(draw(personal,8)*JOBS.length);
    const occupation=age<6 ? '学龄前' : age>=65 ? '退休' : !employed ? '在校' :
      ([7,8,9,13].includes(job) && grade<4 ? JOBS[job%6] : JOBS[job]);
    const income=Math.round((employed ? 1700+draw(personal,9)**2*8800+grade*520 :
      age>=65 ? 1700+draw(personal,9)*2700 : 0)*clamp(1+incomeChange,0,3));
    const salience=draw(personal,10);
    const priority=salience<.34 ? 'housing' : salience<.67 ? 'education' : 'transport';
    const regional=regionEvents.get(district);
    let quality=0, impact=0;
    if (regional) for(const event of regional){
      if(event.worldMs>worldMs || (deathMs!==null && seq.get(event)>seq.get(history.at(-1)))) break;
      if(event.kind==='services') quality+=event.delta/100;
      else impact+=(event.issue===priority ? 1 : .18)*event.delta/100;
    }
    const service=clamp(.25+.5*draw(personal,11)+.32*quality);
    const satisfaction=clamp(.23+.5*draw(personal,12)+.24*(service-.5)+.15*incomeChange+.13*impact);
    const trust=clamp(.13+.65*draw(personal,13)+.21*satisfaction);
    const preference=clamp(draw(personal,14)+draw(personal,15)-1
      +.3*(service-.5)+.10*incomeChange+.12*impact,-1,1);
    const party=draw(personal,16)<.31 ? -1 :
      clamp(Math.floor((preference+1)*2+draw(personal,17)-.5),0,3);
    const turnout=clamp(.14+.5*draw(personal,18)+.20*trust+
      .07*Math.min(1,Math.max(0,age-18)/25)+.04*Math.min(2,pastParticipation)+
      .07*Math.abs(preference),.04,.975);
    let role=eligible && draw(personal,19)<.16 ? ROLES[1+Math.floor(draw(personal,20)*(ROLES.length-1))] : 'resident';
    if (role==='party-member' && party<0) role='volunteer';
    return Object.freeze({type:'npc',cid,index,district,station,birthMs,age,alive,deathMs,eligible,registerable:eligible && tier!=='background',tier,
      household:'HH'+String(head+1).padStart(9,'0'), residence:'D'+district+'-'+(head+1),
      familyRole:head%10===0||head===size-1 ? 'single' : slot>=2 ? 'child' : 'adult',
      contactCid:(index^1)<size ? cidOf(index^1) : null, education:EDU[grade], occupation,
      income,service,priority,party,preference,turnout,trust,satisfaction,role,pastParticipation});
  }
  function apply(input){
    const e=canonical(input,cfg), bytes=JSON.stringify(e);
    if(eventsById.has(e.id)){
      if(JSON.stringify(eventsById.get(e.id))!==bytes) throw new Error('event id conflict');
      return false;
    }
    if(e.worldMs<lastMs) throw new RangeError('event before checkpoint');
    const bucket=e.cid ? personEvents : regionEvents;
    const ptr=e.cid ?? e.district;
    if(e.cid) {
      const current=at(indexOfCid(e.cid),e.worldMs);
      if(!current.alive) throw new Error('resident archived');
      if (e.kind==='participation' && (!current.registerable || bucket.get(ptr)?.some(
        x=>x.kind==='participation' && x.contest===e.contest))) throw new Error('invalid participation');
    }
    const next=hash(fingerprint+'|'+bytes);
    if (beforeCommit) beforeCommit(e,fingerprint,next,archive.length+1);
    if(!bucket.has(ptr)) bucket.set(ptr,[]);
    seq.set(e,archive.length); bucket.get(ptr).push(e); archive.push(e); eventsById.set(e.id,e);
    lastMs=e.worldMs; fingerprint=next;
    return true;
  }
  function history(cid,worldMs){
    const person=at(indexOfCid(cid),worldMs);
    const end=person.alive ? Infinity : seq.get(personEvents.get(cid).at(-1));
    return Object.freeze(archive.filter((e,i)=>i<=end && e.worldMs<=worldMs
      && (e.cid===cid || e.district===person.district)));
  }
  function checkpoint(){
    return Object.freeze({schema:SCHEMA,config:cfg,events:Object.freeze(archive.slice()),fingerprint});
  }
  return Object.freeze({...cfg,origin,get fingerprint(){return fingerprint;},
    get revision(){return archive.length;}, get lastMs(){return lastMs;},
    at,apply,history,checkpoint});
}
export function restorePopulation(stored) {
  keys(stored,['schema','config','events','fingerprint']);
  if(stored.schema!==SCHEMA || !Array.isArray(stored.events)) throw new Error('checkpoint format');
  const pop=createPopulation(stored.config);
  for (const e of stored.events) if(!pop.apply(e)) throw new Error('duplicate in checkpoint');
  if(pop.fingerprint!==stored.fingerprint) throw new Error('checkpoint mismatch');
  return pop;
}

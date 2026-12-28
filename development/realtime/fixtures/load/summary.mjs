// Read-only summaries. One row per observed process, not a weighted
// average of cities or a percentile of percentiles. Keep censored and
// missing measurements explicit. A protocol observation is not a render.
import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {phaseList,slots} from './scenarios.mjs';
const check=(test,why)=>{if(!test)throw Error(why)};
const sum=(xs,fn)=>xs.reduce((s,x)=>s+fn(x),0);
const round=x=>+x.toFixed(3);
const count=(x,k)=>{check(Number.isSafeInteger(x)&&x>=0,k);return x};
export function summary(q){
 const {n,scenario,network,duration,hardware,cpu,wall,rss,revision,server:s,client:c}=q;
 slots(scenario,n);
 check(q.local===true&&/^[a-f0-9]{40}$/.test(revision)&&duration>0&&wall>duration,'invalid observation');
 check(network.rtt>=0&&network.loss>=0&&hardware.node&&hardware.cpu,'missing conditions');
 check(!/"(cookie|token|account|session|actor|login|password|body|headers|url)"\s*:/i.test(JSON.stringify(q)),
  'not an anonymous summary');
 const phases=phaseList(scenario);
 const byPhase=phases.map(k=>{
  const v=c.byPhase[k],a=s.perStage[k];
  check(v&&a,'missing phase');
  for(const h of [v.walking,v.driving,v.turnToPeer,v.recovery,v.farInterval,a.broadcast,...(a.loopGap?[a.loopGap]:[])]){
   count(h.n,'sample count');
   if(h.n)check(h.p50<=h.p95&&h.p95<=h.p99&&h.max>=0,'sample quantiles');
  }
  if(v.observed!==undefined){
   check(v.turns===v.observed+v.reset+v.cutoff+v.unavailable+v.missed&&v.turnToPeer.n===v.observed,'missing turns');
  }
  return {key:k,nearWalk:v.walking,drive:v.driving,turn:v.turnToPeer,far:v.farInterval,peak:v.maxPopulation,
   otherWalk:v.acrossCity,otherTurn:v.crossCityTurn,bytes:a.bytes,broadcast:a.broadcast,loopGap:a.loopGap,
   recovery:v.recovery,delivered:a.delivered,turns:v.turns,observed:v.observed??null,late:v.missed,
   unavailable:v.unavailable??null,cutoff:v.cutoff??null,reset:v.reset??null};
 });
 check(s.checkpointRows===s.ordinaryRows+s.drivingRows&&s.checkpointRows===s.checkpoints.saved,'checkpoints');
 for(const [k,v] of Object.entries(c.disconnects))count(v,k);
 check(c.opens<=c.connections&&c.online<=n&&s.activeAtEnd<=n&&s.peak<=n,'coverage');
 const totalUs=v=>v.user+v.system;
 const headings=byPhase.filter(p=>p.nearWalk.n),drivers=byPhase.filter(p=>p.drive.n);
 const seconds=duration/1000;
 const flags=[];
 if(c.online!==n||s.activeAtEnd!==n)flags.push('coverage');
 if(s.ownershipConflicts||s.mismatches||s.remaining||s.sockets||c.unresolved||s.failed)flags.push('consistency');
 if(c.disconnects.timeout||c.disconnects.denied||s.counters.rejected)flags.push('disconnect');
 if(c.disconnects.unavailable)flags.push('reconnect');
 if(!headings.length||headings.some(p=>p.nearWalk.p50>120||p.nearWalk.p95>180))flags.push('walking');
 if(!drivers.length||drivers.some(p=>p.drive.p50>100))flags.push('driving');
 if(!byPhase.some(p=>p.turn.n)||byPhase.some(p=>p.turn.p95>300))flags.push('remote-data');
 if(s.ordinaryRows>50*seconds)flags.push('checkpoints');
 const problems=new Set(flags),commerce=commerceReport(q,problems);
 if(scenario==='gathering'){
  if(byPhase.some(v=>!v.otherWalk?.n||!v.otherTurn?.n))problems.add('control-sample');
  if(byPhase.some(v=>v.otherWalk?.p50>120||v.otherWalk?.p95>180||v.otherTurn?.p95>300))problems.add('control-delay');
  if(byPhase.find(v=>v.key==='during').peak!==650)problems.add('crowd');
 }
 if(Object.values(c.errors).some(Boolean))problems.add('client-error');
 const audience=c.audience??null;
 if(audience){
  check(commerce&&count(audience.rounds,'audience rounds')&&
   count(audience.transitions,'transitions')>=0,'audience');
  let checks=0;
  for(const phase of [...phases,'final']){
   const record=audience.phase[phase];
   check(record,'missing audience');
   for(const key of ['checks','offline','over','under','missingPartner','outOfScope','wrongIdentity','overlaps',
    'markedOutside','missingMarker','markers','persons','aggregated','maxVisible','maxGap'])count(record[key],key);
   check(record.checks%n===0&&record.offline<=record.checks,'sample count');
   if(phase==='final')check(record.checks===n,'final audience');
   checks+=record.checks;
   if(!record.checks)problems.add('audience-sample');
   if(record.offline||record.missingPartner||record.over||record.under||record.maxGap||record.missingMarker)problems.add('audience');
   if(record.markedOutside||record.wrongIdentity||record.outOfScope||record.overlaps)problems.add('privacy');
  }
  check(checks===audience.rounds*n,'audience sample count');
  if(scenario==='gathering'&&!audience.phase.during.markers)problems.add('markers');
 }
 if(q.sourceVerification){
  const {recordedRevision,tree,files,rawSha256}=q.sourceVerification;
  check(/^[0-9a-f]{8,39}$/.test(recordedRevision)&&revision.startsWith(recordedRevision)&&
   /^[0-9a-f]{40}$/.test(tree)&&/^[0-9a-f]{64}$/.test(rawSha256)&&count(files,'file count')>0,'source verification');
 }
 return {revision,scenario,n,started:q.started,network,hardware,seconds,warmup:q.warmup,
  openRate:round(c.opens/c.connections),peak:c.peakOnline,online:c.online,server:s.activeAtEnd,
  setups:c.connections,rejected:s.counters.rejected,timeout:c.disconnects.timeout??0,
  offline:c.disconnects.offline??0,lateDrive:s.driving?.late??null,reanchored:s.driving?.reanchored??null,
  conflicts:s.ownershipConflicts,mismatches:s.mismatches,remaining:s.remaining,unresolved:c.unresolved,
  rowsPerS:round(s.ordinaryRows/seconds),drivingRowsPerS:round(s.drivingRows/seconds),batches:s.checkpointRequests,
  offeredPerS:round(sum(byPhase,p=>p.delivered)/seconds),wireFrames:c.wireFrames,
  up:c.up,down:c.down,peakQueue:s.queuedPeak,merged:s.counters.coalesced,peakSocket:s.wireBufferedPeak,
  ignoredInFlight:s.oldInputs??null,late:c.late,cores:cpu.averageCores,serverCores:round(totalUs(cpu.serverUs)/1000/wall),
  firstMiB:round(rss.first/1048576),lastMiB:round(rss.last/1048576),peakMiB:round(rss.peak/1048576),
  protocolOnly:true,observations:byPhase,commerce,audience,flags:[...problems]};
}
export function unpack(path){
 const list=JSON.parse(gunzipSync(readFileSync(path)));
 return list.map(summary);
}
export function rows(list){
 const cell=h=>h.n?[h.p50,h.p95,h.p99].join('/'):'—';
 return list.map(r=>{
  const item=key=>r.observations.find(p=>p.key===key);
  const walk=item('walking')??item('during'),drive=item('driving')??item('during');
  const values=[r.revision.slice(0,8),r.scenario,r.n,r.online,cell(walk.nearWalk),cell(drive.drive),cell(walk.turn),
   r.timeout,r.lateDrive??'—',r.mismatches,r.rowsPerS,r.peakMiB,r.cores,r.flags.join(', ')||'—'];
  return '| '+values.join(' | ')+' |';
 }).join('\n');
}
if(import.meta.main){
 const [cmd,...paths]=process.argv.slice(2);
 if(cmd==='pack'){
  const trials=paths.map(p=>JSON.parse(readFileSync(p)));
  check(trials.length&&trials.every(q=>summary(q).protocolOnly),'pack inputs');
  process.stdout.write(gzipSync(JSON.stringify(trials),{level:9}));
 }else if(cmd==='rows')console.log(rows(paths.flatMap(unpack)));
 else if(cmd==='mix')console.log(mixRows(paths.flatMap(unpack)));
 else throw Error('expected pack, rows or mix');
}

// Keep the transaction cohort independent of the display sample. A
// successful transport write or a repeated query is never a new purchase.
function commerceReport(q,flags){
 const {client:{commerce:c},server:{commerce:s},scenario}=q;
 const gathering=scenario==='gathering';
 if(!gathering&&scenario!=='daily'){
  check(!s&&!c,'unexpected business result');return null;
 }
 check(c&&s&&s.db&&s.shops.length===(gathering?2:1),'missing business result');
 for(const k of ['pending','settled','submitted','misrouted','duplicates','late','missed','customers'])count(c[k],k);
 for(const k of ['pending','busy','accepted','replayed','rejected','verified','bought','paid','users'])count(s[k],k);
 for(const k of ['reads','writes','statements','batches','rowsReturned'])count(s.db[k],k);
 check(s.users===150&&c.customers===s.users,'buyer coverage');
 const orders=[];
 for(const phase of phaseList(scenario)){
  for(const city of ['local','crossCity']){
   const v=c.stats[phase]?.[city];
   check(v&&v.latency&&v.query,'missing transaction sample');
   for(const k of ['sent','settled','pending','denied','lookups','missingReplies','recovered','lookupDenials','httpErrors'])count(v[k],k);
   check(v.sent===v.settled+v.pending+v.denied&&v.settled===v.latency.n&&v.query.n===v.settled&&
    v.recovered<=v.settled&&v.lookups>=v.settled,'transaction coverage');
   check(gathering||city==='local'||!v.sent,'extra control city');
   if(v.denied||v.httpErrors||v.lookupDenials)flags.add('transaction-error');
   if((gathering||city==='local')&&!v.sent)flags.add('transaction-sample');
   orders.push({phase,city,...v});
  }
 }
 check(sum(orders,v=>v.sent)===c.submitted&&sum(orders,v=>v.settled)===c.settled&&
  sum(orders,v=>v.pending)===c.pending,'transaction counters');
 for(const shop of s.shops){
  check(count(shop.sold,'inventory')===shop.receipts&&count(shop.credited,'credit')===shop.debited,'owner imbalance');
 }
 check(sum(s.shops,f=>f.sold)===s.bought&&sum(s.shops,f=>f.credited)===s.paid&&s.bought===s.accepted,
  'owner accounting');
 if(c.pending||s.pending||s.busy||s.accepted!==c.settled||s.verified<c.settled)flags.add('unresolved');
 if(c.misrouted||s.rejected||s.replayed)flags.add('business');
 return {orders,sent:c.submitted,settled:c.settled,pending:c.pending,
  recovered:sum(orders,v=>v.recovered),suppressedSuccess:sum(orders,v=>v.missingReplies),
  httpErrors:sum(orders,v=>v.httpErrors),
  late:c.late,duplicates:c.duplicates,misrouted:c.misrouted,authority:s.accepted,
  amount:s.paid,db:s.db,peakQueries:s.high};
}

export function mixRows(list){
 const pct=x=>x.n?[x.p50,x.p95,x.p99].join('/'):'—';
 const trades=v=>v?.sent?[v.settled+'/'+v.sent,v.pending,v.latency.p95??'—'].join(' · '):'—';
 return list.flatMap(q=>{
  const orders=q.commerce?.orders;
  if(!orders)throw Error('mixed trial only');
  return q.observations.map(v=>{
   const local=orders.find(t=>t.phase===v.key&&t.city==='local');
   const other=orders.find(t=>t.phase===v.key&&t.city==='crossCity');
   return '| '+[q.scenario,v.key,pct(v.nearWalk),pct(v.drive),pct(v.turn),pct(v.far),
    pct(v.otherWalk),pct(v.otherTurn),trades(local),trades(other),v.peak].join(' | ')+' |';
  });
 }).join('\n');
}

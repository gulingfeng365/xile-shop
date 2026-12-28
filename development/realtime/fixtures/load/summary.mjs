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
  protocolOnly:true,observations:byPhase,flags};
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
 else throw Error('expected pack or rows');
}

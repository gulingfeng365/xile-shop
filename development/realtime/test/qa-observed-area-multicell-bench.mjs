import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const src={protocol:read('../src/protocol.mjs'),access:read('../src/access.mjs'),region:read('../src/region.mjs'),fanout:read('../src/formal-observed-area.mjs')};
const strip=s=>s.replace(/^import .*?;\s*/gm,'').replace(/^export \{[^\n]*\};?\s*$/gm,'').replace(/\bexport\s+(?=(?:async\s+)?(?:const|function|class))/g,'');
const mod=(s,deps,names)=>new Function(...Object.keys(deps),strip(s)+'\nreturn {'+names.join(',')+'};')(...Object.values(deps));
const proto=mod(src.protocol,{},['VERSION','MAX_DOWN','PATH','label','positive','natural','validRoom','decode','generation','Budget','LEASE_MS','HELLO_MS','PING_MS','parseFrame','MAX_UP']);
const access=mod(src.access,proto,['regionKey','validGrant','validPoint','sameActor','basic','inScope']);
const bounds={width:10000000,minY:-10000000,maxY:10000000,cell:6144};

const {Region}=mod(src.region,{...proto,...access},['Region']);
const {createObservedAreaFanout}=mod(src.fanout,{...proto,...access},['createObservedAreaFanout']);
const start=performance.now(),cpu0=process.cpuUsage(),regions=[],data={frames:0,full:0,delta:0,bytes:0,sourceReads:0,fail:0,closed:0},roundTimes=[],mem=[process.memoryUsage().rss];let wall=Date.now();
const N=4,K=250,T=56,interval=285;
for(let k=0;k<N;k++){
 const key='world63@'+'a'.repeat(64)+'|'+k+',0',x0=k*bounds.cell+1500,members=new Map(),pending=new Map(),states=new Map();
 const current=g=>{const q=members.get(g.alias),p=pending.get(g.alias);return [q,p].some(v=>v&&v.version===g.version&&v.handle===g.handle&&v.owner===g.owner&&v.x===g.x&&v.y===g.y&&v.expires===g.expires)};
 const region=new Region({key,bounds,current,now:()=>performance.now(),wall:()=>wall,project:()=>new Map(),maximum:1500,accept:()=>false});
 for(let i=0;i<K;i++){
  const alias='p-'+k+'-'+i,g={world:'world63',epoch:'a'.repeat(64),owner:1,alias,life:1,handle:'h-'+k+'-'+i,expires:wall+2000,version:1,x:x0+i%50,y:100+Math.floor(i/50),room:'street',active:true,allowed:true,vehicle:false};
  members.set(alias,g);const state={scope:null,num:0,items:new Map(),seen:0,wire:null};states.set(alias,state);
  const wire={bufferedAmount:0,send(s){const q=JSON.parse(s);if(q.type==='observed'){data.frames++;data.bytes+=Buffer.byteLength(s);state.seen++;
   if(q.full){data.full++;assert.equal(q.base,0);state.scope=q.scope;state.num=0;state.items.clear()}else{data.delta++;assert.equal(q.scope,state.scope);assert.equal(q.base,state.num)}
   assert.equal(q.number,state.num+1);state.num=q.number;
   for(const a of q.remove)state.items.delete(a);for(const p of q.up)state.items.set(p.alias,p);
  }else if(q.type==='observed-off'){state.scope=null;state.num=0;state.items.clear()}},close(){data.closed++}};state.wire=wire;
  const c=region.connect(g,wire);assert.ok(region.receive(c,JSON.stringify({type:'hello',version:1,last:0})));
 }
 const fan=createObservedAreaFanout({region,bounds,current,wall:()=>wall});regions.push({region,fan,members,pending,states,x0});
}
try{
 for(let t=0;t<T;t++){
  const deadline=start+(t+1)*interval;await new Promise(r=>setTimeout(r,Math.max(0,deadline-performance.now())));wall=Date.now();const before=performance.now();
  for(let k=0;k<N;k++){const z=regions[k],{region,fan,members,pending,states,x0}=z;
   if(t%3===0)for(const [alias,c] of region.members){const prior=members.get(alias),g={...prior,version:prior.version+1,expires:wall+2000};pending.set(alias,g);assert.ok(region.confirm(c,g));members.set(alias,g);pending.delete(alias)}
   if(t%8===0)for(const c of region.members.values())assert.ok(region.receive(c,JSON.stringify({type:'ping',generation:c.generation,last:c.number,nonce:t+1})));
   if(t===28&&k===0){const alias='p-0-249';states.get(alias).wire.bufferedAmount=proto.MAX_DOWN*3}
   const g=members.get('p-'+k+'-0'),reservation=fan.reserve(g);assert.ok(reservation,'reservation '+k+' '+t);
   const views=Array.from({length:20},(_,i)=>({alias:'n-'+k+'-'+i,kind:'npc',x:x0+100+i+(i<2?t:0),y:130,vehicle:false,seq:i<2?t+1:1}));data.sourceReads++;
   assert.ok(fan.publish({grant:g,token:reservation.token,snapshot:{source:'formal-positive-only',complete:false,displayAuthority:false,self:{alias:g.alias,kind:'player',seq:g.version,x:g.x,y:g.y,vehicle:false},views,at:wall,until:Math.min(wall+500,g.expires),scopeDigest:'b'.repeat(64)}}));
   for(const [alias,c] of region.members){const st=states.get(alias);assert.equal(st.items.get(views[0].alias)?.x,views[0].x);assert.equal(st.items.get(views[1].alias)?.seq,views[1].seq)}
   fan.pump();
  }
  roundTimes.push(performance.now()-before);if(t%7===0)mem.push(process.memoryUsage().rss);
 }
 assert.equal(regions.reduce((n,z)=>n+z.region.members.size,0),N*K-1);
 assert.equal(data.closed,1);assert.equal(data.sourceReads,N*T);
 const c=process.cpuUsage(cpu0);roundTimes.sort((a,b)=>a-b);
 console.log(JSON.stringify({fixture:true,allSourceReadsSynthetic:true,production:false,regions:N,connections:N*K,rounds:T,intervalMs:interval,actualWallMs:performance.now()-start,cpuUserMs:c.user/1000,cpuSystemMs:c.system/1000,roundP50:roundTimes[Math.floor(T*.5)],roundP95:roundTimes[Math.floor(T*.95)],roundMax:roundTimes.at(-1),peakRssMiB:Math.max(...mem)/1048576,...data,surviving:N*K-1,unchangedPumpSkips:regions.reduce((n,z)=>n+z.fan.stats.unchangedSkipped,0)}));
}finally{for(const z of regions)z.region.stop()}

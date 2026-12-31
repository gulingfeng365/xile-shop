import readline from 'node:readline';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import vm from 'node:vm';import assert from 'node:assert/strict';
import {serverSteps as profiles} from './world63-g10-police-observed-roster-packed.mjs';
const aliases={"pop-campus-vocational-runtime.mjs":{"identity":"R0","locate":"T0","phase":"f3","map":"w2(f2(d2(0)),0,()=>{})","patrol":"zo"},"pop-retail-pilot-runtime.mjs":{"identity":"S4","locate":"$0","phase":"H2","map":"b0(y0(h0(0)),0,()=>{})","patrol":"vr"},"pop-service-pilot-runtime.mjs":{"identity":"M4","locate":"$0","phase":"M2","map":"x0(g0(y0(0)),0,()=>{})","patrol":"Or"},"pop-catalog-staffing-runtime.mjs":{"identity":"identity","locate":"locate","phase":"routinePhase","map":"expand(region(simulate(0)),0,()=>{})","patrol":"patrolWorker"},"pop-named-market-runtime.mjs":{"identity":"J2","locate":"X2","phase":"F2","map":"W8(Y8(B8(0)),0,()=>{})","patrol":"G6"},"pop-pilot-runtime.mjs":{"identity":"identity","locate":"locate","phase":"routinePhase","map":"expand(region(simulate(0)),0,()=>{})","patrol":"patrolWorker"}};const sha=s=>createHash('sha256').update(s).digest('hex');
const patch=(s,steps)=>{for(const q of steps){assert.equal(s.split(q.before).length,2);s=s.replace(q.before,q.after)}return s};
const reverse=(s,steps)=>{for(const q of [...steps].reverse()){assert.equal(s.split(q.after).length,2);s=s.replace(q.after,q.before)}return s};
async function runtime(code,a){
 const suffix=';export const __rosterTest={identity:'+a.identity+',locate:'+a.locate+',phase:'+a.phase+',map:()=>'+a.map+',patrol:'+a.patrol+'};';
 const m=new vm.SourceTextModule(code+suffix);await m.link(()=>{throw Error('unexpected dependency')});await m.evaluate();return m.namespace.__rosterTest;
}
const equal=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a??null)),JSON.parse(JSON.stringify(b??null)));
async function test(name,src){
 const p=profiles[name];assert.equal(sha(src),p.sha);const candidate=patch(src,p.steps);assert.equal(reverse(candidate,p.steps),src);
 const old=await runtime(src,aliases[name]),next=await runtime(candidate,aliases[name]);
 const roster=(R,city,sector=1)=>Array.from({length:5},(_,slot)=>{const q=R.identity('civic-'+((city*12+sector)*5+slot));if(!q){assert.notEqual(sector,1);return undefined}return {id:q.id,index:q.index,name:q.name,activity:'在岗'};});
 const company=(city,crew,sector=1)=>({city,sector,open:true,sealed:false,crew});
 const list=(city,c,sector=1)=>{const a=[];a[city*12+sector]=c;return a};
 const time=(R,p)=>(180-R.phase(p,0).time+1728)%1728*50000+2000;
 const proj=q=>q&&{id:q.id,room:q.room,x:q.x,y:q.y,role:q.role,patrol:q.patrol};
 let cases=0,patrols=0,civilians=0;
 for(const city of [1,0]){
  const q=old.identity('civic-'+(city*60+6)),at=time(old,q),room='district-'+city+'-1:1',entries=roster(old,city),full=list(city,company(city,entries));const wo=old.map(),wn=next.map();
  const oldMissing=old.locate(wo,q,at,[],{},false,true);assert.equal(oldMissing?.id,q.id,name+' old observed ghost');assert.equal(oldMissing.room,room);
  assert.equal(next.locate(wn,q,at,[],{},false,true),undefined);
  const preview=next.locate(wn,q,at,[],{},false,false);assert.equal(preview?.id,q.id);assert.equal(preview.room,room);assert.equal(preview.patrol,undefined);
  const before=old.locate(wo,q,at,full,{},false,true),after=next.locate(wn,q,at,full,{},false,true);
  equal(proj(after),proj(before));assert.equal(after?.id,q.id);if(after.patrol)patrols++;
  const cold=next.locate(next.map(),q,at,full,{},false,true);equal(proj(cold),proj(after));
  for(const bad of [undefined,null,{...entries[1],name:'fixture wrong name'},{...entries[2]},{...entries[1],index:entries[1].index+1}]){
   const arr=entries.slice();arr[1]=bad;const rows=list(city,company(city,arr));assert.equal(next.locate(wn,q,at,rows,{},false,true),undefined);
   const other=next.identity(entries[0].id),peer=next.locate(wn,other,time(next,other),rows,{},false,true);assert.equal(peer?.id,other.id);
   cases+=2;
  }
  for(const c of [undefined,company(city,undefined),{...company(city,entries),city:city+1},{...company(city,entries),sector:2}]){assert.equal(next.locate(wn,q,at,list(city,c),{},false,true),undefined);cases++}
  const only=entries.map((x,i)=>i===1?x:undefined),solo=next.locate(next.map(),q,at,list(city,company(city,only)),{},false,true);assert.equal(solo?.id,q.id);assert.equal(solo.room,room);assert.equal(solo.patrol,undefined);
  const fakeDesk=entries.map((x,i)=>i===1?x:{...x,name:'fixture wrong desk'}),falseCover=next.locate(next.map(),q,at,list(city,company(city,fakeDesk)),{},false,true);assert.equal(falseCover?.id,q.id);assert.equal(falseCover.room,room);assert.equal(falseCover.patrol,undefined);
  const phase={index:1},f=company(city,entries),valid=entries[1];assert.equal(old.patrol(q,f,valid,phase,false),true);assert.equal(next.patrol(q,f,valid,phase,false),true);
  assert.equal(old.patrol(q,f,{...valid,name:'wrong'},phase,false),true);assert.equal(next.patrol(q,f,{...valid,name:'wrong'},phase,false),false);
  assert.equal(next.patrol(q,f,undefined,phase,false),false);assert.equal(next.patrol(q,{...f,open:false},valid,phase,false),false);
  assert.equal(next.patrol(q,f,valid,phase,true),false);
  cases+=15;
  for(const sector of [4,6]){const person=old.identity('civic-'+((city*12+sector)*5+1));if(!person)continue;const c=company(city,roster(old,city,sector),sector),all=list(city,c,sector),tt=time(old,person);equal(proj(old.locate(wo,person,tt,all,{},false,true)),proj(next.locate(wn,person,tt,all,{},false,true)));equal(proj(old.locate(wo,person,tt,[],{},false,true)),proj(next.locate(wn,person,tt,[],{},false,true)));cases+=2;civilians++;}
 }
 assert.ok(civilians>=2,'actual civilian identities');console.log(JSON.stringify({name,civilians,old:sha(src),after:sha(candidate),assertionGroups:cases,oldGhost:true,partialPeer:true,oldPreview:true,knownRouteSame:true,knownPatrolCount:patrols,otherOccupationEqual:true,wrongDeskNoPatrol:true,inverse:true,actualModuleEvaluation:true}));
}

// Read exact official module files from an existing read-only capture directory,
// or stream gzip base64 between BEGIN <module> and END lines. No local production credentials.
if(process.argv[2]){const {readFileSync}=await import('node:fs');const {join}=await import('node:path');for(const name of Object.keys(profiles))await test(name,readFileSync(join(process.argv[2],name),'utf8'));}
else {
let name=null,parts=[];for await(const line of readline.createInterface({input:process.stdin})){if(line.startsWith('BEGIN ')){name=line.slice(6);parts=[];}else if(line==='END'){try{await test(name,gunzipSync(Buffer.from(parts.join(''),'base64')).toString('utf8'))}catch(e){console.error('FAIL',name,e.stack);process.exitCode=1;}name=null;parts=[];console.log('READY');}else if(line==='QUIT'){break}else if(name){parts.push(line.trim())}}
}

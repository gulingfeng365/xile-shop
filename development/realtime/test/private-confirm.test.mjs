import test from 'node:test';
import {Region} from '../src/region.mjs';
import {regionKey} from '../src/access.mjs';
import {areaClass,confirmRegion} from '../src/worker.mjs';

const bounds={width:10000,minY:0,maxY:10000,metre:24,cell:6144};
const p={alias:'alice',handle:'handle-a',world:'world63',epoch:'e',owner:1,life:1,expires:Date.now()+60000,version:1,room:'street',x:100,y:100,active:true,allowed:true,vehicle:false};
const verify=(q,msg)=>{if(!q)throw Error(msg)};
function harness(A=areaClass){
 let currentVersion=1,allowed=true;
 const key=regionKey(p,bounds),ctx={id:key},env={XLRT_AREAS:{idFromName:name=>name,get:name=>({fetch:async(url,options)=>area.fetch(req(url,options))})}};
 const current=q=>allowed&&q.owner===1&&q.version<=currentVersion;
 const Class=A({bounds,current});
 const area=new Class(ctx,env);const r=area.area=new Region({bounds,key,current,now:()=>0});
 const wire={frames:[],send(q){this.frames.push(JSON.parse(q))},close(){}};
 const c=r.connect(p,wire);r.receive(c,JSON.stringify({type:'hello',version:1,last:0}));const version=v=>currentVersion=v;
 const req=(url,opts={})=>({url,method:opts.method??'GET',headers:{get:k=>opts.headers?.[k]??null},text:async()=>opts.body??''});
 const send=(q,o={})=>area.fetch(req('https://scope.invalid/confirm',{method:'POST',headers:{'Content-Type':'application/json',...o.headers},body:o.body??JSON.stringify(q)}));
 return {p,area,c,r,env,key,wire,version,send,deny:()=>{allowed=false}};
}
const cases=[
['same owner private update and public next frame',async h=>{h.version(2);let d=await confirmRegion(h.env,h.key,{...h.p,version:2,x:140,uid:'private'});verify(d.status===204&&h.c.actor.x===140&&h.c.actor.version===2&&!Object.hasOwn(h.c.actor,'uid'),'refresh');h.r.broadcast();verify(h.wire.frames.at(-1).self.x===140,'broadcast')}],
['stale version no actor change',async h=>{h.version(2);await h.send({...p,version:2,x:140});let d=await h.send({...p,version:1,x:160});verify(d.status===409&&h.c.actor.x===140&&!h.c.closed,'stale')}],
['wrong private Area scope',async h=>{let d=await h.send({...p,version:2,x:7000});verify(d.status===403&&!h.c.closed&&h.c.actor.x===100,'scope')}],
['wrong handle or life or owner',async h=>{for(const q of [{handle:'wrong'},{life:2},{owner:2}]){let d=await h.send({...p,...q,version:2,x:140});verify(d.status===409&&!h.c.closed&&h.c.actor.x===100,'identity')}}],
['unknown browser-like metadata rejected',async h=>{let d=await h.send({...p,version:2,uid:'secret'});verify(d.status===403&&!h.c.closed,'metadata')}],
['unverified future version refuses update without closing current legitimate frame',async h=>{let d=await h.send({...p,version:2,x:140});verify(d.status===403&&!h.c.closed&&h.c.actor.x===100,'fence')}],
['revoked current owner refuses update',async h=>{h.version(2);h.deny();let d=await h.send({...p,version:2,x:140});verify(d.status===409&&h.c.closed,'revoke')}],
['invalid body/size/type unchanged',async h=>{let a=await h.send({}, {body:'{'}),b=await h.send({}, {body:'x'.repeat(2050)}),d=await h.send({}, {headers:{'Content-Type':'text/plain'}});verify(a.status===400&&b.status===413&&d.status===415&&!h.c.closed,'shape')}],
['closed/frozen member not refreshed',async h=>{h.version(2);h.c.frozen=true;let d=await h.send({...p,version:2,x:140});verify(d.status===409&&h.c.actor.x===100,'frozen')}]
];
for(const [name,work] of cases)test(name,async()=>{const h=harness();try{await work(h)}finally{h.area.batch.clear()}});

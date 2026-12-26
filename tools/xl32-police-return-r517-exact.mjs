import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {phoneSource} from '../development/society/world63-public-safety-return-phone-build.mjs';
const [input,expected,output,manifest]=process.argv.slice(2),sha=x=>createHash('sha256').update(x).digest('hex');
const base=readFileSync(input,'utf8');if(sha(base)!==expected)throw Error('active main mismatch');let s=base;const edits=[];
function once(a,b){if(s.split(a).length!==2)throw Error('anchor count '+s.split(a).length+' '+a.slice(0,100));edits.push([s.indexOf(a),a,b]);s=s.replace(a,()=>b)}
const imp='import * as _xileReturn517 from "./police-return-runtime.mjs";\n';if(s.includes('_xileReturn517'))throw Error('already patched');
edits.push([0,'',imp]);s=imp+s;
once('function policeFieldAttendance(s,id,spot){\n const f=fieldFor(s,id,s.now);\n if(!f||deskCity(spot)!==reviewLocation(f.call,s.now))return false;',
 'function policeReturnPulse(s,id,spot,clock,request){const p=s.people[id];if(p?.work?.policeReturn)_xileReturn517.acceptPoliceReturn(p,policeEmployee(s,id,s.now),s.now,spot,clock,request,sameIdentity)}\nfunction policeFieldAttendance(s,id,spot){\n const f=fieldFor(s,id,s.now);\n if(!f)return !!s.people[id]?.work?.policeReturn&&_xileReturn517.returningOnFoot(s.people[id],policeEmployee(s,id,s.now),s.now,spot,sameIdentity);\n if(deskCity(spot)!==reviewLocation(f.call,s.now))return false;');
once("finishDispatch(s,id,call,'resolvedAt',s.now);\n return", "finishDispatch(s,id,call,'resolvedAt',s.now);\n _xileReturn517.beginPoliceReturn(s.people[id],call,spot,clock,city,a.request);\n return");
once('  s.people[id].work.policeDispatch={caller:target[0],number:call.number,at:s.now};','  delete s.people[id].work.policeReturn;\n  s.people[id].work.policeDispatch={caller:target[0],number:call.number,at:s.now};');
once('  ...(fieldAssignment?{fieldAssignment}:{}),\n  ...(queue?', '  ...(fieldAssignment?{fieldAssignment}:{}),\n  ...(formal?await _xileReturn517.policeReturnView(db,s.people[id],id,policeEmployee(s,id,worldMs),worldMs,sameIdentity):{}),\n  ...(queue?');
once('policeFieldAttendance,policeHasFieldAssignment};})();','policeFieldAttendance,policeHasFieldAssignment,policeReturnPulse};})();');
once('y.elapsed=Math.min(F,y.elapsed+e.now-x)),y.last=e.now,0','y.elapsed=Math.min(F,y.elapsed+e.now-x)),l&&m?.policeReturn&&_xilePoliceFieldResponseV1.policeReturnPulse(e,t,o,runningClock,n.request),y.last=e.now,0');
once('farmTrial:w,policeCall:x,offer:B,...H}=e;','farmTrial:w,policeCall:x,privatePoliceService:_xilePrivateServiceReceipt,offer:B,...H}=e;');
once('if(H.work?.policeDispatch){const{policeDispatch,...work}=H.work;H.work=work}','if(H.work?.policeDispatch||H.work?.policeReturn){const{policeDispatch,policeReturn,...work}=H.work;H.work=work}');
once('async function cc(e,t,n,r=Date.now(),o,i){','async function cc(e,t,n,r=Date.now(),o,i,_returnClock=null){');
once("json_extract(e.body,'$.assembly') AS assembly,json_extract(e.body,'$.avatar') AS avatar","json_extract(e.body,'$.work.policeReturn') AS policeReturn,json_extract(o.detail,'$.policeTrace') AS policeTrace,json_extract(e.body,'$.assembly') AS assembly,json_extract(e.body,'$.avatar') AS avatar");
once('let p=m.drive&&c?.seen>0&&Ae(JSON.parse(c.drive||"null"),m.drive);','let p=m.drive&&c?.seen>0&&Ae(JSON.parse(c.drive||"null"),m.drive);if(!d&&_returnClock&&c?.policeReturn){const _observed=_xileReturn517.observePoliceReturn(c,{room:s,x:a,y:A,vehicle:d},_returnClock,r);if(_observed)m.policeTrace=_observed;}');
once('onlineSince:j,drive:X,_deskPresenceProof:discardPrivateDeskProof,...W','onlineSince:j,drive:X,_deskPresenceProof:discardPrivateDeskProof,policeTrace:_discardPoliceTrace,...W');
once('G=0,H=!1,B;if(n){','G=0,H=!1,B,_returnPulse;if(n){');
once("SELECT p.room,p.x,p.y,json_extract(o.detail,'$.onlineSince') AS onlineSince","SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.policeTrace') AS policeTrace,json_extract(o.detail,'$.onlineSince') AS onlineSince");
once("r0&&Wt(h.people[t],{command:n,before:r0,amount:G,worldMs:u})","e[u2]&&n.type==='pulse'&&G===0&&S?.policeTrace&&h.people[t].privatePoliceService?.proof===n.request&&(_returnPulse=_xileReturn517.guardedReturnPulse(A,t,n,f.version+1,u,S,h.people[t].privatePoliceService)),r0&&Wt(h.people[t],{command:n,before:r0,amount:G,worldMs:u})");
once('await A.batch([l("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)",S?t:"",S?n.request:crypto.randomUUID(),S?JSON.stringify(n):"tick",G,R,u),','await A.batch([_returnPulse??l("INSERT INTO society_receipts VALUES(?,?,?,?,?,?)",S?t:"",S?n.request:crypto.randomUUID(),S?JSON.stringify(n):"tick",G,R,u),');
once('if(o)return R7(A,h,t,{worldMs:u,paused:m});','if(o)return R7(A,h,t,{worldMs:u,paused:m},e[u2]===!0);');
once('n.pathname.endsWith("/presence")){let c=await wh(t),f,','n.pathname.endsWith("/presence")){let _movement=await m2(t),c={now:_movement.worldMs,paused:_movement.paused,..._movement.calendar?{calendar:_movement.calendar}:{}},f,');
once('event:h})).me.tickets?.find(b=>b.at===h.at&&b.key===h.key));return G0({...p,...u})','event:h})).me.tickets?.find(b=>b.at===h.at&&b.key===h.key),t[u2]===!0?_movement:null);return G0({...p,...u})');
const assets=new Map([...s.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const read=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString();
const pocket='/city2d-pocket.js',city='/city2d.js',page='/open-world.html';
const updated=new Map([[pocket,await phoneSource(read(pocket))]]);
function rotate(k,child){const orig=read(k);const matches=[...orig.matchAll(new RegExp(child.slice(1).replace('.','\\.')+'\\?v=[\\w.-]+','g'))];if(matches.length!==1)throw Error('ambiguous '+child);updated.set(k,orig.replace(matches[0][0],matches[0][0]+'-return517-'+sha(updated.get(child)).slice(0,12)))}
rotate(city,pocket);rotate(page,city);
for(const [k,v] of updated)once(JSON.stringify(k)+':'+JSON.stringify(assets.get(k)),JSON.stringify(k)+':'+JSON.stringify(gzipSync(v,{level:9}).toString('base64')));
let reverse=s;for(const [at,a,b] of edits.slice().reverse()){if(reverse.slice(at,at+b.length)!==b)throw Error('reverse anchor');reverse=reverse.slice(0,at)+a+reverse.slice(at+b.length)}if(reverse!==base)throw Error('rollback mismatch');
writeFileSync(output,s,{flag:'wx'});writeFileSync(manifest,JSON.stringify({source:expected,candidate:sha(s),edits:edits.map(([at,a,b])=>[at,a.length,b]),changedAssets:[...updated].map(([k,v])=>[k,sha(v)]),unchangedAssets:assets.size-3},null,2),{flag:'wx'});console.log(JSON.stringify({sha:sha(s),edits:edits.length,changedAssets:[...updated].map(([k,v])=>[k,sha(v)])}));

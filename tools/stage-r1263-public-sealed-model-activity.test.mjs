// Pure source/state checks only. Does not start game or Worker.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {stageR1263PublicSealedModelActivity,edits} from './stage-r1263-public-sealed-model-activity.mjs';
const src=readFileSync(process.argv[2],'utf8'),next=stageR1263PublicSealedModelActivity(src);
assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:next}).status,0);
assert.throws(()=>stageR1263PublicSealedModelActivity(src+' '));let inverse=next;
for(const e of edits)inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length);
assert.equal(inverse,src);
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const cores=[src,next].map(s=>new Function(cut(s,'const xl5PublicRegionCore=','const xl5PublicRegion=xl5PublicRegionCore')+';return xl5PublicRegionCore;')());
const fields=['population','households','employedNow','jobseekers','minor','retired','worked','resting','paidShifts','newHires','separations','commuteLegs','busRiders','shoppers','workMeals','schoolMeals','homeCooked','restaurantMeals','deliveryMeals','communityMeals'];
const territories=Array.from({length:372},(_,i)=>({id:i?'d'+i:'YD'})),h={epochId:'national-initial-world.formal.v2',epochAt:1000,worldVersion:8423,worldMs:2000};
const report={section:'population',ok:true,readOnly:true,area:'YD',asOf:{version:h.worldVersion,worldMs:h.worldMs,elapsedMs:1000},cohort:{modelPopulation:25000000}},root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',valid={schema:'xl5-official-model-economy-rpc-v1',formal:false,modelOnly:true,readOnly:true,head:{...h,root},model:{root}},row={...Object.fromEntries(fields.map(k=>[k,1])),population:25000000,households:13227834},model={available:true,formal:false,modelOnly:true,root,seal:'a'.repeat(64),day:12,through:1500,recordedWorldClockLagMs:500,source:'national-settled-model-v1',regions:territories.map(t=>({id:t.id,...row}))};
for(const name of ['valid','missing','reject','timeout','initialMismatch','finalMismatch','throwHead','revoke','wrongScope','ownerPage','wrongArea','badPopulation']){
 const results=[];
 for(const core of cores){let env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_NATIONAL_LIFE_PUBLIC_REGION:'owner-approved-model-region-v1'},calls=0,heads=0,r=structuredClone(report);
 if(name==='wrongScope')env.WORLD63_NATIONAL_LIFE_PUBLIC_REGION='disabled';if(name==='ownerPage')r.section='economy';if(name==='wrongArea')r.area='x';if(name==='badPopulation')r.cohort.modelPopulation=10;
 env.WORLD63_NATIONAL_LIFE_ECONOMY={readEconomy:async()=>{calls++;if(name==='revoke')env.WORLD63_NATIONAL_LIFE_PUBLIC_REGION='disabled';if(name==='reject')throw Error('read denied');if(name==='timeout')return new Promise(()=>{});return name==='missing'?null:valid}};
 const f=core.createPublicModelRegionReader({territories,buildLayer:()=>({model}),readHead:async()=>{heads++;if(name==='throwHead')throw Error('head');return name==='initialMismatch'||name==='finalMismatch'&&heads>1?{...h,worldVersion:1}:h},timeoutMs:10});results.push({out:await f(r,env),calls,heads});}
 const [a,b]=results,expected=['missing','reject','timeout','initialMismatch','finalMismatch','throwHead','badPopulation'].includes(name);
 assert.equal(Boolean(b.out.modelActivityStatus),expected,name);assert.equal(a.calls,b.calls,name);assert.equal(a.heads,b.heads,name);assert.deepEqual(a.out,Object.fromEntries(Object.entries(b.out).filter(([k])=>k!=='modelActivityStatus')),name);
}
const f=new Function('F','L','I','_','$','p','A',cut(next,'function xl5PublicModelActivityPanel(s)','function y2(s)')+';return xl5PublicModelActivityPanel;')((...a)=>a,x=>x,x=>x,(...a)=>a,(...a)=>a,x=>String(x),x=>String(x));
const marker={schema:'world63-public-closed-model-activity-status-v1',available:false,formal:false,modelOnly:true,actualAssignment:false,readOnly:true,area:'YD'},dto={schema:'world63-public-closed-model-activity-v1',source:'national-settled-model-v1',formal:false,modelOnly:true,actualAssignment:false,readOnly:true,area:'YD',day:12,seal:'a'.repeat(64),throughWorldMs:1500,asOfWorldMs:2000,modelLagGameMs:null,recordedWorldClockLagMs:500,elapsedClockVerified:false,counts:row};
const rendered=JSON.stringify(f({...report,modelActivity:dto}));assert.ok(rendered.includes('1500 ms')&&rendered.includes('下一模型日'));
for(const [name,r,want] of [['valid',{...report,modelActivity:dto},true],['unknown',{...report,modelActivityStatus:marker},true],['noMarker',report,false],['crossArea',{...report,modelActivityStatus:{...marker,area:'x'}},false],['trueFormal',{...report,modelActivityStatus:{...marker,formal:true}},false],['malformedThrough',{...report,modelActivity:{...dto,throughWorldMs:undefined}},false],['wrongThrough',{...report,modelActivity:{...dto,throughWorldMs:3000}},false],['falseElapsed',{...report,modelActivity:{...dto,elapsedClockVerified:true}},false],['badDay',{...report,modelActivity:{...dto,day:0}},false],['badSeal',{...report,modelActivity:{...dto,seal:'bad'}},false]])assert.equal(Boolean(f(r)),want,name);
console.log('22 pure source/state cases, full candidate syntax, digest/inverse and altered source rejection PASS');

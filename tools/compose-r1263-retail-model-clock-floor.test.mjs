import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{gunzipSync}from'node:zlib';import{spawnSync}from'node:child_process';import assert from'node:assert/strict';
import{stageR1263RetailModelClockFloorEntry,expectedRetailR1263}from'./compose-r1263-retail-model-clock-floor.mjs';
const entry=readFileSync(process.argv[2],'utf8'),H=x=>createHash('sha256').update(x).digest('hex'),q=await stageR1263RetailModelClockFloorEntry(entry),p=expectedRetailR1263;
assert.equal(H(q.entry),p.candidate.changed[0].sha);assert.deepEqual(q.details,p.details);
for(const s of [q.entry,...Object.values(q.leaves)])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:s}).status,0);
function slot(k){const p=JSON.stringify('/'+k)+':"',i=entry.indexOf(p)+p.length;assert(entry.indexOf(p)>=0&&entry.indexOf(p)===entry.lastIndexOf(p));return gunzipSync(Buffer.from(entry.slice(i,entry.indexOf('"',i)),'base64')).toString('utf8')}
const between=(s,a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)},contract=slot('city2d-map-contract.js');
assert.equal(H(contract),'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14');
const purePin=between(contract,'export const mapFormat=','if(metre!==')+between(contract,'const identifier=','const count=')+between(contract,'const digest=','export const rectangle=')+'const metre=mapFormat.unitsPerMetre;\n'+between(contract,'export function requirePin(','export function expectRevision('),data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const pin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'test-r',manifestDigest:'a'.repeat(64)},scope={epochId:'epoch',epochAt:1000,worldMs:4000,worldVersion:7,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)},packet={ok:true,available:true,source:'anonymous-current-street-scene-v1',mode:'live-v1',surface:'retail-floor',viewerScope:'observer',district:'D',venue:'L',pin,scope,modelOnly:true,formalPresence:false,formalWrites:0,modelPopulation:25000000,actualAttendance:null,actualPositions:null,sealAsOfWorldMs:3000,sealSequence:2,samplingPolicy:'public-only-v1',worldMs:4500};

const old=slot('city2d-retail-model-visitors.js'),out=q.leaves['city2d-retail-model-visitors.js'],m=await import(data(purePin+between(out,'const validTime=','const keyOf=')+between(out,'function verifiedRetailClockPair(','function sameRetailHandoffScope(')));
const time=(q=packet,raw=2500,viewer='observer',district='D',venue='L',p=pin)=>m.retailModelVisualTime(q,raw,viewer,district,venue,p);
assert.equal(time(),4500);assert.equal(time(packet,6500),6500);assert.equal(time(packet,303001),null);assert.equal(time({...packet,scope:{...scope,worldMs:4600}}),null);assert.equal(time({...packet,scope:{...scope,epochAt:3100}}),null);assert.equal(time({...packet,source:'other'}),null);assert.equal(time({...packet,actualPositions:[]}),null);assert.equal(time({...packet,formalPresence:true}),null);assert.equal(time({...packet,modelPopulation:12}),null);assert.equal(time(packet,2500,'different'),null);assert.equal(time(packet,2500,'observer','X'),null);assert.equal(time(packet,2500,'observer','D','X'),null);assert.equal(time(packet,2500,'observer','D','L',{...pin,revision:'other'}),null);assert.equal(time(packet,2500,'observer','D','L',{...pin,manifestDigest:0}),null);assert.equal(time(packet,NaN),null);
const threshold=slot('city2d-sealed-shop-threshold.js');assert.equal(H(threshold),p.thresholdSHA);assert.ok(threshold.includes('view.worldMs<packet.worldMs')&&threshold.includes('view.level!==1||!floor||floor.level!==1'));
const pinModule=await import(data(purePin)),sameRevision=pinModule.sameRevision;
// This is the real read/sample controller under a narrow pure transport
// and projection-call spy, not an indoor game or a geometry acceptance.
function create(s,project){return Function('sameRevision','isRetailStore','projectSealedShopThreshold',s.replace(/^import .*;\n/gm,'').replace(/^export /gm,'')+';return createRetailModelVisitors')(sameRevision,x=>x.use==='retail',project)}
async function observe(s,negative=null){
 const calls=[],plan={modelId:'anon-model-'+'a'.repeat(64)},receipt={...packet,retailStays:[plan],plans:[],rate:1,paused:false};
 let stamp=100,level=1,scene='floor',viewer='observer',released=false;
 const lot={id:'L',district:'D',spec:{use:'retail'}},pose={level:1,x:100,y:100};
 const session={get scope(){return viewer},pin,map:{view:()=>({pin})},scene:()=>scene,lot:()=>lot,floor:()=>({pose:()=>({...pose,level})}),population:async()=>receipt};
 const project=({packet,plan,view})=>{calls.push({id:plan.modelId,worldMs:view.worldMs,level:view.level,scope:view.viewerScope});if(!(view.worldMs>=packet.worldMs&&view.level===1&&view.viewerScope===packet.viewerScope))return null;return{x:0,y:0,id:plan.modelId}};
 const ctrl=create(s,project)(session,{mode:()=> 'live-v1',enabled:true,now:()=>stamp});
 const sample=(t=2500)=>ctrl.sample({active:true,worldMs:t,lot,pose:{...pose,level}});
 assert.equal(sample().length,0);await Promise.resolve();await Promise.resolve();
 const first=sample(),seen=calls.slice();
 if(s===out){assert.equal(first.length,1);assert.deepEqual(seen,[{id:plan.modelId,worldMs:4500,level:1,scope:'observer'}]);if(negative==='level')level=2;if(negative==='scene')scene='street';if(negative==='viewer')viewer='other';if(negative==='ttl')stamp=15200;if(negative){assert.equal(sample(negative==='rollback'?2499:2500).length,0);assert.equal(calls.length,1,'no stale projection after real invalidation');}ctrl.clear();}
 else{assert.equal(first.length,0);assert.equal(seen.length,0);ctrl.clear()}
 return{first:first.length,seen};
}
const o=await observe(old),n=await observe(out);assert.equal(o.first,0);assert.equal(n.first,1);for(const negative of ['level','scene','viewer','ttl','rollback'])await observe(out,negative);
await assert.rejects(()=>stageR1263RetailModelClockFloorEntry(entry+' '));
console.log(JSON.stringify({actualEntry:H(q.entry),fullSyntax:4,reviewedPureTimeAssertions:19,originalReadSampleEmpty:o.first,candidateReadSampleProjectionCalls:n.first,outsideLevelAndSceneDenied:true,changedViewerDenied:true,originalTTLAndRawRollbackDenied:true,originalThresholdUnchanged:true,tamperedOwnerDenied:true,sourceOnly:true,officialAcceptance:false}));

// Private, default-off shallow-bank observation for a future game practice
// invitation. It does not invite, accept, move the avatar or write skill.
import {blocker,lakeFooting,lakeReturnPoint,parkLakeSurface} from '../../site/city2d-geometry.js';
import {isolatedLakeMotionReadWithProvenance} from './world63-lake-dual-motion-read.mjs';
export const isolatedPracticeShorePolicy=Object.freeze({mode:'isolated-practice-shore-read-v1'});
const absent=()=>Object.freeze({available:false,maySettle:false});
const key=x=>typeof x==='string'&&/^[A-Za-z0-9:._-]{1,96}$/.test(x);
const nearReach=24; // Configured game geometry radius, not a real-world safety recommendation.
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const phase=['protocol','rate','revision','paused'];
const scope=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs'];
const floor=h=>h?.room==='street'&&h.locomotion==='foot';
const tuple=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function nearBank(world,m,expectedTile){
 const s=m?.segments?.[0];
 if(m?.kind!=='continuous-footing'||m.room!=='street'||m.segments.length!==1||!tuple(s.start)||!tuple(s.end)||
    s.from!==m.from||s.to!==m.at||!['held','linear'].includes(s.motion)||
    (s.motion==='held')!==(s.start[0]===s.end[0]&&s.start[1]===s.end[1])||m.at-m.from>60)return null;
 const [x,y]=s.end,tile=world.at(x,y);
 if(!tile?.lake||tile.key!==expectedTile||tile.water?.length!==4||
    !parkLakeSurface.every((n,i)=>n===tile.water[i])||world.at(...s.start)!==tile||
    lakeFooting(tile,x,y)?.kind!=='shore')return null;
 const inSame=(px,py)=>world.at(px,py)===tile&&!blocker('street',px,py,world,true,true);
 if(!inSame(...s.start)||!inSame(x,y))return null;
 const bank=lakeReturnPoint(tile,x,y,(px,py,final)=>inSame(px,py)&&(!final||!lakeFooting(tile,px,py)));
 return bank&&Math.hypot(bank.x-x,bank.y-y)<=nearReach?{x,y,bank}:null;
}
export function isolatedPracticeShoreRead({policy,enabled=false,env,owner,officialWorld,readLifeHead,readCommittedFoot,lakeVenue,lakeTileKey,checkCurrentShore}={}){
 const on=policy===isolatedPracticeShorePolicy&&enabled===true&&env?.SOCIETY==='sandbox'&&
  env.WORLD63_DUAL_PHASE==='isolated-v1'&&env.WORLD63_LAKE_PRACTICE==='isolated-v1'&&
  !!owner&&typeof owner==='object'&&typeof readLifeHead==='function'&&
  key(lakeVenue)&&Number.isSafeInteger(lakeTileKey)&&lakeTileKey>0;
 return async (caller,frameRef)=>{
  if(!on||caller!==owner)return absent();
  let before,near;
  const currentLife=async()=>{
   const head=await readLifeHead();
   if(!floor(head))return null;
   if(!before)before=Object.freeze(Object.fromEntries(scope.map(k=>[k,head[k]])));
   return same(head,before,scope)?head:null;
  };
  const observe=isolatedLakeMotionReadWithProvenance({env,owner,officialWorld,
   readLifeHead:currentLife,readCommittedFoot,detectFooting:(world,motion)=>{
    near=nearBank(world,motion,lakeTileKey);
    return near?{region:'shore',completeDeep:false}:null;
   }});
  const result=await observe(owner,frameRef);
  if(!result.observed||result.region!=='shore')return absent();
  try{
   const receipt=result.provenance,expected=receipt.clock;
   const r=await env.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
   if(!r.ok)return absent();
   const check=await r.json(),head=await currentLife();
   if(!head||!same(check,expected,phase)||!Number.isSafeInteger(check.worldMs)||!Number.isSafeInteger(check.motionMs)||
      check.worldMs<expected.worldMs||check.motionMs<expected.motionMs||check.motionMs-expected.motionMs>60)return absent();
   if(checkCurrentShore&&await checkCurrentShore(head,receipt,near)!==true)return absent();
   return Object.freeze({available:true,source:'isolated-world63-shallow-shore-v1',lakeVenue,frameRef:receipt.commitId,
    clock:Object.freeze({worldMs:expected.worldMs,motionMs:expected.motionMs,revision:expected.revision}),
    shore:'shallow',maySettle:false});
  }catch{return absent()}
 };
}

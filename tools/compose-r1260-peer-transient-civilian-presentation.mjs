// Actual R1260 modern source-only composer: transient last-observed civilian silhouettes.
// No game launch, network, persistence, or shared-entry replacement.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const plans=Object.freeze({
  "online": {
    "source": "c824c7fcd3946997b5424687713b3acb1aee2dab9e010d27f8018ebc3cb0cabd",
    "candidate": "369cbe8e12e502f54dfb02d07faf592ec6ebe90ef2dc5be5b394f342397d1b9d",
    "edits": [
      {
        "start": 3493,
        "end": 3638,
        "before": "export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){",
        "after": "const plainPeerStyles=new Set(['compact','sedan','suv','wagon','van','truck']);\nexport function transientPeerHttp(status){return status===408||status===429||Number.isInteger(status)&&status>=500&&status<600}\nexport function transientPeerTransport(responseReceived,name){return !responseReceived&&['TimeoutError','AbortError','TypeError','NetworkError'].includes(name)}\nexport function rememberCivilianPresentation(rows,anchor,stamp){\n if(!Number.isFinite(anchor?.x)||!Number.isFinite(anchor?.y)||!Number.isFinite(stamp))return [];\n return rows.flatMap(p=>{\n  const age=stamp-p.last;\n  if(p.room!=='street'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(age)||age<0||age>=7000||p.encounter||p.enforcement||p.dispute||p.sidearm||p.working||p.assembly)return [];\n  if(![false,true,0,1].includes(p.vehicle))return [];\n  const vehicle=p.vehicle===true||p.vehicle===1;\n  if(vehicle&&(!plainPeerStyles.has(p.style)||!Number.isFinite(p.angle)))return [];\n  return [{x:p.x,y:p.y,vehicle,style:vehicle?p.style:null,angle:vehicle?p.angle:0,last:p.last,anchorX:anchor.x,anchorY:anchor.y}];\n });\n}\nexport function retainCivilianPresentation(rows,position,stamp){\n if(position?.room!=='street'||!Number.isFinite(position.x)||!Number.isFinite(position.y)||!Number.isFinite(stamp))return [];\n return rows.filter(q=>stamp>=q.last&&stamp-q.last<7000&&Math.hypot(position.x-q.anchorX,position.y-q.anchorY)<=240);\n}\nexport function projectCivilianPresentation(rows,stamp){\n return rows.map(q=>({x:q.x,y:q.y,vehicle:q.vehicle,style:q.style,angle:q.angle,opacity:Math.max(0,.45*(1-(stamp-q.last)/7000))}));\n}\nexport function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){"
      },
      {
        "start": 4305,
        "end": 4390,
        "before": "let peerContext=null,peerEpoch=0;\n function discardPeers(){peers.clear();peerEpoch++}",
        "after": "let peerContext=null,peerEpoch=0,peerPresentation=[],peerPresentationAnchor=null;\n // Last observed civilian silhouettes are presentation-only. Never keep\n // identity, interactions, special state, or a new position in this layer.\n function rememberPeerPresentation(sample,scope){\n  const c=observePeerContext(),stamp=performance.now(),anchor=peerPresentationAnchor;\n  if(!active||!alias||!c.visible||c.room!=='street'||c.room!==sample.room||c.scope!==scope||!anchor||anchor.scope!==scope){peerPresentation=[];return}\n  if(peers.size){\n   peerPresentation=rememberCivilianPresentation([...peers.values()],anchor,stamp);\n  }\n }\n function discardPeers(){peers.clear();peerPresentation=[];peerPresentationAnchor=null;peerEpoch++}"
      },
      {
        "start": 7749,
        "end": 7942,
        "before": "  const ticket=sequence;\n  try{\n   const response=await request(sample);\n   if(!response.ok){clearFresh();diagnostic('http-error',response.status);notifyCourt(false);peers.clear();return false}",
        "after": "  const ticket=sequence;\n  let responseReceived=false;\n  try{\n   const response=await request(sample);responseReceived=true;\n   if(!response.ok){clearFresh();diagnostic('http-error',response.status);notifyCourt(false);\n    const transient=transientPeerHttp(response.status);\n    if(transient&&ticket===sequence&&currentScope()===scope&&!document.hidden&&frameEpoch===peerEpoch){rememberPeerPresentation(sample,scope);peers.clear()}else discardPeers();\n    return false}"
      },
      {
        "start": 9452,
        "end": 9522,
        "before": "   const currentPeerContext=observePeerContext();\n   const freshPeers=",
        "after": "   const currentPeerContext=observePeerContext();\n   peerPresentation=[];peerPresentationAnchor=null; // Any accepted response replaces the entire old visual fallback.\n   const freshPeers="
      },
      {
        "start": 9717,
        "end": 9763,
        "before": "   const now=performance.now(),seen=new Set();",
        "after": "   if(freshPeers)peerPresentationAnchor={scope,x:sample.x,y:sample.y};\n   const now=performance.now(),seen=new Set();"
      },
      {
        "start": 10714,
        "end": 10900,
        "before": "  }catch(e){clearFresh();diagnostic(e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'network-or-response');notifyCourt(false);peers.clear();return false}finally{pending=false}",
        "after": "  }catch(e){clearFresh();diagnostic(e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'network-or-response');notifyCourt(false);\n   const transient=transientPeerTransport(responseReceived,e?.name);\n   if(transient&&ticket===sequence&&currentScope()===scope&&!document.hidden&&frameEpoch===peerEpoch){rememberPeerPresentation(sample,scope);peers.clear()}else discardPeers();\n   return false}finally{pending=false}"
      },
      {
        "start": 13231,
        "end": 13288,
        "before": "  nearby(){\n   const {room,visible}=observePeerContext();",
        "after": "  recentCivilianPresentation(){\n   const p=position(),{room,visible}=observePeerContext(p),stamp=performance.now();\n   if(!active||!alias||!visible||room!=='street'){peerPresentation=[];return []}\n   peerPresentation=retainCivilianPresentation(peerPresentation,p,stamp);\n   return projectCivilianPresentation(peerPresentation,stamp);\n  },\n  nearby(){\n   const {room,visible}=observePeerContext();"
      }
    ]
  },
  "city2d": {
    "source": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
    "candidate": "00605dda03417c9a564f44063811b042d6294bdd124365c74965d2fd7733ebd1",
    "edits": [
      {
        "start": 23140,
        "end": 23244,
        "before": "'./city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1'",
        "unique": true,
        "after": "'./city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1-civilian-last-observed-369cbe8e12e5'"
      },
      {
        "start": 293785,
        "end": 293843,
        "before": "  if(national&&!indoor())for(const q of data?.stalls||[]){",
        "unique": true,
        "after": "  // A failed heartbeat may temporarily hide the real peer from all gameplay.\n  // On the ordinary map only, show the last already-observed civilian shape\n  // as a faint, labelled stationary silhouette. No targets, hulls, paths,\n  // identity, animation, interactions or renewed observation are created.\n  if(world63OwnerPlay&&!indoor()&&!perspective)for(const p of online?.recentCivilianPresentation?.()??[]){\n   if(p.opacity<=0||p.x<cam.left-100||p.x>cam.right+100||p.y<cam.top-100||p.y>cam.bottom+100)continue;\n   actors.push({x:p.x,y:p.y,range:120,draw:()=>{\n    ctx.save();ctx.globalAlpha*=p.opacity;\n    if(p.vehicle)motor(ctx,p.x,p.y,p.angle,'#7b8583',false,p.style,{spin:0});\n    else figure(ctx,p.x,p.y,'#7b8583',0,false,1,{});\n    ctx.translate(p.x,p.y);stand(ctx);ctx.fillStyle='#566763';ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillText('上次可见',0,-44);ctx.restore();\n   }});\n  }\n  if(national&&!indoor())for(const q of data?.stalls||[]){"
      }
    ]
  }
});
function validated(plan,source){
 if(typeof source!=='string'||sha(source)!==plan.source)throw Error('exact original source required');
 let end=0;
 for(const e of plan.edits){if(e.start<end||e.end<e.start||source.slice(e.start,e.end)!==e.before)throw Error('original span mismatch');end=e.end}
}
export function compose(name,source){
 const p=plans[name];if(!p)throw Error('unknown source slot');validated(p,source);
 let result=source;for(const e of p.edits.slice().reverse())result=result.slice(0,e.start)+e.after+result.slice(e.end);
 if(sha(result)!==p.candidate)throw Error('candidate digest');
 return result;
}
export function inverse(name,result){
 const p=plans[name];if(!p||sha(result)!==p.candidate)throw Error('candidate required');
 let delta=0;const edits=p.edits.map(e=>{const start=e.start+delta;delta+=e.after.length-e.before.length;return {...e,start,end:start+e.after.length}});
 let original=result;for(const e of edits.reverse()){if(original.slice(e.start,e.end)!==e.after)throw Error('candidate span');original=original.slice(0,e.start)+e.before+original.slice(e.end)}
 validated(p,original);return original;
}

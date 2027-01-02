// Actual R1273 public ordinary peer presentation only. No game/production runtime.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const spans={
  "city2d-online.js": [
    [
      "export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){",
      "const plainPeerStyles=new Set(['compact','sedan','suv','wagon','van','truck']);\nexport function transientPeerHttp(status){return status===408||status===429||Number.isInteger(status)&&status>=500&&status<600}\nexport function transientPeerTransport(responseReceived,name){return !responseReceived&&['TimeoutError','AbortError','TypeError','NetworkError'].includes(name)}\nexport function rememberCivilianPresentation(rows,anchor,stamp,zone){\n if(!Number.isFinite(anchor?.x)||!Number.isFinite(anchor?.y)||!Number.isFinite(stamp)||typeof anchor.zone!=='string'||!anchor.zone||typeof zone!=='function'||zone(anchor.x,anchor.y)!==anchor.zone)return [];\n return rows.flatMap(p=>{\n  const age=stamp-p.last;\n  if(p.room!=='street'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||zone(p.x,p.y)!==anchor.zone||!Number.isFinite(age)||age<0||age>=7000||p.encounter||p.enforcement||p.dispute||p.sidearm||p.working||p.assembly)return [];\n  if(![false,true,0,1].includes(p.vehicle))return [];\n  const vehicle=p.vehicle===true||p.vehicle===1;\n  if(vehicle&&(!plainPeerStyles.has(p.style)||!Number.isFinite(p.angle)))return [];\n  return [{x:p.x,y:p.y,vehicle,style:vehicle?p.style:null,angle:vehicle?p.angle:0,last:p.last,anchorX:anchor.x,anchorY:anchor.y,zone:anchor.zone}];\n });\n}\nexport function retainCivilianPresentation(rows,position,stamp,zone){\n if(position?.room!=='street'||!Number.isFinite(position.x)||!Number.isFinite(position.y)||!Number.isFinite(stamp)||typeof zone!=='function')return [];\n const currentZone=zone(position.x,position.y);\n if(typeof currentZone!=='string'||!currentZone)return [];\n return rows.filter(q=>q.zone===currentZone&&zone(q.x,q.y)===currentZone&&stamp>=q.last&&stamp-q.last<7000&&Math.hypot(position.x-q.anchorX,position.y-q.anchorY)<=240);\n}\nexport function projectCivilianPresentation(rows,stamp){\n return rows.map(q=>({x:q.x,y:q.y,vehicle:q.vehicle,style:q.style,angle:q.angle,opacity:Math.max(0,.45*(1-(stamp-q.last)/7000))}));\n}\nexport function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){"
    ],
    [
      "let peerContext=null,peerEpoch=0;\n function discardPeers(){peers.clear();peerEpoch++}",
      "let peerContext=null,peerEpoch=0,peerPresentation=[],peerPresentationAnchor=null,peerPresentationZone=()=>null;\n const observedZone=(x,y)=>{try{const q=peerPresentationZone(x,y);return typeof q==='string'&&q?q:null}catch{return null}};\n // Last observed civilian silhouettes are presentation-only. Never keep\n // identity, interactions, special state, or a new position in this layer.\n function rememberPeerPresentation(sample,scope){\n  const current=position(),c=observePeerContext(current),stamp=performance.now(),anchor=peerPresentationAnchor;\n  if(!active||!alias||!c.visible||c.room!=='street'||c.room!==sample.room||c.scope!==scope||!anchor||anchor.scope!==scope||!anchor.zone||observedZone(sample.x,sample.y)!==anchor.zone||observedZone(current.x,current.y)!==anchor.zone){peerPresentation=[];return}\n  if(peers.size){\n   peerPresentation=rememberCivilianPresentation([...peers.values()],anchor,stamp,observedZone);\n  }\n }\n function discardPeers(){peers.clear();peerPresentation=[];peerPresentationAnchor=null;peerEpoch++}"
    ],
    [
      "  const ticket=sequence;\n  try{\n   const response=await request(sample);\n   if(!response.ok){clearFresh();diagnostic('http-error',response.status);notifyCourt(false);peers.clear();return false}",
      "  const ticket=sequence;\n  let responseReceived=false;\n  try{\n   const response=await request(sample);responseReceived=true;\n   if(!response.ok){clearFresh();diagnostic('http-error',response.status);notifyCourt(false);\n    const transient=transientPeerHttp(response.status);\n    if(transient&&ticket===sequence&&currentScope()===scope&&!document.hidden&&frameEpoch===peerEpoch){rememberPeerPresentation(sample,scope);peers.clear()}else discardPeers();\n    return false}"
    ],
    [
      "   const currentPeerContext=observePeerContext();\n   const freshPeers=",
      "   const currentPeerContext=observePeerContext();\n   peerPresentation=[];peerPresentationAnchor=null; // Any accepted response replaces the entire old visual fallback.\n   const freshPeers="
    ],
    [
      "   const now=performance.now(),seen=new Set();",
      "   if(freshPeers){const zone=observedZone(sample.x,sample.y);if(zone)peerPresentationAnchor={scope,x:sample.x,y:sample.y,zone}}\n   const now=performance.now(),seen=new Set();"
    ],
    [
      "  }catch(e){clearFresh();diagnostic(e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'network-or-response');notifyCourt(false);peers.clear();return false}finally{pending=false}",
      "  }catch(e){clearFresh();diagnostic(e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'network-or-response');notifyCourt(false);\n   const transient=transientPeerTransport(responseReceived,e?.name);\n   if(transient&&ticket===sequence&&currentScope()===scope&&!document.hidden&&frameEpoch===peerEpoch){rememberPeerPresentation(sample,scope);peers.clear()}else discardPeers();\n   return false}finally{pending=false}"
    ],
    [
      "  nearby(){\n   const {room,visible}=observePeerContext();",
      "  bindCivilianPresentationZone(read){\n   // A presentation source is never a network or movement authority.\n   peerPresentation=[];peerPresentationAnchor=null;\n   peerPresentationZone=typeof read==='function'?read:()=>null;\n  },\n  recentCivilianPresentation(){\n   const p=position(),{room,visible}=observePeerContext(p),stamp=performance.now();\n   if(!active||!alias||!visible||room!=='street'){peerPresentation=[];return []}\n   peerPresentation=retainCivilianPresentation(peerPresentation,p,stamp,observedZone);\n   return projectCivilianPresentation(peerPresentation,stamp);\n  },\n  nearby(){\n   const {room,visible}=observePeerContext();"
    ]
  ],
  "city2d.js": [
    [
      "'./city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1'",
      "'./city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1-r1273-civilian-last-observed-zone-v1'"
    ],
    [
      "  if(national&&!indoor())for(const q of data?.stalls||[]){",
      "  // A failed heartbeat may temporarily hide the real peer from all gameplay.\n  // On the ordinary map only, show the last already-observed civilian shape\n  // as a faint, labelled stationary silhouette. No targets, hulls, paths,\n  // identity, animation, interactions or renewed observation are created.\n  if(world63OwnerPlay&&!indoor()&&!perspective)for(const p of online?.recentCivilianPresentation?.()??[]){\n   if(p.opacity<=0||p.x<cam.left-100||p.x>cam.right+100||p.y<cam.top-100||p.y>cam.bottom+100)continue;\n   actors.push({x:p.x,y:p.y,range:120,draw:()=>{\n    ctx.save();ctx.globalAlpha*=p.opacity;\n    if(p.vehicle)motor(ctx,p.x,p.y,p.angle,'#7b8583',false,p.style,{spin:0});\n    else figure(ctx,p.x,p.y,'#7b8583',0,false,1,{});\n    ctx.translate(p.x,p.y);stand(ctx);ctx.fillStyle='#566763';ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillText('上次可见',0,-44);ctx.restore();\n   }});\n  }\n  if(national&&!indoor())for(const q of data?.stalls||[]){"
    ],
    [
      "void online.refresh();\ndocument.addEventListener('visibilitychange',",
      "// The previous observed civilian silhouette is valid only inside the same\n// current authenticated modern district and signed loaded geometry.\n// This callback never changes the actual heartbeat, peers or presence.\nonline.bindCivilianPresentationZone((px,py)=>{\n try{\n  if(!world63OwnerPlay||!rebuilt||!reviewedMapIdentityReady()||document.hidden||rebuilt.session.scene()!=='street')return null;\n  const session=rebuilt.session,view=session.map.view(),pin=session.pin;\n  if(!/^[a-f0-9]{64}$/.test(pin?.manifestDigest??'')||typeof pin.revision!=='string'||!pin.revision||view.pin?.manifestDigest!==pin.manifestDigest||view.pin?.revision!==pin.revision||\n     !Number.isFinite(px)||!Number.isFinite(py)||!rebuilt.world.ready(px,py))return null;\n  const district=view.districtAt(px,py);\n  return typeof district==='string'&&district?pin.manifestDigest+'|'+pin.revision+'|'+district:null;\n }catch{return null}\n});\nvoid online.refresh();\ndocument.addEventListener('visibilitychange',"
    ]
  ]
};
export const pins=[
  {
    "name": "city2d-online.js",
    "oldSHA": "c824c7fcd3946997b5424687713b3acb1aee2dab9e010d27f8018ebc3cb0cabd",
    "sha": "66cceebd1267fc7da181ac2879620f02d4b4b8bafd7b9da1388b4b04ba5e545a",
    "oldBytes": 13641,
    "bytes": 17877,
    "oldPackedSHA": "2363a80fd7fb218603c4b57a281389943704729b12ad1500ad863fd7b9a92b31",
    "packedSHA": "473484022ff80ac185eee84bf046fd2367081bba012869a9b60ae4a261cbb959"
  },
  {
    "name": "city2d.js",
    "oldSHA": "a684d53dce68c7aa9a78f2e9760fedda629c41846de38cc4d2de67f7a2fdb812",
    "sha": "980be3483d2082ffe536e2f0aa252ef4347e0ff9fd4508d36cd001502e8e5223",
    "oldBytes": 1001777,
    "bytes": 1003636,
    "oldPackedSHA": "cd19e6b01ce432165abe0a6e0fe13eafed130a04959a7ce16d4b5ca48549b88d",
    "packedSHA": "d263af5dc560582e69b3a7293198f76c0b3737a24adcac78e9a7b9001fefa8de"
  }
];
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('exact unique span');return s.replace(a,b)};
export function compose(name,raw){const p=pins.find(x=>x.name===name);if(!p||sha(raw)!==p.oldSHA||Buffer.byteLength(raw)!==p.oldBytes)throw Error('exact R1273 original');let out=raw;for(const[a,b]of spans[name])out=one(out,a,b);if(sha(out)!==p.sha||Buffer.byteLength(out)!==p.bytes||inverse(name,out)!==raw)throw Error('candidate exact inverse');return out}
export function inverse(name,raw){const p=pins.find(x=>x.name===name);if(!p||sha(raw)!==p.sha)throw Error('exact candidate');let out=raw;for(const[a,b]of [...spans[name]].reverse())out=one(out,b,a);if(sha(out)!==p.oldSHA)throw Error('inverse');return out}

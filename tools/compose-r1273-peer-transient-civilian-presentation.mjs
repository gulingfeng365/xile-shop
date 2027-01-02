// Actual R1274 public ordinary peer presentation only. No game/production runtime.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const spans={
  "city2d-online.js": [
    [
      "export function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){",
      "const plainPeerStyles=new Set(['compact','sedan','suv','wagon','van','truck']);\nexport function transientPeerHttp(status){return status===408||status===429||Number.isInteger(status)&&status>=500&&status<600}\nexport function transientPeerTransport(responseReceived,name){return !responseReceived&&['TimeoutError','AbortError','TypeError','NetworkError'].includes(name)}\n// Pin/district sample of the request's already-current viewer only.\n// A later response never mints or rebinds this presentation evidence.\nexport function captureCivilianPresentationZone(zone,sample,current){\n if(typeof zone!=='function'||sample?.room!=='street'||current?.room!=='street'||![sample.x,sample.y,current.x,current.y].every(Number.isFinite))return null;\n const key=zone(sample.x,sample.y);\n return typeof key==='string'&&key&&zone(current.x,current.y)===key?key:null;\n}\nexport function verifiedCivilianPresentationZone(requestZone,zone,sample,current){\n return typeof requestZone==='string'&&requestZone&&captureCivilianPresentationZone(zone,sample,current)===requestZone?requestZone:null;\n}\nexport function rememberCivilianPresentation(rows,anchor,stamp,zone){\n if(!Number.isFinite(anchor?.x)||!Number.isFinite(anchor?.y)||!Number.isFinite(stamp)||typeof anchor.zone!=='string'||!anchor.zone||typeof zone!=='function'||zone(anchor.x,anchor.y)!==anchor.zone)return [];\n return rows.flatMap(p=>{\n  const age=stamp-p.last;\n  if(p.room!=='street'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||zone(p.x,p.y)!==anchor.zone||!Number.isFinite(age)||age<0||age>=7000||p.encounter||p.enforcement||p.dispute||p.sidearm||p.working||p.assembly)return [];\n  if(![false,true,0,1].includes(p.vehicle))return [];\n  const vehicle=p.vehicle===true||p.vehicle===1;\n  if(vehicle&&(!plainPeerStyles.has(p.style)||!Number.isFinite(p.angle)))return [];\n  return [{x:p.x,y:p.y,vehicle,style:vehicle?p.style:null,angle:vehicle?p.angle:0,last:p.last,anchorX:anchor.x,anchorY:anchor.y,zone:anchor.zone}];\n });\n}\nexport function retainCivilianPresentation(rows,position,stamp,zone){\n if(position?.room!=='street'||!Number.isFinite(position.x)||!Number.isFinite(position.y)||!Number.isFinite(stamp)||typeof zone!=='function')return [];\n const currentZone=zone(position.x,position.y);\n if(typeof currentZone!=='string'||!currentZone)return [];\n return rows.filter(q=>q.zone===currentZone&&zone(q.x,q.y)===currentZone&&stamp>=q.last&&stamp-q.last<7000&&Math.hypot(position.x-q.anchorX,position.y-q.anchorY)<=240);\n}\nexport function projectCivilianPresentation(rows,stamp){\n return rows.map(q=>({x:q.x,y:q.y,vehicle:q.vehicle,style:q.style,angle:q.angle,opacity:Math.max(0,.45*(1-(stamp-q.last)/7000))}));\n}\nexport function neighborhood(position,enabled,onSocial,onTraffic,observeCrop,currentScope=()=>null,reverseMoving=()=>false,gunPlatform=()=>null){"
    ],
    [
      "let peerContext=null,peerEpoch=0;\n function discardPeers(){peers.clear();peerEpoch++}",
      "let peerContext=null,peerEpoch=0,peerPresentation=[],peerPresentationAnchor=null,peerPresentationZone=()=>null;\n const observedZone=(x,y)=>{try{const q=peerPresentationZone(x,y);return typeof q==='string'&&q?q:null}catch{return null}};\n // Last observed civilian silhouettes are presentation-only. Never keep\n // identity, interactions, special state, or a new position in this layer.\n function rememberPeerPresentation(sample,scope){\n  const current=position(),c=observePeerContext(current),stamp=performance.now(),anchor=peerPresentationAnchor;\n  if(!active||!alias||!c.visible||c.room!=='street'||c.room!==sample.room||c.scope!==scope||!anchor||anchor.scope!==scope||!anchor.zone||observedZone(sample.x,sample.y)!==anchor.zone||observedZone(current.x,current.y)!==anchor.zone){peerPresentation=[];return}\n  if(peers.size){\n   peerPresentation=rememberCivilianPresentation([...peers.values()],anchor,stamp,observedZone);\n  }\n }\n function discardPeers(){peers.clear();peerPresentation=[];peerPresentationAnchor=null;peerEpoch++}"
    ],
    [
      "  const ticket=sequence;\n  try{\n   const response=await request(sample);\n   if(!response.ok){clearFresh();diagnostic('http-error',response.status);notifyCourt(false);peers.clear();return false}",
      "  const ticket=sequence;\n  const presentationRequestZone=captureCivilianPresentationZone(observedZone,sample,position());\n  let responseReceived=false;\n  try{\n   const response=await request(sample);responseReceived=true;\n   if(!response.ok){clearFresh();diagnostic('http-error',response.status);notifyCourt(false);\n    const transient=transientPeerHttp(response.status);\n    if(transient&&ticket===sequence&&currentScope()===scope&&!document.hidden&&frameEpoch===peerEpoch){rememberPeerPresentation(sample,scope);peers.clear()}else discardPeers();\n    return false}"
    ],
    [
      "   const currentPeerContext=observePeerContext();\n   const freshPeers=",
      "   const currentPeerContext=observePeerContext();\n   peerPresentation=[];peerPresentationAnchor=null; // Any accepted response replaces the entire old visual fallback.\n   const freshPeers="
    ],
    [
      "   const now=performance.now(),seen=new Set();",
      "   if(freshPeers){const zone=verifiedCivilianPresentationZone(presentationRequestZone,observedZone,sample,position());if(zone)peerPresentationAnchor={scope,x:sample.x,y:sample.y,zone}}\n   const now=performance.now(),seen=new Set();"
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
      "import {neighborhood,closeDialog,bindDialogDismiss,closeMapDialogs} from './city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1';",
      "import {neighborhood,closeDialog,bindDialogDismiss,closeMapDialogs} from './city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1-r1273-civilian-last-observed-zone-v2';\nimport {sameRevision as sameCivilianPresentationRevision} from './city2d-map-contract.js?v=w63owner3-nation296';"
    ],
    [
      "  if(national&&!indoor())for(const q of data?.stalls||[]){",
      "  // A failed heartbeat may temporarily hide the real peer from all gameplay.\n  // On the ordinary map only, show the last already-observed civilian shape\n  // as a faint, labelled stationary silhouette. No targets, hulls, paths,\n  // identity, animation, interactions or renewed observation are created.\n  if(world63OwnerPlay&&!indoor()&&!perspective)for(const p of online?.recentCivilianPresentation?.()??[]){\n   if(p.opacity<=0||p.x<cam.left-100||p.x>cam.right+100||p.y<cam.top-100||p.y>cam.bottom+100)continue;\n   actors.push({x:p.x,y:p.y,range:120,draw:()=>{\n    ctx.save();ctx.globalAlpha*=p.opacity;\n    if(p.vehicle)motor(ctx,p.x,p.y,p.angle,'#7b8583',false,p.style,{spin:0});\n    else figure(ctx,p.x,p.y,'#7b8583',0,false,1,{});\n    ctx.translate(p.x,p.y);stand(ctx);ctx.fillStyle='#566763';ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillText('上次可见',0,-44);ctx.restore();\n   }});\n  }\n  if(national&&!indoor())for(const q of data?.stalls||[]){"
    ],
    [
      "void online.refresh();\ndocument.addEventListener('visibilitychange',",
      "// The previous observed civilian silhouette is valid only inside the same\n// current authenticated modern district and signed loaded geometry.\n// This callback never changes the actual heartbeat, peers or presence.\nonline.bindCivilianPresentationZone((px,py)=>{\n try{\n  if(!world63OwnerPlay||!rebuilt||!reviewedMapIdentityReady()||document.hidden||rebuilt.session.scene()!=='street')return null;\n  const session=rebuilt.session,view=session.map.view(),pin=session.pin;\n  if(!sameCivilianPresentationRevision(view.pin,pin)||\n     !Number.isFinite(px)||!Number.isFinite(py)||!rebuilt.world.ready(px,py))return null;\n  const district=view.districtAt(px,py);\n  return typeof district==='string'&&district?JSON.stringify([pin.world,pin.major,pin.minor,pin.frame,pin.unitsPerMetre,pin.manifestDigest,pin.revision,district]):null;\n }catch{return null}\n});\nvoid online.refresh();\ndocument.addEventListener('visibilitychange',"
    ]
  ]
};
export const pins=[
  {
    "name": "city2d-online.js",
    "oldSHA": "c824c7fcd3946997b5424687713b3acb1aee2dab9e010d27f8018ebc3cb0cabd",
    "sha": "45725cffdd0a985ed11ede649023abe462fd9edc0cd6415da7d784ade656d57e",
    "oldBytes": 13641,
    "bytes": 18737,
    "oldPackedSHA": "2363a80fd7fb218603c4b57a281389943704729b12ad1500ad863fd7b9a92b31",
    "packedSHA": "b062a5c9846d54eeed0dd99199762b41ed71080e28636852ff13f57bf4e7b046"
  },
  {
    "name": "city2d.js",
    "oldSHA": "ebb8423cca5468b23e5a42abbe9efd7128d448c4263b559fe7b208026da0c10d",
    "sha": "e06c05ca82a33a62a1441d8ed6d260ba6fbf795c7f21b395a8467cd0b176caef",
    "oldBytes": 1001833,
    "bytes": 1003744,
    "oldPackedSHA": "2d221137f4ab16d23088f08f1ed979667c8792aa73bab84cbcd4239693794f16",
    "packedSHA": "38bf1c506012f5d27e8e4be39eaf2e74a1c90c3ff2f71e2d5a4b76269b64426f"
  }
];
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('exact unique span');return s.replace(a,b)};
export function compose(name,raw){const p=pins.find(x=>x.name===name);if(!p||sha(raw)!==p.oldSHA||Buffer.byteLength(raw)!==p.oldBytes)throw Error('exact R1274 original');let out=raw;for(const[a,b]of spans[name])out=one(out,a,b);if(sha(out)!==p.sha||Buffer.byteLength(out)!==p.bytes||inverse(name,out)!==raw)throw Error('candidate exact inverse');return out}
export function inverse(name,raw){const p=pins.find(x=>x.name===name);if(!p||sha(raw)!==p.sha)throw Error('exact candidate');let out=raw;for(const[a,b]of [...spans[name]].reverse())out=one(out,b,a);if(sha(out)!==p.oldSHA)throw Error('inverse');return out}

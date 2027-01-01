// Source-only candidate. Does not mount, deploy or run a game.
import {createHash} from 'node:crypto';
const edits={
  "city2d-online.js": [
    {
      "before": "    const old=peers.get(p.alias);\n    if(old&&old.room===sample.room&&Math.hypot(p.x-old.x,p.y-old.y)<900){\n     p.dx=old.x-p.x;p.dy=old.y-p.y;p.angle??=Math.atan2(-p.dy,-p.dx)\n    }\n    peers.set(p.alias,{...p,room:sample.room,last:now});seen.add(p.alias)",
      "after": "    // The original HTTP alias is account-scoped, not a proved role\n    // generation/body identity. Never interpolate it across samples.\n    // The current server coordinates are the only position evidence.\n    peers.set(p.alias,{...p,room:sample.room,last:now,dx:0,dy:0});seen.add(p.alias)"
    },
    {
      "before": "    const f=Math.max(0,1-(now-p.last)/950);\n    return {...p,actualX:p.x,actualY:p.y,x:p.x+(p.dx||0)*f,y:p.y+(p.dy||0)*f,name:'街坊 '+p.alias.slice(0,5)}",
      "after": "    // Actual position is also the default interaction position. Until an\n    // original server continuity seal exists, render directly at it.\n    return {...p,actualX:p.x,actualY:p.y,renderX:p.x,renderY:p.y,name:'街坊 '+p.alias.slice(0,5)}"
    }
  ],
  "city2d.js": [
    {
      "before": "    const tram=p.style==='tram';\n    const [u,v,bounce]=paintOffset(p,combat.hits.get(p.alias));",
      "after": "    const tram=p.style==='tram';\n    const actualX=p.actualX??p.x,actualY=p.actualY??p.y;\n    const renderPeer={...p,x:p.renderX??actualX,y:p.renderY??actualY};\n    const [u,v,bounce]=paintOffset(renderPeer,combat.hits.get(p.alias));"
    },
    {
      "before": "     const body=addRoadBody({x:u,y:v,style:p.style,angle:p.angle});\n     appendCivilEye(body,p.style,colors[p.paint]||'#bc6241',p.brake);",
      "after": "     const body=addRoadBody({x:actualX,y:actualY,style:p.style,angle:p.angle});\n     // Eye projection never adds an extra physical body.\n     appendCivilEye(body,p.style,colors[p.paint]||'#bc6241',p.brake);"
    },
    {
      "before": "    if(world63OwnerPlay&&!indoor()&&!p.vehicle&&Math.abs(u-x)<=570&&Math.abs(v-y)<=570)\n     (Math.abs(u-x)<225&&Math.abs(v-y)<225?roadWalkers:outerCrossings).push({x:u,y:v,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:p.alias,level:'surface'});\n    if(world63OwnerPlay&&!indoor()&&!perspective&&!p.vehicle){\n     const foot=visibleAmbientCrossing(u,v,x,y,cam,w,h,(a,b)=>pedestrianRoadPlace(world.at(a,b),a,b));",
      "after": "    if(world63OwnerPlay&&!indoor()&&!p.vehicle&&Math.abs(actualX-x)<=570&&Math.abs(actualY-y)<=570)\n     (Math.abs(actualX-x)<225&&Math.abs(actualY-y)<225?roadWalkers:outerCrossings).push({x:actualX,y:actualY,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:p.alias,level:'surface'});\n    if(world63OwnerPlay&&!indoor()&&!perspective&&!p.vehicle){\n     const foot=visibleAmbientCrossing(actualX,actualY,x,y,cam,w,h,(a,b)=>pedestrianRoadPlace(world.at(a,b),a,b));"
    },
    {
      "before": "    actors.push({x:p.x,y:p.y,focus:p.vehicle&&!tram?cameraFocus(p):undefined,range:tram?300:145,long:tram,rx:tram?tramLength/2:9,ry:tram?23:6,",
      "after": "    actors.push({x:renderPeer.x,y:renderPeer.y,focus:p.vehicle&&!tram?cameraFocus(renderPeer):undefined,range:tram?300:145,long:tram,rx:tram?tramLength/2:9,ry:tram?23:6,"
    },
    {
      "before": "   const people=[...eyeCrowd,...players.filter(p=>!p.vehicle),...policePeople];",
      "after": "   const people=[...eyeCrowd,...players.filter(p=>!p.vehicle).map(p=>({...p,x:p.renderX??p.actualX??p.x,y:p.renderY??p.actualY??p.y})),...policePeople];"
    },
    {
      "before": "city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1",
      "after": "city2d-online.js?v=w63owner2-r149-pr71-presenceAck-r591v1-xlrt-http-scope-v1-registered-drive-gap-v1-peer-actual-v2"
    }
  ]
};
export const r1249PeerActualProof=Object.freeze({
  "city2d-online.js": {
    "before": "c824c7fcd3946997b5424687713b3acb1aee2dab9e010d27f8018ebc3cb0cabd",
    "after": "b79396f03b724e278a03b8e6b8ae8e09175ea9c467ffc782d8d55d80baa5f4f1",
    "inverse": true,
    "spans": [
      [
        9812,
        10068
      ],
      [
        13445,
        13596
      ]
    ]
  },
  "city2d.js": {
    "before": "c94184ad189a2fee4ab15c1a3fa766de3d35d690575f168b6a25b631caaea524",
    "after": "b0dd44a410fae19fb297776712ad147b0d290642e8248e2c3556a3dec6da6bd2",
    "inverse": true,
    "spans": [
      [
        289591,
        289687
      ],
      [
        289958,
        290095
      ],
      [
        290102,
        290521
      ],
      [
        290573,
        290715
      ],
      [
        312774,
        312853
      ],
      [
        23115,
        23215
      ]
    ]
  }
});
const hash=s=>createHash('sha256').update(s).digest('hex');
export function applyR1249PeerActualSource(name,source){
 const proof=r1249PeerActualProof[name],list=edits[name];
 if(!proof||typeof source!=='string'||hash(source)!==proof.before)throw Error('R1249 peer actual source mismatch');
 let updated=source;
 for(const [idx,edit] of list.entries()){
  if(source.split(edit.before).length!==2||updated.split(edit.before).length!==2||
     source.indexOf(edit.before)!==proof.spans[idx][0]||source.indexOf(edit.before)+edit.before.length!==proof.spans[idx][1])throw Error('peer actual anchor changed');
  updated=updated.replace(edit.before,edit.after)
 }
 let inverse=updated;
 for(const edit of [...list].reverse()){
  if(inverse.split(edit.after).length!==2)throw Error('peer actual inverse ambiguous');
  inverse=inverse.replace(edit.after,edit.before)
 }
 if(inverse!==source||hash(updated)!==proof.after)throw Error('peer actual candidate proof mismatch');
 return updated;
}

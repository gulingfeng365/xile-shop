// Source-only patch. Original online interpolation/gait/expiry unchanged.
import {createHash} from 'node:crypto';
const edits={
  "city2d.js": [
    {
      "before": "for(const p of online.nearby())if(!p.vehicle)list.push({...p,id:p.alias,peer:true});",
      "after": "for(const p of online.nearby())if(!p.vehicle)list.push({...p,x:p.actualX??p.x,y:p.actualY??p.y,id:p.alias,peer:true});"
    },
    {
      "before": "daily.reactions(interactivePeople,players,talking,t);",
      "after": "daily.reactions(interactivePeople,players.map(p=>({...p,x:p.actualX??p.x,y:p.actualY??p.y})),talking,t);"
    },
    {
      "before": "    const tram=p.style==='tram';\n    const [u,v,bounce]=paintOffset(p,combat.hits.get(p.alias));",
      "after": "    const tram=p.style==='tram';\n    // Preserve the existing peer display blend and animation; authoritative\n    // gameplay coordinates must not follow a presentation or hit offset.\n    const actualX=p.actualX??p.x,actualY=p.actualY??p.y;\n    const [u,v,bounce]=paintOffset(p,combat.hits.get(p.alias));"
    },
    {
      "before": "     const body=addRoadBody({x:u,y:v,style:p.style,angle:p.angle});\n     appendCivilEye(body,p.style,colors[p.paint]||'#bc6241',p.brake);",
      "after": "     addRoadBody({x:actualX,y:actualY,style:p.style,angle:p.angle});\n     // Keep the original visual envelope and visual pose without adding\n     // this interpolated rendering hull to the physical road body list.\n     const visualBody=world63OwnerPlay&&!indoor()&&Math.abs(u-x)<=410&&Math.abs(v-y)<=410\n      ?localRoadBody({x:u,y:v,style:p.style,angle:p.angle}):null;\n     appendCivilEye(visualBody,p.style,colors[p.paint]||'#bc6241',p.brake);"
    },
    {
      "before": "    if(world63OwnerPlay&&!indoor()&&!p.vehicle&&Math.abs(u-x)<=570&&Math.abs(v-y)<=570)\n     (Math.abs(u-x)<225&&Math.abs(v-y)<225?roadWalkers:outerCrossings).push({x:u,y:v,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:p.alias,level:'surface'});\n    if(world63OwnerPlay&&!indoor()&&!perspective&&!p.vehicle){\n     const foot=visibleAmbientCrossing(u,v,x,y,cam,w,h,(a,b)=>pedestrianRoadPlace(world.at(a,b),a,b));",
      "after": "    if(world63OwnerPlay&&!indoor()&&!p.vehicle&&Math.abs(actualX-x)<=570&&Math.abs(actualY-y)<=570)\n     (Math.abs(actualX-x)<225&&Math.abs(actualY-y)<225?roadWalkers:outerCrossings).push({x:actualX,y:actualY,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',id:p.alias,level:'surface'});\n    if(world63OwnerPlay&&!indoor()&&!perspective&&!p.vehicle){\n     const foot=visibleAmbientCrossing(actualX,actualY,x,y,cam,w,h,(a,b)=>pedestrianRoadPlace(world.at(a,b),a,b));"
    }
  ]
};
export const r1249PeerActualProof=Object.freeze({
  "city2d.js": {
    "before": "c94184ad189a2fee4ab15c1a3fa766de3d35d690575f168b6a25b631caaea524",
    "after": "ee870d0c241f322ff12978326d59c1fb550bc3647214e94435eae698e6f8e233",
    "inverse": true,
    "spans": [
      [
        877486,
        877570
      ],
      [
        271676,
        271729
      ],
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

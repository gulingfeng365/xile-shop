// #532 housing-only refresh: existing authorized layout GET, no mutation or commerce integration.
const once=(s,b,a)=>{if(s.split(b).length!==2)throw Error('unrecognized housing anchor '+b.slice(0,100));return s.replace(b,()=>a)};
export function housingSlice(source){
 let s=once(source,'import {restoreResidentialLot,corridorLabel}','import {restoreResidentialLot,corridorLabel,activeHousing as verifiedHousing,matchesHomeAddress,homeReturnFeet}');
 const before=`   enterFloor(lot,saved.floor||1);
   if(walkable(saved.x,saved.y)){x=saved.x;y=saved.y}
   lastPaint='';visualChanged=true;destinations();refresh();`;
 const after=`   enterFloor(lot,saved.floor||1);
   if(walkable(saved.x,saved.y)){x=saved.x;y=saved.y}
   else if(lot.use==='residential'&&officialHomeRead?.ordinary===room&&officialHomeRead.lot===lot)
    officialHomeRead.returnPose=saved;
   lastPaint='';visualChanged=true;destinations();refresh();`;
 s=once(s,before,after);
 // Only actual movement in the waiting home's ordinary room invalidates the old coordinate.
 s=once(s,'  const noteStep=()=>{if(x!==px||y!==py){\n    wasMoving=true;',`  const noteStep=()=>{if(x!==px||y!==py){
    if(officialHomeRead?.returnPose&&officialHomeRead.ordinary===room)officialHomeRead.returnPose=null;
    wasMoving=true;`);
 // Preserve the local old activeHousing helper for rental exit safety. Only the layout binding uses the stricter projection.
 s=once(s,' const data=society.tradeSnapshot(),lease=activeHousing(data),scope=society.visualReturnScope();',
  ' const data=society.tradeSnapshot(),lease=verifiedHousing(data),scope=society.visualReturnScope();');
 s=once(s,'return here()===address.id&&roomKey()===key&&address.city===lease.city?{unit:key,city:address.city,scope,until:lease.until}:null',
  'return here()===address.id&&roomKey()===key&&matchesHomeAddress(address,lease,floor)?{unit:key,city:address.city,scope,until:lease.until}:null');
 s=once(s,' officialHomeBuild={...ctx,room,view};\n if(!view.canWalk(x,y))[x,y]=room.exit;',
  ` const feet=ctx.returnPose&&homeReturnFeet(ctx.returnPose,view,x,y);
 if(feet)[x,y]=feet;
 officialHomeBuild={...ctx,room,view,returnPose:null};
 if(!view.canWalk(x,y))[x,y]=room.exit;`);
 s=once(s,' const ready=()=>{\n  if(!current())return false;\n  if(!document.hidden&&!path.length&&!paused())return true;',
  ` const ready=()=>{
  if(!current())return false;
  if(path.length||x!==ordinary.exit[0]||y!==ordinary.exit[1])read.returnPose=null;
  if(!document.hidden&&!path.length&&!paused())return true;`);
 s=once(s,'return ready()&&applyOfficialHome(data,{module:adapter,binding:read.binding,room:ordinary,ordinary,ordinaryArt,title:lot.name})',
  'return ready()&&applyOfficialHome(data,{module:adapter,binding:read.binding,room:ordinary,ordinary,ordinaryArt,title:lot.name,returnPose:read.returnPose})');
 return s
}

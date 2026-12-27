// Source-only attachment to the existing map for the private isolated preview.
// A drifted integration anchor fails the preview without editing the base file.
export function attachPublicInfillPreview(client) {
  function insert(anchor, replacement) {
    if (client.split(anchor).length !== 2) throw new Error('地图接线锚点变化：' + anchor);
    client = client.replace(anchor, replacement);
  }
  insert('expand(world,0,register,false,cross?.fringe,()=>locationId);',
    'expand(world,0,register,false,cross?.fringe,()=>locationId);mountPublicInfill(world,{register,streetEntry});');
  insert(" if(i&&ruralInterior&&ruralInterior.room===room)return ruralInterior.view.canWalk(x,y);",
    " if(i&&world.venues.get(locationId)?.g07PublicInfill&&publicInfillObstructs(locationId,x,y))return false;\n" +
    " if(i&&ruralInterior&&ruralInterior.room===room)return ruralInterior.view.canWalk(x,y);");
  insert('function enterFloor(lot,n){', `function enterFloor(lot,n){
  if(lot.g07PublicInfill&&n!==1)return;
  if(lot.g07PublicInfill)canvas.dataset.g07Infill=lot.plotId;else delete canvas.dataset.g07Infill;`);
  insert("  locationId=lot.plotId;x=room.seat?161:420;y=490;destinations();",
    `  if(lot.g07PublicInfill){
    const proposal=publicInfillAt(lot.plotId);
    delete room.stairs;
    room.service[2]=proposal.service;room.service[3]='查看设施信息';
    locNames.service=proposal.service;guideLines.service=room.service[3];
    paintPublicInfillRoom(roomArt,proposal);
  }
  locationId=lot.plotId;x=room.seat?161:420;y=490;destinations();`);
  insert("  else if(k==='service')desk();",
    `  else if(k==='service'){
    if(world.venues.get(here())?.g07PublicInfill)document.dispatchEvent(new Event('g07-open-infill'));
    else desk();
  }`);
  insert('const workplaceLot=workplaceContinuity.restore(saved,',
    'const infillLot=restorePublicInfillRoom(world,saved,walkable);\n  const workplaceLot=infillLot!==undefined?infillLot:workplaceContinuity.restore(saved,');
  return `import {
    mountPublicInfill, publicInfillAt, publicInfillObstructs, paintPublicInfillRoom, restorePublicInfillRoom
  } from './city2d-g07-public-infill.js';\n` + client;
}

// Independent four-district paint-only microspace concept for existing F29
// source sample rectangles, not a furniture/asset proposal, surface material,
// public-land title, capacity, stage or real construction.
import {segmentHits} from './xl-map-02-f-source-clearance.mjs';
// 24 original world units/metre as defined by source game grid. Passed in
// explicitly by the caller; not a second coordinate/physical map system.
const profiles=Object.freeze({
 'YD-QL-01-D02':{id:'industrial-cool-linear',name:'竹坞 · 冷灰赭浅纵格',pattern:'linear-bays',palette:['#83999e','#c2b39e','#9b765b']},
 'YD-QL-01-D04':{id:'industrial-warm-offset',name:'雨台 · 暖灰错缝色块',pattern:'offset-brick-tone',palette:['#a48b75','#d1ba99','#877667']},
 'YD-QL-01-D05':{id:'modern-blue-frame',name:'晴坡 · 靛青灰边格',pattern:'frame-grid',palette:['#9eb9c6','#d0ded9','#657f90']},
 'YD-QL-01-D06':{id:'town-earth-green-band',name:'青坪 · 浅土草绿横带',pattern:'earth-low-bands',palette:['#b6b88f','#d6c2a2','#83936f']}
});
const finite=x=>typeof x==='number'&&Number.isFinite(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),round=x=>Math.round(x*1000)/1000;
const expanded=(r,p)=>[r[0]-p,r[1]-p,r[2]+p*2,r[3]+p*2];
function paletteIndex(profile,col,row,columns,rows){
 switch(profile.pattern){
  case 'linear-bays':return col===0||col===columns-1?2:Math.floor(col/2)%2;
  case 'offset-brick-tone':return ((col+row%2)%3===0?2:(Math.floor((col+row%2)/2))%2);
  case 'frame-grid':return col===0||row===0||col===columns-1||row===rows-1?2:(col+row)%2;
  case 'earth-low-bands':return row===0||row===rows-1?2:Math.floor(row/2)%2;
 }
 throw Error('unknown original district visual design');
}
export function intersectsProtectedOriginalPath(cell,path,clearHalfWorld){
 const guard=expanded(cell,clearHalfWorld);
 return path.slice(1).some((p,i)=>segmentHits(path[i],p,guard));
}
export function buildMicrospaceVisualDesign({districtId,sourceDigest,blocks,worldUnitsPerMetre}={}){
 if(typeof districtId!=='string'||typeof sourceDigest!=='string'||!Array.isArray(blocks)||!finite(worldUnitsPerMetre)||worldUnitsPerMetre<=0)throw Error('original sample source unavailable');
 const profile=profiles[districtId]??null,samples=blocks.map(b=>b.microspace.sample).filter(Boolean),cell=worldUnitsPerMetre/2,margin=worldUnitsPerMetre/4,half=worldUnitsPerMetre*.6;
 if(!profile&&samples.length)throw Error('unreviewed original district profile');
 const entries=samples.map(sample=>{
  const rect=sample.originalRectangleWorld,path=sample.sourceDoorPath?.path;
  if(rect?.length!==4||!rect.every(finite)||rect[2]<=0||rect[3]<=0||sample.sourceAreaM2!==round(rect[2]*rect[3]/worldUnitsPerMetre**2)||
    sample.sourceAreaM2<10||sample.sourceAreaM2>15||sample.formalOwnership!==null||sample.formalPlacementEligible!==false||sample.activationEligible!==false||
    sample.sourceDoorPath.status!=='original-static-pedestrian-sample'||!Array.isArray(path)||path.length<2||path.some(p=>!Array.isArray(p)||p.length!==2||!p.every(finite))||
    !same(path[0],[rect[0]+rect[2]/2,rect[1]+rect[3]/2]))throw Error('original ground/door path sample invalid');
  const [x,y,w,h]=rect,columns=Math.floor((w-2*margin)/cell),rows=Math.floor((h-2*margin)/cell),cells=[];let protectedCells=0;
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
   const sourceCell=[x+margin+col*cell,y+margin+row*cell,cell,cell];
   // Conservative expanded rectangle intersection. No design colour enters
   // the 0.6m each-side buffer around any original static path segment.
   if(intersectsProtectedOriginalPath(sourceCell,path,half)){protectedCells++;continue;}
   cells.push({row,col,rectangleWorld:sourceCell,paletteIndex:paletteIndex(profile,col,row,columns,rows)});
  }
  return {sourceSampleId:sample.id,blockKey:sample.blockKey,sourceGeometryDigest:sample.sourceGeometryDigest,sourceRectangleWorld:rect,sourceStaticDoorId:sample.sourceServiceDoorId,
   sourceAreaM2:sample.sourceAreaM2,protectedPathVisualWidthM:1.2,protectedPathHalfWorld:half,gridCellM:.5,gridColumns:columns,gridRows:rows,
   protectedCells,colourCells:cells,colourAreaM2:round(cells.length*cell**2/worldUnitsPerMetre**2),uncolouredSourceAreaM2:round(sample.sourceAreaM2-cells.length*cell**2/worldUnitsPerMetre**2),
   notAdditiveToSourceGround:true,actualMaterial:null,occupancyChanged:false,formalPlacementEligible:false,activationEligible:false};
 });
 return {schema:'xl-map-02-f-microspace-colour-design-v1',scope:'paint-study-only-original-ground-review-not-stage',districtId,sourceDigest,profile,
  status:entries.length?'source-sample-colour-study-only':'no-verified-original-10-15m2-sample',entries,sourceSamples:entries.length,colourCells:entries.reduce((n,e)=>n+e.colourCells.length,0),
  colourAreaM2:round(entries.reduce((n,e)=>n+e.colourAreaM2,0)),protectedCells:entries.reduce((n,e)=>n+e.protectedCells,0),
  actualNetWalkingWidthM:null,actualPublicCapacity:null,actualMaterial:null,formalOwnership:null,occupancyChanged:false,activationEligible:false};
}

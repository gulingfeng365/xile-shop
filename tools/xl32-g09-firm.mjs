import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {cityAssetPatch} from './xl32-g09-host.mjs';
import {resumeFirmVisit} from '../development/society/world63-workplace-firm.mjs';

// The return gate must also cover a previously visited (warm) tile.
// null explicitly rejects it. All other callers retain the original handler.
export function firmReturnEdits(){
  const anchor='function districtReturnLot(saved){';
  const regular='workplaceContinuity.restore(saved,{map:world,national,owner:world63OwnerPlay,\n'+
    '    schools,post:workplacePost,width,originY,blocker,walkable,byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach});';
  const call='  const workplaceLot=';
  const gate='world63OwnerPlay&&national&&saved.locationId.startsWith("front-")\n'+
    '    ?(visualScope&&society?.live()===true&&!society.sessionRejected()&&society.visualReturnScope()===visualScope\n'+
    '      ?resumeFirmVisit(saved,{map:world,companies:companyList,national,owner:world63OwnerPlay,\n'+
    '        width,originY,frontage,products,cityNames,blocker,walkable,pedestrianRoadPlace}):null)\n'+
    '    :';
  const prior='const top=school ? 3 : Math.min(lot.levels??(fire?2:1),lot.sector!=null && lot.h>=140 ? 3 : 2);';
  const next=prior.replace('3 : Math.min','3 : firm ? (lot.h>=140 ? 3 : 2) : Math.min');
  return [[anchor,resumeFirmVisit.toString()+'\n'+anchor],[call+regular,call+gate+regular],[prior,next]];
}
function edit(source,reverse){
  for(const anchor of ['  const workplaceLot=','function districtReturnLot(saved){',
    'if(!up||office&&n===2)room.stairs=','office=library||lot.sector!=null&&lot.h>=140;',
    'const known=!station&&(workplaceLot!==undefined?workplaceLot:district?districtReturnLot(saved):world.venues.get(saved.locationId));']){
    if(source.split(anchor).length!==2)throw Error('unexpected firm host');
  }
  if(source.split('function resumeFirmVisit(').length!==(reverse?2:1))throw Error('unexpected firm patch state');
  for(const [before,after] of firmReturnEdits()){
    const from=reverse?after:before;
    if(source.split(from).length!==2||(!reverse&&source.includes(after)))throw Error('ambiguous or missing firm edit');
    source=source.replace(from,()=>reverse?before:after);
  }
  return source;
}
export function installFirmReturn(source){return edit(source,false)}
export function removeFirmReturn(source){return edit(source,true)}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,main,city,page,out]=process.argv.slice(2);
  const {body,report}=cityAssetPatch(readFileSync(file,'utf8'),{main,city,page},'firm',installFirmReturn);
  writeFileSync(out,body,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report));
}

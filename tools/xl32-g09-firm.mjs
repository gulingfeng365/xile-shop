import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {cityAssetPatch} from './xl32-g09-host.mjs';
import {resumeFirmVisit} from '../development/society/world63-workplace-firm.mjs';

export function installFirmReturn(source){
  function once(anchor,after){
    if(source.split(anchor).length!==2)throw Error('check firm host: '+anchor);
    source=source.replace(anchor,()=>after);
  }
  if(source.includes('function resumeFirmVisit(')||
    !source.includes("if(!up||office&&n===2)room.stairs=")||
    !source.includes('office=library||lot.sector!=null&&lot.h>=140;'))throw Error('recheck live stairs');
  const anchor='function districtReturnLot(saved){';
  once(anchor,resumeFirmVisit.toString()+'\n'+anchor);
  const old='  const workplaceLot=';
  once(old,'  const workplaceLot=saved.locationId.startsWith("front-")?resumeFirmVisit(saved,{map:world,companies:companyList,\n'+
    '    national,owner:world63OwnerPlay,width,originY,frontage,products,cityNames,blocker,walkable}):');
  const prior='const top=school ? 3 : Math.min(lot.levels??(fire?2:1),lot.sector!=null && lot.h>=140 ? 3 : 2);';
  const next=prior.replace('3 : Math.min','3 : firm ? (lot.h>=140 ? 3 : 2) : Math.min');
  if(!source.includes(next))once(prior,next);
  return source;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,main,city,page,out]=process.argv.slice(2);
  const {body,report}=cityAssetPatch(readFileSync(file,'utf8'),{main,city,page},'firm',installFirmReturn);
  writeFileSync(out,body,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report));
}

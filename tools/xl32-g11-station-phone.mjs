// Static, opt-in insertion; no durable changes or additional routes.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {cityAssetPatch} from './xl32-g09-host.mjs';
import {policeInquiry} from '../development/society/world63-public-safety-inquiry.mjs';

export function installStation(source){
  const anchor="  if(lot.sector===1&&society.live())add('联合勤务',";
  if(source.includes('function policeInquiry(') || source.split(anchor).length!==2 ||
      !source.includes('const world63Phone=world63OwnerPlay?installWorld63Phone({'))
    throw Error('unrecognized police station or phone host');
  const hook=`  if(world63OwnerPlay&&national&&lot.sector===1&&floor===1){
   const read=()=>{
    const link=$('world63PhoneLink'),dialog=$('streetPhoneDialog');
    const ready=typeof world63Phone==='function'&&link?.getAttribute('aria-controls')===dialog?.id&&
      dialog?.contains($('world63PolicePanel'))&&!dialog.open;
    const scope=mapEntryPainted&&society?.live()===true&&!society.sessionRejected()?society.visualReturnScope():null;
    return {owner:world63OwnerPlay,national,indoor:indoor(),floor,near:near(),id:here(),lot:world.venues.get(here()),
     scope:typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)?scope:null,
     open:ready&&modal.open?()=>{
      modal.close();link.click();
      return dialog.open;
     }:null};
   };
   (${policeInquiry.toString()})({address,read,add,title:$('title'),body:$('body')});
  }
`;
  return source.replace(anchor,()=>hook+anchor);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,main,city,page,out]=process.argv.slice(2);
  if(!out)throw Error('expected PRIOR_MAIN WORKER_SHA256 CITY_SHA256 HTML_SHA256 NEW_FILE');
  const {body,report}=cityAssetPatch(readFileSync(file,'utf8'),{main,city,page},'inquiry',installStation);
  writeFileSync(out,body,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report));
}

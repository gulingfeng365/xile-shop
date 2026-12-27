import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {cityAssetPatch} from './xl32-g09-host.mjs';

export function fireFloor(source){
  // Only the existing, two-level civic rescue branch lacks lot.levels.
  // Never change enterFloor, the underlying venue, or the storage writer.
  function change(before,after){
    if(source.split(before).length!==2)throw Error('recheck fire floor anchor');
    source=source.replace(before,()=>after);
  }
  change('const top=school ? 3 : Math.min(lot.levels??1,',
    'const top=school ? 3 : Math.min(lot.levels??(fire?2:1),');
  change('floor>(fire?1:parcel?2:3)','floor>(fire||parcel?2:3)');
  change('!Number.isSafeInteger(lot.levels??1) || floor>(lot.levels??1)',
    '!Number.isSafeInteger(lot.levels??(fire?2:1)) || floor>(lot.levels??(fire?2:1))');
  return source;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [file,main,city,page,out]=process.argv.slice(2);
  const {body,report}=cityAssetPatch(readFileSync(file,'utf8'),{main,city,page},'firefloor',fireFloor);
  writeFileSync(out,body,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report));
}

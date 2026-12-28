import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import silc from './poland-silc.json' with {type:'json'};
import {tenureReport,paidRentReport} from '../src/tenure.mjs';
export const read=name=>JSON.parse(gunzipSync(readFileSync(new URL('../evidence/'+name+'.json.gz',import.meta.url))));
export function marketRent(){
  return tenureReport(read('tenure-cells'),read('housing-quarter'),silc);
}
export function payingRenters(options){
  return paidRentReport(read('tenure-cells'),read('housing-quarter'),silc,options);
}
if(import.meta.main){
  const [mode='market',arg]=process.argv.slice(2);
  if(mode!=='paid'&&mode!=='market'||mode==='market'&&arg!==undefined||arg!==undefined&&!arg.trim())
    throw Error('expected market or paid [share]');
  console.log(JSON.stringify(mode==='market'?marketRent():payingRenters(arg===undefined?{}:{share:Number(arg)}),null,2));
}

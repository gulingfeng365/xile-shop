import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import silc from './poland-silc.json' with {type:'json'};
import {tenureReport} from '../src/tenure.mjs';
export const read=name=>JSON.parse(gunzipSync(readFileSync(new URL('../evidence/'+name+'.json.gz',import.meta.url))));
export function marketRent(){
  return tenureReport(read('tenure-cells'),read('housing-quarter'),silc);
}
if(import.meta.main)console.log(JSON.stringify(marketRent(),null,2));

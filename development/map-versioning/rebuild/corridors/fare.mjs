// Load the game's published, pure quotation arithmetic. No wallet or host.
// A changed tariff needs a new review even if the map pin is unchanged.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sha} from '../artifact.mjs';

export const fareHash='4175f1abd41e0aa12122009a17f2bc792598a13c262f379adb7e551f64919ba1';
export async function tariff(root=process.env.CORRIDOR_FARE_ROOT??resolve(import.meta.dirname,'../../../..')){
  const file=resolve(root,'site/city2d-rebuild-fares.js');
  assert.equal(sha(readFileSync(file)),fareHash,'different quote arithmetic');
  const {quoteRide,metroFareDistance,monthlyLimit,transferMs}=await import(pathToFileURL(file).href);
  function metro(metres){
    const distance=metroFareDistance(metres);
    return quoteRide({mode:'metro',km:distance/1000}).base;
  }
  function urban(legs,{card=null,month='2026-01'}={}){
    let total=0;
    const quotes=[];
    for(const {mode,metres,atMs} of legs){
      assert(['metro','bus','tram'].includes(mode));
      const q=quoteRide({mode,km:metres/1000,month,nowMs:atMs,card});
      total+=q.amount;
      card=q.next;
      quotes.push({base:q.base,transfer:q.transfer,cap:q.cap,amount:q.amount});
    }
    return {total,quotes};
  }
  return {metro,urban,monthlyLimit,transferMs,digest:fareHash};
}

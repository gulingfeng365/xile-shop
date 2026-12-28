import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const sha=v=>createHash('sha256').update(v).digest('hex');
const source=readFileSync(new URL('../site/city2d-dealership-sites.js',import.meta.url),'utf8');
const line="    if(record)replacePlots(plots,record);";
const hook="    mapDealershipPlots(key,plots,!!(record||sites.has(key)||shops.has(key)||school||office||terminal||place||harbor||arterial||reserve||network?.spine||network?.closed));\n";
const importLine="import {mapDealershipPlots} from './city2d-dealership-sites.js';\n";
// Exact original active R866 parent; if request moves to a new release, recertify
// the map geometry before constructing an updated candidate. No deployment/network.
export function composeDealershipMapSource(roam,parent){
 if(sha(roam)!==parent||roam.split(line).length!==2||roam.includes(importLine)||roam.includes(hook))throw Error('dealer map parent/anchor drift');
 const next=importLine+roam.replace(line,hook+line);
 if(next.slice(importLine.length).replace(hook+line,line)!==roam)throw Error('dealer map inverse mismatch');
 return {source:next,sha256:sha(next),parent,helper:source,helperSha256:sha(source)};
}

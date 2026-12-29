// CITY_NATIONAL=1 node development/map-versioning/rebuild/settlement-compare.mjs PRIOR CANDIDATE
// Replay the signed connection inventory on each map, not the old discovery
// survey. An unchanged door name alone cannot certify an unchanged route.
import {hash} from './artifact.mjs';
import {checkSettlementAccess} from './settlement-check.mjs';

export function traceAccess(root){
  const routes=new Map();
  const summary=checkSettlementAccess(root,{observe(kind,link,facility,legs){
    const {settlement,from,to}=link,key=JSON.stringify([settlement,from,to]);
    if(routes.has(key))throw Error('duplicate access observation');
    routes.set(key,{kind,geometry:hash([link,facility]),travel:hash(legs),
      surfaceM:legs.map(path=>path.distanceM),durationMs:facility.durationMs??null});
  }});
  if(summary.pending||routes.size!==summary.walks+summary.passages+summary.rail+summary.galleries)
    throw Error('incomplete route observations');
  return {summary,routes};
}

export function compareAccess(prior,candidate){
  const changed=[],same={street:0,passage:0,rail:0,gallery:0};
  for(const k of new Set([...prior.routes.keys(),...candidate.routes.keys()])){
    const before=prior.routes.get(k),after=candidate.routes.get(k);
    if(before&&after&&before.kind===after.kind&&before.geometry===after.geometry&&before.travel===after.travel){
      same[after.kind]++;
      continue;
    }
    const [settlement,from,to]=JSON.parse(k);
    changed.push({settlement,from,to,before:before??null,after:after??null});
  }
  return {previous:prior.summary.revision,candidate:candidate.summary,same,changed};
}

if(import.meta.main){
  const report=compareAccess(traceAccess(process.argv[2]),traceAccess(process.argv[3]));
  console.log(JSON.stringify(report));
}

import {readFileSync,writeFileSync} from 'node:fs';import {planBothHousingScopes} from './plan-scaled-housing.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const [a,mapStock,formalStock,geo,largeSiteProof,designLoads,candidateRoadBuildings,out]=process.argv.slice(2);
const result=planBothHousingScopes(read(a),{mapStock:read(mapStock),formalStock:read(formalStock),geo:read(geo),largeSiteProof:read(largeSiteProof),designLoads:read(designLoads),candidateRoadBuildings:read(candidateRoadBuildings)});
writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify({historical:result.historical.stat,admitted600k:result.admitted600k.stat}));

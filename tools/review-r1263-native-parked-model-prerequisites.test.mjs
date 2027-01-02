import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reviewR1263ParkedModelPrerequisites as review} from './review-r1263-native-parked-model-prerequisites.mjs';
const dir=process.argv[2],composerPath=process.argv[3];assert(dir&&composerPath,'usage: node test <actual immutable R1263 module directory> <exact #2774 composer>');
const names=['world63-map296-entry.mjs','world63-map296-runtime.mjs','formal-household-economy.mjs','current-household-coverage-reader.mjs'],originalModules=new Map(names.map(n=>[n,readFileSync(dir+'/'+n,'utf8')])),householdCoverageComposer=readFileSync(composerPath,'utf8');
const p=await review({originalModules,householdCoverageComposer}),raw=JSON.stringify(p)+'\n',sha=createHash('sha256').update(raw).digest('hex');assert.equal(sha,'6e142a543956509d1bfdce8ab2c87e4269dd322c558d26389b71a5d8d98f59ed');assert.equal(raw,readFileSync(new URL('../development/evidence/r1263-native-parked-model-prerequisites.json',import.meta.url),'utf8'));assert.equal(p.ownerBoundMeasuredAnonymousParkedProjectionProducer,'missing');assert.equal(p.actualBayOccupancy,null);assert.equal(p.permittedVisualRows,0);assert.equal(p.canAddCollisionBody,false);
let negative=0;for(const name of names){const mods=new Map(originalModules);mods.set(name,mods.get(name)+'\n');await assert.rejects(()=>review({originalModules:mods,householdCoverageComposer}));negative++}
await assert.rejects(()=>review({originalModules,householdCoverageComposer:householdCoverageComposer+'\n'}));negative++;
console.log(JSON.stringify({sha,negative,pins:p.pins.length,anchors:p.witnessed.length,permittedVisualRows:p.permittedVisualRows,actualBayOccupancy:p.actualBayOccupancy,mayActivate:p.mayActivate}));

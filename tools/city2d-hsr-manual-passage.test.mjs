import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {highSpeedManualPassageBasis} from '../site/city2d-rail-resume.js';

test('the actual manual G-series entry distinguishes free signed passage from tickets and orders',async()=>{
 const s=await readFile(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 assert.match(highSpeedManualPassageBasis.heading,/暂无正式购票/);
 assert.match(highSpeedManualPassageBasis.description,/不出票、不扣费/);
 assert.deepEqual(highSpeedManualPassageBasis.action,'登记并试乘');
 assert.match(s,/const highSpeedPilot=enforcePlatforms&&first.mode==='高铁'\?highSpeedManualPassageBasis:null/);
 assert.match(s,/btn\(panel,highSpeedPilot\?highSpeedPilot.action/);
 const board=s.indexOf('railLife({op:\'board\'',s.indexOf('const highSpeedPilot='));
 assert.ok(board>0);
 assert.ok(s.lastIndexOf('atBoardingPoint(firstLeg)',board)>0);
});

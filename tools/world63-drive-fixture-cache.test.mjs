import test from 'node:test';
import assert from 'node:assert/strict';
import {models} from '../site/city2d-vehicles.js';
import {streetDriveBoxes,clearDriveHull} from '../site/city2d-drive-ground.js';
import {cameraGroundFixtures} from '../site/city2d-junction.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const makeTile=props=>({key:123,x:0,y:0,dy:160,boxes:[],...props});
const scene=tile=>({top:0,w:840,h:720,at:(x,y)=>x>=0&&y>=0&&x<840&&y<720?tile:null});
test('same-count lamp and fixture replacements retire old collision plate immediately',()=>{
 const tile=makeTile({boxes:[[220,140,4,4]],streetLights:[{base:[110,100,6,8]}]});
 const world=scene(tile),free=(x,y)=>clearDriveHull(world,models.compact,x,y,0);
 assert.equal(free(110,100),false);assert.equal(free(220,140),false);assert.equal(free(620,140),true);
 const initial=streetDriveBoxes(tile);
 tile.streetLights[0].base=[745,100,6,8];tile.boxes[0]=[620,140,4,4];
 const next=streetDriveBoxes(tile);
 assert.notEqual(initial,next);assert.equal(next,streetDriveBoxes(tile));
 assert.ok(free(110,100)&&free(220,140)&&!free(745,100)&&!free(620,140));
 tile.boxes[0]=[200,160,48,43,'bus-sign'];
 assert.deepEqual(streetDriveBoxes(tile)[0],[220,200,6,4]);
 tile.boxes[0][0]=250;
 assert.deepEqual(streetDriveBoxes(tile)[0],[270,200,6,4]);
 tile.streetLights[0].base[0]=690;
 assert.deepEqual(streetDriveBoxes(tile)[1],[690,100,6,8]);
});
test('camera and omitted fixture geometry updates even if array size never changes',()=>{
 const tile=makeTile({boxes:[[522,329,9,20]]});
 assert.deepEqual(streetDriveBoxes(tile)[0],[519,342,15,9]);
 tile.omitted={lamp:true};assert.deepEqual(streetDriveBoxes(tile),cameraGroundFixtures(tile));
 const cached=streetDriveBoxes(tile);tile.place={bend:44};
 const moved=streetDriveBoxes(tile);assert.notEqual(moved,cached);assert.deepEqual(moved,cameraGroundFixtures(tile));
 tile.lake=true;assert.deepEqual(streetDriveBoxes(tile),[]);
});
test('unchanged normal fixtures use the same cached output for repeat hull probes',()=>{
 const tile=makeTile({boxes:[[200,160,48,43,'bus-sign']],streetLights:[{base:[750,100,6,8]}]});
 const first=streetDriveBoxes(tile);
 for(let i=0;i<2000;i++)assert.equal(streetDriveBoxes(tile),first);
});

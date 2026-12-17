import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coreX,coreY} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {cameraAt,cameraFoot,cameraGroundFixtures,installation} from '../site/city2d-junction.js';
import {clearDriveHull,streetDriveBoxes,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';
const world=region(simulate(0));expand(world,0,()=>{});
const tile=world.at(coreX,coreY),node=installation(tile),post=cameraAt(node,1);
const view={x:post.x,y:post.y,heading:0};
const passable=(x,y,a)=>clearDriveHull(world,models.compact,x,y,a);

test('real Silver Ginkgo CCTV paint and its 10×6 ground fixture use the same anchor',()=>{
 assert.equal(post.dir,1);
 assert.deepEqual([post.x,post.y],[7843410,8347155]);
 const [x,y,w,h]=cameraGroundFixtures(tile)[1];
 assert.deepEqual([tile.x+x,tile.y+y,w,h],[post.x+cameraFoot[0],post.y+cameraFoot[1],10,6]);
 assert.ok(streetDriveBoxes(tile).some(box=>box.every((v,i)=>v===[x,y,w,h][i])));
 assert.equal(passable(view.x,view.y,view.heading),false,'compact cannot sit through the visible pole');
 assert.equal(passable(view.x,view.y,Math.PI/2),false,'compact cannot sit through the pole facing north/south');
});
test('adjacent curb remains drivable but moving from the south cannot penetrate the visible support',()=>{
 const approach={...view,y:view.y+34};
 assert.equal(passable(approach.x,approach.y,0),true);
 assert.equal(sweptDriveGround(approach,view,passable),false);
 const across={...approach,x:approach.x+25};
 assert.equal(sweptDriveGround(approach,across,passable),true,'nearby pavement remains drivable');
});

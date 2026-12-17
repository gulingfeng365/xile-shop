// Review-only R49. Not imported by any official entrypoint or build.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {readState} from './storage.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {clearDriveHull,driveSurface} from '../../site/city2d-drive-ground.js';
import {cycleAccessPoint,twoWheelTypes} from '../../site/city2d-two-wheel.js';

export const fixtureBicycle=Symbol('isolated bicycle stock');
export const bicycleSku='world-standard-bicycle-v1';
export const rejection=e=>/bicycle-(sold-out|title-already-owned|invalid-order)/.test(String(e));

export async function bicycleOffer(env,{listing=false}={}){
 if(env?.[fixtureBicycle]!==true)return null;
 const db=env.XILE_DB;
 const ready=await db.prepare("SELECT 1 AS ready FROM sqlite_master WHERE type='trigger' AND name='world63_bike_fixture_title'").first();
 if(!ready?.ready)return null;
 const entry=await db.prepare(`SELECT c.price, EXISTS(
 SELECT 1 FROM world63_bike_fixture_stock s LEFT JOIN world63_bike_fixture_titles t
 ON t.unit_id=s.unit_id WHERE t.unit_id IS NULL) AS stocked
 FROM world63_bike_fixture_catalog c WHERE c.sku=?`).bind(bicycleSku).first();
 if(!entry||!Number.isSafeInteger(entry.price)||entry.price<1||listing&&!entry.stocked)return null;
 return {id:bicycleSku,name:'标准自行车',description:'仅可到订单指定停车位取车。',price:entry.price};
}

export function locatedPickup(stock,world){
 if(typeof stock?.unitId!=='string'||!stock.unitId||typeof stock.bayId!=='string'||!stock.bayId||
  !Number.isSafeInteger(stock.x)||!Number.isSafeInteger(stock.y)||!world)return null;
 const b={x:stock.x,y:stock.y,heading:0,id:'bike'};
 const spec=twoWheelTypes[b.id];
 if(!driveSurface(world.at(b.x,b.y),b.x,b.y)||!clearDriveHull(world,[spec.length,spec.width],b.x,b.y,b.heading))return null;
 const at=cycleAccessPoint(b,b,{walkable:(x,y)=>!blocker('street',x,y,world,true)});
 return at?{unitId:stock.unitId,bayId:stock.bayId,x:b.x,y:b.y,approach:{x:at[0],y:at[1]}}:null;
}

// Read-only pickup assignment for the already paid account's current certified CID.
// This is not a remote claim/mount API or proof of where a character is standing.
export async function readPaidBicyclePickup(request,env,world){
 if(env?.[fixtureBicycle]!==true||request.method!=='GET')return null;
 const uid=await authorizeWorld63(request,env);
 if(typeof uid!=='string')return null;
 const auth=await readAuthority(env,uid);
 if(!auth.ok||auth.clock.paused)return null;
 const {state,version}=await readState(env.XILE_DB);
 if(version!==auth.world.version||state?.now!==auth.world.processedMs||!validWorld63(state))return null;
 const player=Object.hasOwn(state.people??{},uid)?state.people[uid]:null;
 const {cid,generation}=player??{};
 if(typeof cid!=='string'||!cid||!Number.isSafeInteger(generation)||generation<1||player.incident)return null;
 const epoch=await readWorld63Epoch(env.XILE_DB);
 if(!epoch)return null;
 const row=await env.XILE_DB.prepare(`SELECT s.unit_id AS unitId,s.bay_id AS bayId,s.x,s.y
 FROM world63_bike_fixture_titles t JOIN world63_bike_fixture_stock s ON s.unit_id=t.unit_id
 JOIN order_items i ON i.id=t.order_item_id JOIN orders o ON o.id=i.order_id AND o.user_id=t.user_id
 WHERE t.user_id=? AND i.product_id=? AND i.quantity=1`).bind(uid,bicycleSku).first();
 const pickup=locatedPickup(row,world);
 return pickup?{cid,generation,worldEpoch:epoch.request_id,pickup}:null;
}

// Node-only fixture for the isolated statistics tests. Requires the real
// users and society_entities schemas. Does not install or modify a world.
import catalogue from './housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {fleetPlate} from '../../site/city2d-fleet.js';
import {emptyPnl,postPnl} from './enterprise.mjs';

export function seedEconomyEntities(sqlite,{worldVersion,worldMs,tick}){
 const insert=sqlite.prepare('INSERT INTO society_entities(kind,entity_id,revision,body) VALUES(?,?,?,?)');
 const user=sqlite.prepare('INSERT INTO users(id,username,password_salt,password_hash,created_at) VALUES(?,?,?,?,?)');
 for(const [n,[unit,doorNumber,floor]] of catalogue.cities[0].listings.slice(0,2).entries()){
  const id='fixture-economic-player-'+n,door='road-'+doorNumber,room=floor+'01';
  const home={city:0,unit,door,floor,room,home:door+'#'+room};
  const caravan={vehicleInstanceId:'de1a9753-d24f-4d81-a992-837ac3f9b2d'+n,model:0,
   city:0,plate:fleetPlate(0,n+1),purchased:worldMs,...(n?{rentedUntil:worldMs+86400000}:{insuredUntil:worldMs+365*86400000})};
  user.run(id,id,'fixture','fixture','2026-01-01');
  insert.run('people',id,worldVersion,JSON.stringify({cid:'fixture-private-cid-'+n,generation:1,caravan,
   homeRevision:1,...(n?{lease:{...home,until:tick+42}}:{homeTitle:{...home,paid:5000,serial:1}})}));
 }
 const firm={name:'fixture-private-firm',city:62,sector:9,ownership:'民营',cash:999999,pnl:emptyPnl(5)};
 postPnl(firm,{revenue:50,costs:15,wages:10,tick});
 insert.run('firms',String(62*12+9),worldVersion,JSON.stringify(firm));
}

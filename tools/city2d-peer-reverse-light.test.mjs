import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const send=source.match(/const online=neighborhood\(\(\)=>\((\{[\s\S]*?\})\),\(\)=>!/)?.[1];
const draw=source.match(/if\(tram\)peerTram\(ctx,u,v,p\.angle,t\);\s*else if\(p\.vehicle\)motor\([\s\S]*?\);/)?.[0];
assert.ok(send&&draw,'consume the current owner snapshot and the peer car paint call');

const owner=Function('state',`
 const {car=true,cab=null,reverse=false,world63OwnerPlay=true,roadTrip=false,parking=false}=state;
 const x=100,y=200,bodyYaw=-Math.PI/2,garage={paint:0,selected:0},cars=[[0,0,0,0,'sedan']];
 const down=new Set(),operating=false,society=null,daily={key:()=>''};
 const roomKey=()=> 'street',liveryFor=()=>0,gear={pose:()=>({item:''})};
 return (${send});
`);
const painter=Function('p','world63OwnerPlay','world63ReadOnly',`
 const tram=p.style==='tram',ctx={},u=10,v=20,t=350,colors=['#406060'];
 let appearance=null;
 const peerTram=()=>{appearance={tram:true}};
 const motor=(...args)=>{appearance=args.at(-1)};
 ${draw}
 return appearance;
`);

test('only the formal current car publishes strict reverse gear appearance',()=>{
 const reversing=owner({reverse:true});
 assert.equal(reversing.reversing,true);
 assert.equal(reversing.driving,false);
 assert.equal(reversing.vehicle,true);
 assert.equal(reversing.style,'sedan');
 assert.deepEqual([reversing.x,reversing.y],[100,200]);
 for(const state of [{},{reverse:false},{reverse:'true'},{reverse:1},
  {reverse:true,car:false},{reverse:true,world63OwnerPlay:false},{reverse:true,cab:{direction:1}}])
  assert.equal(Object.hasOwn(owner(state),'reversing'),false);
});

test('the peer car paints a strict reverse flag, never a tram or pedestrian',()=>{
 const car={vehicle:1,style:'sedan',paint:0};
 assert.equal(painter({...car,reversing:true},true,false)?.reversing,true);
 assert.equal(painter({...car,reversing:true},false,true)?.reversing,true);
 for(const value of [false,1,'true',null,undefined])
  assert.equal(Object.hasOwn(painter({...car,reversing:value},true,false),'reversing'),false);
 assert.equal(Object.hasOwn(painter({...car,reversing:true},false,false),'reversing'),false);
 assert.deepEqual(painter({...car,style:'tram',reversing:true},true,false),{tram:true});
 assert.equal(painter({...car,vehicle:0,reversing:true},true,false),null);
});

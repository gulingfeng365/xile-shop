import assert from 'node:assert/strict';
import test from 'node:test';
import {coreJ} from '../../../site/city2d-grid.js';
import {streetRect,layoutBlock,contains} from '../../../site/city2d-rebuild-block.js';
import {stationLift} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {createRebuildWalkers} from '../../../site/city2d-rebuild-walkers.js';
import {checkWalkers} from './walkers-audit.mjs';

function fixture(vertical=false,single=false) {
  const i=334,j=coreJ-1;
  const lot=(id,retail=false)=>({id,name:'新街 '+id,district:'D',
    spec:{frontage:270,depth:240,type:retail?'shop':'lowrise',use:retail?'retail':'residential',
      kind:retail?'service':'housing'}});
  const side=single?[lot('A')]:[lot('A'),lot('B',true)];
  const other=single?[]:[lot('C'),lot('D')];
  const block={...layoutBlock(streetRect(i,j,2,2),vertical,side,other),i,j,nx:2,ny:2};
  const gate=block.lots[0];
  block.stations=[stationLift(gate,'lift','新街站')];gate.bays.pop();
  const ground=streetGround({at:(...p)=>contains(block.envelope,...p)?block:null,around:()=>[block]});
  const tile={rebuild:{blocks:[block],bounds:block.envelope}};
  return {tile,block,ground};
}
const hour=ms=>Math.floor((ms+576000)%1728000/72000);

test('clocked door trips remain on shared street paths with stable IDs across tile seams',()=>{
  for(const vertical of [false,true])for(const scale of [1,1.5/50]) {
    const {tile,block,ground}=fixture(vertical);
    let plans=0;
    const walkers=createRebuildWalkers({ground:{...ground,walk(...args){plans++;return ground.walk(...args)}},
      person:(key,i,role,x,y,dir,step)=>{
        assert.ok([key,i,x,y,dir,step].every(Number.isFinite));
        assert.ok(['retail','stroll'].includes(role));
        return {name:'甲',color:'#117733',id:'civic-32',worker:true,cid:'invalid'};
      }});
    const [x,y,w,h]=block.envelope;
    const halves=[0,1].map(i=>({rebuild:{...tile.rebuild,bounds:vertical?
      [x+i*w/2,y,w/2,h]:[x,y+i*h/2,w,h/2]}}));
    const tracks=new Map();
    let samples=0,seams=0,arrive=0,depart=0,shop=0;
    for(let t=0;t<3600;t++) {
      const ms=t*100*scale,now=hour(ms);
      const people=walkers.sample(tile,ms,now,scale);
      const split=halves.flatMap(q=>walkers.sample(q,ms,now,scale));
      assert.deepEqual(split.map(p=>p.id).sort(),people.map(p=>p.id).sort());
      checkWalkers(block,people,ground);
      for(const p of people) {
        assert.equal(p.name,'甲');
        assert.equal(p.color,'#117733');
        assert.equal(p.cid,undefined);
        const prev=tracks.get(p.id);
        if(prev) {
          assert.ok(prev.progress<p.progress);
          assert.ok(Math.hypot(prev.x-p.x,prev.y-p.y)<=3.401);
          if((vertical?prev.x-x<w/2:prev.y-y<h/2)!==(vertical?p.x-x<w/2:p.y-y<h/2))seams++;
        }
        if(p.progress<.005)depart++;
        if(p.progress>.995)arrive++;
        if(p.intent==='shop')shop++;
        tracks.set(p.id,p);
        samples++;
      }
    }
    assert.ok(samples>500&&seams>1&&arrive>0&&depart>0&&shop>0);
    assert.equal(plans,2);
    const old=walkers.sample(tile,0,8,scale);
    walkers.invalidate();
    assert.deepEqual(walkers.sample(tile,0,8,scale),old);
    assert.equal(plans,4);
  }
});

test('no time fallback, unpaired entrances, shortcut, stale path or misplaced parking authority',()=>{
  const {tile,ground}=fixture(),single=fixture(false,true);
  const walkers=createRebuildWalkers({ground});
  for(const [ms,h,scale] of [[null,8],[undefined,8],[NaN,8],[0,10],[-1,8],[1,null],[1,8,0],[0,8,Infinity]])
    assert.deepEqual(walkers.sample(tile,ms,h,scale),[]);
  assert.deepEqual(walkers.sample({},0,8),[]);
  assert.deepEqual(createRebuildWalkers({ground:single.ground}).sample(single.tile,0,8),[]);
  const blocked=[
    {...ground,walk:()=>null},
    {...ground,walk:(a,b)=>({points:[a,b],distanceM:1,streets:['no']})},
    {...ground,walk:(...args)=>({...ground.walk(...args),distanceM:1})},
    {...ground,clear:()=>false}
  ];
  const bays=fixture();
  for(const l of bays.block.lots)l.bays.push(l.approach);
  for(const g of blocked.concat(bays.ground)) {
    const api=createRebuildWalkers({ground:g});
    const data=g===bays.ground?bays.tile:tile;
    for(let t=0;t<300000;t+=1000)assert.deepEqual(api.sample(data,t,hour(t)),[]);
  }
  let open=true;
  const moving=createRebuildWalkers({ground:{...ground,clear:(...args)=>open&&ground.clear(...args)}});
  moving.sample(tile,0,8);
  open=false;
  for(let t=0;t<300000;t+=1000)assert.deepEqual(moving.sample(tile,t,hour(t)),[]);
});

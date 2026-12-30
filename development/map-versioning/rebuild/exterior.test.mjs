import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {drawRebuildExterior} from '../../../site/city2d-rebuild-exterior.js';
import {createStreetNetwork} from '../../../site/city2d-rebuild-streets.js';
import {contains,layoutBlock,overlaps,streetRect,streetX,streetY,lane} from '../../../site/city2d-rebuild-block.js';
import {stationLift} from '../../../site/city2d-rebuild-district.js';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';

const i=16347,j=7760,home=housingDesign({type:'detached',levels:1,perFloor:1,grade:0,householdSize:1});
const clinic=designService('clinic');
const lot=(id,spec=home)=>({id,district:'test',name:id,spec});
function section(vertical=false) {
  const area=layoutBlock(streetRect(i,j,2,2),vertical,
    [lot('house'),lot('medical',clinic)],[lot('next'),lot('last')]);
  const stationLot=area.lots[0];
  area.stations=[stationLift(stationLot,'station','银杏路站')];stationLot.bays.pop();
  const blocks=[{...area,i,j,nx:2,ny:2}];
  for(const k of [i,i+1])blocks.push({...layoutBlock(streetRect(k,j-1,1,1),true,[lot('side-'+k)],[]),
    i:k,j:j-1,nx:1,ny:1});
  const network=createStreetNetwork({
    at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y)),
    around:rect=>blocks.filter(b=>overlaps(rect,b.envelope))
  });
  const segments=[];
  for(let x=i;x<=i+2;x++)for(let y=j-1;y<=j+2;y++)for(const axis of [0,1]){
    const s=network.segment(x,y,axis);
    if(s)segments.push(s);
  }
  assert.equal(network.segment(i+1,j,1),null);
  return {blocks,segments,bounds:streetRect(i,j-1,2,3)};
}

// Record rectangles after the host and local transforms. The tests need no
// browser, graphics driver, live map, or canvas polyfill.
function trace(data) {
  const {bounds:[ox,oy]}=data;
  let current=[1,0,0,1,-ox,-oy];
  const stack=[],boxes=[],words=[];
  function project(x,y) {
    const [a,b,c,d,u,v]=current;
    return [a*x+c*y+u,b*x+d*y+v];
  }
  function paint(x,y,w,h) {
    const [a,b]=project(x,y),[u,v]=project(x+w,y+h);
    assert.ok([a,b,u,v].every(Number.isFinite));
    boxes.push({color:ctx.fillStyle,rect:[ox+Math.min(a,u),oy+Math.min(b,v),Math.abs(a-u),Math.abs(b-v)]});
  }
  const ctx={
    save(){stack.push(current)},restore(){current=stack.pop()},
    translate(x,y){this.transform(1,0,0,1,x,y)},
    transform(a,b,c,d,u,v){
      const [s,t,p,q]=current;
      current=[s*a+p*b,t*a+q*b,s*c+p*d,t*c+q*d,...project(u,v)];
    },
    beginPath(){},closePath(){},moveTo(){},lineTo(){},rect(){},clip(){},fill(){},ellipse(){},
    roundRect:paint,fillRect:paint,fillText:text=>words.push(text)
  };
  drawRebuildExterior(ctx,data);
  assert.deepEqual(current,[1,0,0,1,-ox,-oy]);
  assert.equal(stack.length,0);
  return {boxes,words};
}

test('draw only surveyed lanes and crossings, keeping the missing arm of a T out of the merged block',()=>{
  const data=section(),{boxes}=trace(data);
  const asphalt=boxes.filter(b=>b.color==='#747f77');
  assert.ok(asphalt.length>=data.segments.length);
  const paved=(x,y)=>asphalt.some(b=>contains(b.rect,x,y));
  const x=streetX(i+1),y=streetY(j);
  assert.ok(paved(x-150,y)&&paved(x+150,y)&&paved(x,y-150));
  assert.equal(paved(x,y+lane+5),false);
  for(const b of asphalt)for(const lot of data.blocks.flatMap(b=>b.lots))
    assert.equal(overlaps(b.rect,lot.rect),false);
  for(const segment of data.segments)for(const crossing of segment.crossings){
    const stripes=boxes.filter(b=>b.color==='#f8efd5'&&overlaps(crossing,b.rect));
    assert.equal(stripes.length,12);
  }
  const bare=trace({...data,segments:[]}).boxes;
  assert.equal(bare.some(b=>b.color==='#747f77'||b.color==='#f8efd5'),false);
  const duplicate=trace({...data,segments:[...data.segments,...data.segments].reverse()});
  assert.deepEqual(duplicate.boxes,boxes);
});

test('measured urban exterior shares the retained street materials without adding a surface',()=>{
  const data=section(),{boxes}=trace({...data,flat:true});
  const full=boxes.find(b=>b.rect.every((v,k)=>v===data.bounds[k]));
  assert.equal(full.color,'#b2ce75');
  for(const color of ['#747f77','#d8c7a3','#f9efd0','#f8d584'])
    assert.ok(boxes.some(b=>b.color===color),color);
  const empty=trace({...data,segments:[],blocks:[],flat:true}).boxes;
  assert.equal(empty.some(b=>b.color==='#747f77'),false);
});

test('both presentation modes keep the four street-facing entrances, retained bays and station footprint',()=>{
  const seen=new Set();
  for(const vertical of [false,true]){
    const data=section(vertical),normal=trace(data),flat=trace({...data,flat:true});
    assert.ok(normal.words.includes(clinic.label));
    assert.equal(flat.words.includes(clinic.label),false);
    const station=data.blocks[0].stations[0];
    for(const {boxes,words} of [normal,flat]) {
      const matches=r=>boxes.some(b=>r.every((v,k)=>v===b.rect[k]));
      assert.ok(words.join('').includes('银杏路站'));
      assert.ok(matches(station.rect));
      for(const lot of data.blocks[0].lots) {
        seen.add(lot.facing);
        assert.equal(matches(lot.rect),boxes===normal.boxes);
        assert.ok(matches(lot.approach));
        assert.ok(boxes.some(b=>b.rect[0]+b.rect[2]/2===lot.point[0]&&b.rect[1]+b.rect[3]/2===lot.point[1]));
        for(const bay of lot.bays) {
          assert.ok(matches(bay));
          assert.equal(overlaps(bay,station.rect),false);
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(),['E','N','S','W']);
});

// Optional pixel comparison with a locally available offline Canvas2D binding.
if(process.env.CITY_CANVAS_TEST==='1')test('separately rendered high-coordinate tiles agree with the full surface',()=>{
  const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
  for(const flat of [false,true]){
    const data=section(true);
    const paint=bounds=>{
      const [x,y,w,h]=bounds;
      const canvas=createCanvas(w,h),c=canvas.getContext('2d');
      c.translate(-x,-y);
      drawRebuildExterior(c,{...data,bounds,flat});
      return canvas;
    };
    const x=streetX(i)-154,y=streetY(j)-168,w=1680,h=1440;
    const full=paint([x,y,w,h]),split=createCanvas(w,h);
    const ctx=split.getContext('2d');
    for(const u of [0,840])for(const v of [0,720])ctx.drawImage(paint([x+u,y+v,840,720]),u,v);
    const a=full.getContext('2d').getImageData(0,0,w,h).data,b=ctx.getImageData(0,0,w,h).data;
    let drift=0,peak=0;
    for(let i=0;i<a.length;i++){
      const delta=Math.abs(a[i]-b[i]);
      peak=Math.max(peak,delta);
      if(delta>4)drift++;
    }
    // Independent antialiasing at a clip boundary may differ by a few levels.
    assert.ok(peak<24&&drift<a.length*.0001,JSON.stringify({peak,drift}));
  }
});

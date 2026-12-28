import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {policeInquiry} from '../development/society/world63-public-safety-inquiry.mjs';
import {installStation} from './xl32-g11-station-phone.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {post} from '../site/city2d-service.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const map=expand(region(simulate(0)),0,()=>{});
function site({i,j,id}){
  map.at(i*width,originY(j));
  const lot=map.venues.get(id);
  assert.ok(lot,id);
  return {lot,id,owner:true,national:true,indoor:true,floor:1,near:'service',scope:'original'};
}
function exercise(s,online=true){
  const title={},body={},buttons=[];
  let attempts=0;
  if(online)s.open=()=>{attempts++;return true};
  const shown=policeInquiry({address,read:()=>s,title,body,add:(label,fn)=>buttons.push({label,fn})});
  assert.equal(attempts,0,'opening the inquiry window must not place a call');
  return {title,body,buttons,shown,calls:()=>attempts};
}
test('63 actual station desks and no unrelated city service',()=>{
  for(let city=0;city<63;city++){
    for(let sector=0;sector<12;sector++){
      const s=site(address(city,sector));
      const q=exercise(s);
      assert.equal(q.shown,sector===1);
      if(sector===1){
        assert.equal(q.title.textContent,s.lot.name+' · 问询处');
        assert.match(q.body.textContent,/事发街道/);
        assert.equal(q.buttons.length,1);
        assert.equal(q.buttons[0].label,'打开游戏接警台');
        q.buttons[0].fn();
        assert.equal(q.calls(),1);
      }else assert.deepEqual(q.buttons,[]);
    }
    assert.equal(exercise(site(post(city,2))).shown,false);
  }
});

test('wrong floor, closed venue, moved employee, changed account and stale dialog cannot open a desk',()=>{
  const original=site(address(0,1));
  const {lot}=original;
  for(const change of [{indoor:false},{owner:false},{national:false},{near:'counter'},{floor:2},
     {id:'district-1-1'},{lot:{...lot,closed:true}},{lot:{...lot,site:true}},{lot:{...lot,city:65}}]){
    assert.equal(exercise({...original,...change}).shown,false);
  }
  for(const change of [{scope:null},{scope:'another'},{open:null},{near:'exit'},{floor:3},{lot:{...lot}}]){
    const s={...original},q=exercise(s);
    Object.assign(s,change);
    q.buttons[0].fn();
    assert.equal(q.calls(),0);
    assert.match(q.body.textContent,/重新查看/);
  }
  for(const q of [exercise({...original},false),exercise({...original,scope:null})]){
    assert.equal(q.buttons.length,0);
    assert.match(q.body.textContent,/暂未连接/);
  }
});

test('insertion is single use and leaves the authoritative mobile controls byte-identical',()=>{
  const raw=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
  const patched=installStation(raw),anchor='const world63Phone=world63OwnerPlay?installWorld63Phone({';
  assert.equal(raw.slice(raw.indexOf(anchor)),patched.slice(patched.indexOf(anchor)));
  assert.throws(()=>installStation(patched));
  assert.throws(()=>installStation(raw+raw));
  assert.throws(()=>installStation(raw.replace(anchor,'removed')));
});

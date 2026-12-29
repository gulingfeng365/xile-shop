import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {parentPin} from '../../station-scan.mjs';
import {auditTwoStops,compareMarkets,countDoor,tally,verifyDoorBook,serviceDoors} from './two-stops.mjs';

test('changing a lift preserves doors, changing a retained name, house code or footprint fails',()=>{
  const before={district:'YD-test',legacy:[['old',0,'老宅']],
    specs:[{kind:'housing',units:2},{kind:'service'}],
    places:[{id:'village',name:'里',kind:'village',highWater:2,
      blocks:[[4,7,1,1,0,[-1,1],[0],1]]}]};
  const next=structuredClone(before);
  next.places[0].blocks[0].push(0,[-1,'gate','站']);
  assert.deepEqual(verifyDoorBook(before,next),{buildings:3,housing:2,units:4,legacyDoors:1,legacyHousing:1,legacyUnits:2});
  for(const change of [a=>a.legacy[0][2]='改名',a=>a.places[0].blocks[0][5].reverse(),
    a=>a.places[0].blocks[0][0]++,a=>a.places[0].blocks[0][8]=1,a=>a.specs[0].units++]){
    const q=structuredClone(next);change(q);assert.throws(()=>verifyDoorBook(before,q));
  }
});

test('one door shared by two services contributes its projected families once nationally',()=>{
  const all=tally(),first=tally(),second=tally();
  const visit=countDoor([first,all,second,all],true);
  visit(3,'reserve',3);visit(4,'projected',2);visit(2,'projected',1);visit(2,'retainedSurplus',null);
  assert.deepEqual(all,{homes:1,legacyHomes:1,units:4,capacity:11,projectedHomes:1,households:2,people:3,reserves:1,surplus:1});
  assert.deepEqual(first,all);assert.deepEqual(second,all);
  countDoor([first,all],false)(3,'reserve',3);
  assert.equal(first.units,5);assert.equal(second.units,4);assert.equal(all.homes,2);assert.equal(all.people,3);
});

test('only actual retail doors enter the long-line comparison, and a closer shop is reported',()=>{
  const home={id:'h',settlementId:'A',point:[0,0],spec:{kind:'housing'}};
  const store=(id,x,type='shop')=>({id,settlementId:'B',point:[x*24,0],spec:{kind:'service',type,use:'retail'}});
  const inn=store('inn',1,'lodging'),near=store('near',10000),far=store('far',15000,'supermarket');
  const lots=[inn,near,far],view={locate:id=>[home,...lots].find(l=>l.id===id)};
  const route={line:'L',sourceDoor:'h',targetDoor:'far',settlement:'A',destination:'B'};
  assert.deepEqual(compareMarkets(view,route,lots),{line:'L',sourceDoor:'h',shop:'far',nearestDoor:'near',
    retailDoors:2,lowerM:15000,nearestM:10000,closer:1});
  assert.throws(()=>compareMarkets(view,{...route,targetDoor:'inn'},lots));
  assert.equal(compareMarkets(view,{...route,targetDoor:'near'},lots).closer,0);
});

test('an independently pinned revision is required before loading a door census',async()=>{
  const root=join(import.meta.dirname,'../../candidate');
  await assert.rejects(auditTwoStops(root,null,'absent'),/incompatible map revision/);
  await assert.rejects(auditTwoStops(root,{...parentPin,manifestDigest:'0'.repeat(64)},'absent'),/revision/);
});

test('the old shopping slot cannot redirect a home when routes are compacted or a gate becomes a second exit',()=>{
  const district='D',stations=(...ids)=>ids.map(id=>({id}));
  const old=[{id:'local',stations:stations('s','t')},{id:'rural',stations:stations('u','v')}];
  const before={metro:{lines:old,regional:[{kind:'rural',settlement:'R',line:'rural',targetDoor:'shop'}]},
    shopping:{routes:[['unused'],['local','s','t','shop']]}};
  const after={district,metro:{lines:[{id:'through',stations:[{id:'a',exits:stations('u')},...stations('v','w')]}],
    regional:[{kind:'rural',settlement:'R',line:'through',targetDoor:'shop',entryId:'u',exitId:'v'}]},
    shopping:{doors:[],routes:[],walks:[['house','shop']]}};
  const plan={decisions:[{district,line:'local',service:{line:null,targetDoor:'shop'}}],
    through:[{district,id:'through',members:['rural']}]};
  const proof=[{district,place:'R',walk:[],rail:[['house',1],['cottage',-1]],transfers:[],pending:[]}];
  const data=serviceDoors(before,after,proof,plan);
  assert.equal(data.users.size,0);assert.equal(data.routes.joined,1);assert.equal(data.routes.toWalk,1);
  after.metro.regional[0].entryId='a';
  assert.throws(()=>serviceDoors(before,after,proof,plan),/lost original gate/);
  after.metro.regional[0].entryId='u';after.shopping.walks=[];
  assert.throws(()=>serviceDoors(before,after,proof,plan),/unassigned old door/);
});

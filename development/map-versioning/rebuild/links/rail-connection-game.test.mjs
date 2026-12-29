import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {linksFixture} from './fixture.mjs';
import {railwayFixture,rideRailStep} from './rail-journeys.mjs';
import {createLinkGame} from '../../../../site/city2d-rebuild-link-game.js';
import {drawLinkView} from '../../../../site/city2d-rebuild-link-view.js';

const fixture=await linksFixture(),from='喜乐西站',to='潮田北站';
class Item{
  constructor(doc){this.ownerDocument=doc;this.style={};this.children=[];this.dataset={}}
  setAttribute(k,v){this[k]=v}
  append(...e){this.children.push(...e)}
  replaceChildren(...e){this.children=e}
}
class Page extends EventTarget{
  constructor(){super();this.hidden=false;this.defaultView=new EventTarget()}
  createElement(){return new Item(this)}
}
async function screen(c){
  const doc=new Page(),controls=doc.createElement(),readout=doc.createElement(),canvas=doc.createElement();
  const messages=[],pending=new Set();
  let latest=await c.success();
  const act=fields=>{
    const {id,...rest}=fields??{};
    const p=c.call(id,rest).then(q=>{if(q.ok)latest=q;return q});
    pending.add(p);p.finally(()=>pending.delete(p));return p;
  };
  const game=createLinkGame({session:{scene:()=>'street',locked:()=>false},
    now:c.now,controls,readout,act,read:()=>latest,context:{canvas,walking:()=>false,
      point:()=>c.ground().point,tell:s=>messages.push(s)}});
  const find=id=>controls.children[0]?.children.find(e=>e.dataset.mapAction==='link-'+id);
  const stage=()=>canvas.dataset.linkStage;
  const settle=async()=>{
    for(let n=0;n<8||pending.size;n++){
      if(pending.size)await Promise.all([...pending]);
      else await Promise.resolve();
    }
  };
  async function click(id){
    const b=find(id);
    assert.ok(b&&!b.disabled,'unavailable '+id+' from '+stage()+' / '+readout.textContent);
    b.onclick();await settle();
  }
  function select(id,value){
    const s=find(id),index=s?.children.findIndex(q=>q.textContent.includes(value));
    assert.ok(s&&!s.disabled&&index>=0);
    s.selectedIndex=index;s.onchange();
  }
  async function tick(t){
    c.advance(t);await act(null);game.step(t);await settle();
  }
  return {game,find,stage,click,select,tick,messages,read:()=>latest};
}

test('passenger selects a remote terminal, explicitly books only the first leg, reloads at the transfer and replans',async()=>{
  const c=await railwayFixture(fixture,from),ui=await screen(c);
  assert.equal(await ui.game.open(c.first.siteId),true);
  await ui.click('railOptions');
  assert.equal(ui.stage(),'railTarget');
  ui.select('railTarget',to);
  await ui.click('railPlan');
  assert.equal(ui.stage(),'railPlan');
  const quote=ui.read(),a=quote.railPlan.legs[0];
  assert.equal(ui.find('railLeg').children.length,8);
  ui.select('railLeg','G189');
  assert.equal(c.grants.length,0);
  await ui.click('firstRail');
  assert.equal(ui.read().plan.to,a.to);
  assert.equal(ui.stage(),'plan');
  await ui.click('wait');
  assert.equal(c.record().trip.destination,to);
  await ui.tick(a.boardMs);
  assert.equal(c.grants.length,0);
  await ui.click('board');
  assert.equal(c.grants.length,1);
  await ui.tick(a.alightMs);
  await ui.click('alight');
  await ui.tick(a.exitMs);
  await ui.click('exit');
  await ui.tick(a.streetMs);
  assert.equal(c.record().trip,null);
  assert.equal(c.record().nextRail.to,to);
  assert.ok(ui.messages.at(-1).includes(to));
  ui.game.dispose();
  await c.reload();
  c.advance(quote.railPlan.legs[1].departMs+10000);
  const after=await screen(c);
  await after.game.open();
  await after.click('continueRail');
  assert.equal(after.stage(),'railPlan');
  const plan=after.read().railPlan;
  assert.equal(plan.from,a.to);
  assert.equal(plan.to,to);
  assert.equal(plan.legs.length,7);
  assert.ok(plan.legs[0].departMs>c.now());
  assert.equal(c.grants.length,1);
  assert.ok(after.game.close());
  after.game.dispose();
});

test('ending a proposed connection never cancels the prior ride or creates a new ticket',async()=>{
  const c=await railwayFixture(fixture,from);
  await rideRailStep(c,await c.success('railPlan',{siteId:c.first.siteId,to}));
  const ui=await screen(c);
  await ui.game.open();
  await ui.click('dismissRail');
  assert.equal(ui.find('continueRail'),undefined);
  assert.equal(c.grants.length,1);assert.equal(c.record().nextRail,undefined);
  assert.ok(ui.game.close());ui.game.dispose();
});

let createCanvas;
try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
test('the network and an eight-stage schedule fit narrow and desktop screens with exact stop names',
  {skip:!createCanvas},async()=>{
    const c=await railwayFixture(fixture,from);
    const {railPlan:connection,plan}=await c.success('railPlan',{siteId:c.first.siteId,to});
    for(const [width,height] of [[320,411],[390,690],[970,600]]){
      const ctx=createCanvas(width,height).getContext('2d');
      const labels=[],text=ctx.fillText.bind(ctx);
      ctx.fillText=(s,...args)=>{assert.ok(args.every(Number.isFinite));labels.push(s);return text(s,...args)};
      const view={width,height,bottomInset:128,plan,connection,station:{name:from},railTarget:{name:to}};
      drawLinkView(ctx,{...view,page:'railTarget'});
      assert.ok(labels.includes('起 · '+from)&&labels.includes('终 · '+to));
      for(const index of [0,4,7]){
        labels.length=0;
        drawLinkView(ctx,{...view,page:'railPlan',railIndex:index});
        assert.ok(labels.includes(connection.legs[index].service));
        assert.ok(labels.some(s=>s.includes('步行及电梯')&&s.includes('候车')));
        assert.ok(labels.some(s=>s.includes('首程')));
      }
    }
  });
